// Barre de mise en forme : paraît près des mots sélectionnés, disparaît avec la sélection.
import { NodeSelection } from 'prosemirror-state';
import { h, menu, type Entree } from './dom.ts';
import type { Editeur } from './editeur.ts';
import { rond } from './fenetre.ts';
import { styleCourant } from './greffons.ts';
import { pic, type Trace } from './icones.ts';
import { STYLES_PARA, TEINTES_SURLIGNE } from './schema.ts';
import { entreesStyles, nomStyle } from './feuille.ts';
import { t, type Cle } from './textes.ts';
export interface HoteBarre { ed(): Editeur; texte(): boolean; lancer(c: string): void; entree(c: string): Entree }
let H: HoteBarre, attente = 0, appui = false, vue = '';
const cle = () => { const { from, to } = H.ed().vue.state.selection; return `${H.ed().courant()}|${from}|${to}`; };
/** Une image choisie a sa propre barre. */
const desMots = () => { const s = H.ed().vue.state.selection; return !s.empty && !(s instanceof NodeSelection); };
const agir = (c: string) => () => H.lancer(c), libelle = (c: string) => {
  const e = H.entree(c);
  return t(c as Cle).replace('…', '') + (e.touche ? ` (${e.touche})` : '');
};
const barre = h('div', {
  id: 'flottante',
  role: 'toolbar',
  'aria-label': t('mise_en_forme'),
  hidden: true,
  onmousedown: (e: Event) => e.preventDefault()
}),
  elNom = h('span');
export function brancherBarre(x: HoteBarre) {
  H = x;
  const lettre = (c: string, s: string, style: string) => h('button', {
    type: 'button',
    class: 'lettre',
    'data-c': c,
    title: libelle(c),
    'aria-label': t(c as Cle),
    style,
    onclick: agir(c)
  }, s),
    mot = (c: string, i: Trace, s: Cle) => h('button', {
      type: 'button',
      'data-c': c,
      title: libelle(c),
      onclick: agir(c)
    }, pic(i, 17), t(s)),
    sep = () => h('span', { class: 'sep' }), rondDe = (c: string, i: Trace) => {
      const b = Object.assign(rond(libelle(c), i, agir(c)), { type: 'button' });
      b.dataset.c = c;
      return b;
    };
  barre.append(h('button', {
    type: 'button', 'data-c': 'style', title: t('style'), onclick: (e: Event) => {
      const r = (e.currentTarget as Element).getBoundingClientRect();
      menu(r.left, r.bottom + 6, [
        ...STYLES_PARA.map(s => H.entree(s)).map((x, i) => ({
          ...x,
          coche: styleCourant(H.ed().vue.state) === STYLES_PARA[i]
        })),
        ...entreesStyles(H.ed(), false),
        '-',
        { ...H.entree('styles_projet'), coche: false }
      ]);
    }
  }, elNom, pic('bas', 13)), sep(), lettre(
    'gras',
    'G',
    'font-weight:750'
  ), lettre(
    'italique',
    'I',
    'font-style:italic;font-family:var(--lecture)'
  ), lettre(
    'souligne',
    'S',
    'text-decoration:underline'
  ), sep(), mot(
    'note',
    'note',
    'note_court'
  ), rondDe(
    'commenter',
    'bulle'
  ), rondDe('surligner', 'surligner'), rondDe('lien', 'lien'), mot('scinder', 'scinder', 'scinder_ici'));
  document.body.append(barre);
  addEventListener('pointerdown', e => { appui = !barre.contains(e.target as Node); if (appui) cacher(); }, true);
  addEventListener('pointerup', () => { if (appui) { appui = false; suivreSelection(); } }, true);
  addEventListener('scroll', e => {
    if (!barre.hidden && (e.target as Element).contains?.(H.ed().vue.dom)) placer();
  }, true);
  addEventListener('resize', cacher);
  addEventListener('focusout', e => {
    if (!barre.hidden
      && H.ed().vue.dom.contains(e.target as Node)
      && !(e.relatedTarget as Element | null)?.closest?.('.menu,#flottante'))
      cacher();
  });
}
/** Teintes du surligneur, près de la sélection. */
export function menuSurligner() {
  const e = H.ed(), v = e.vue, c = v.coordsAtPos(v.state.selection.from), d = v.coordsAtPos(v.state.selection.to, -1);
  menu(c.left, d.bottom + 6, [
    ...TEINTES_SURLIGNE.map(n => ({
      nom: t(`sur_${n}` as Cle),
      dessin: h('i', { class: 'teinte', 'data-teinte': n }),
      faire: () => e.surligner(n)
    })),
    '-',
    { nom: t('sur_non'), faire: () => e.surligner(null) }
  ]);
}
export const cacher = () => { clearTimeout(attente); attente = 0; if (!barre.hidden) barre.hidden = true; };
/** Échap la renvoie jusqu'à la sélection suivante. */
export const renvoyer = (): boolean => { if (barre.hidden) return false; vue = cle(); cacher(); return true; };
export function suivreSelection() {
  if (!H) return;
  if (!H.texte() || !desMots() || H.ed().h.lecture()) { vue = ''; cacher(); return; }
  if (!barre.hidden) { placer(); return; }
  if (appui || cle() === vue) return;
  clearTimeout(attente);
  attente = window.setTimeout(() => {
    attente = 0;
    if (H.texte()
      && desMots()
      && H.ed().vue.hasFocus()
      && !document.querySelector('dialog[open],.menu')
      && cle() !== vue) {
      barre.hidden = false;
      placer();
    }
  }, 220);
}
/** Au-dessus du début de la sélection ; dessous si la place manque ; cachée si la sélection a défilé hors de vue. */
function placer() {
  const v = H.ed().vue,
    { from, to } = v.state.selection,
    z = H.ed().zone.getBoundingClientRect(),
    a = v.coordsAtPos(from), b = v.coordsAtPos(to, -1), l = barre.offsetWidth, k = barre.offsetHeight;
  if (b.bottom < z.top || a.top > z.bottom) { barre.style.visibility = 'hidden'; return; }
  barre.style.visibility = '';
  const st = styleCourant(v.state);
  elNom.textContent = st ? nomStyle(st) : t('style');
  let y = a.top - k - 8;
  if (y < z.top + 4) y = b.bottom + 8 + k < z.bottom ? b.bottom + 8 : z.top + 8;
  barre.style.top = Math.round(y) + 'px';
  barre.style.left = Math.round(Math.max(8, Math.min(a.left - 10, innerWidth - l - 8))) + 'px';
}
