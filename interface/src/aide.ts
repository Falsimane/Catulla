// Le manuel, sur toute la fenêtre : chapitres à gauche, texte à droite, recherche en haut. Son texte est dans `manuel.fr.md`.
import source from '../manuel.fr.md';
import { C, commandesRangees } from './commandes.ts';
import { lancerChapitre } from './didacticiel.ts';
import { cadre, h, type Enfant } from './dom.ts';
import { CHAPITRES } from './etapes.ts';
import { boutonsFenetre } from './fenetre.ts';
import { plier } from './filtre.ts';
import { pic } from './icones.ts';
import { direPave, lireManuel, type Bout, type Chapitre, type Pave } from './manuel.ts';
import { t, type Cle } from './textes.ts';
export const nomCommande = (c: string) => t(c as Cle).replace('…', '');
/** Nom d'une commande et sa touche ; l'infobulle dit son menu. */
export function commandeEcrite(c: string, ou = lieuDe(c)): HTMLElement {
  const k = C[c as Cle]?.touche;
  return h('span', { class: 'cmd', title: ou }, h('b', {}, nomCommande(c)), k ? h('kbd', {}, k) : null);
}
export const lieuDe = (c: string) => commandesRangees().find(x => x[0] === c)?.[1] ?? '';
/** Marques en ligne du manuel et des consignes. `suivre` : ce que fait un lien vers un chapitre. */
export const rendre = (l: Bout[], suivre?: (id: string) => void): Enfant[] => l.map(b => b.t === 'texte'
  ? b.s
  : b.t === 'gras'
    ? h('b', {}, b.s)
    : b.t === 'italique'
      ? h('em', {}, b.s)
      : b.t === 'cmd' ? commandeEcrite(b.c) : h('button', {
        type: 'button', class: 'renvoi', onclick: () => suivre?.(b.a)
      }, b.s));
let livre: Chapitre[] | null = null;
/** Lu à la première ouverture seulement. */
const chapitres = () => livre ??= lireManuel(source);
const TOUTES = 'commandes';
let dernier = '';
export async function ouvrirManuel(id = dernier) {
  if (document.querySelector('dialog.manuel')) return;
  const l = chapitres(), titres: [string, string][] = [...l.map((c): [string, string] => [c.id, c.titre]), [
    TOUTES,
    t('ma_toutes')
  ]];
  let cour = titres.some(x => x[0] === id) ? id : l[0].id, apres: (() => void) | null = null;
  const page = h('article', { tabIndex: 0 }), nav = h('nav', { 'aria-label': t('ma_sommaire') }), champ = h('input', {
    type: 'search', placeholder: t('ma_chercher'), 'aria-label': t('ma_chercher'), autocomplete: 'off',
    oninput: () => peindre()
  });
  let fermer = () => { };
  const pave = (p: Pave): HTMLElement => p.t === 'titre'
    ? h('h3', {}, ...rendre(p.l, aller))
    : p.t === 'liste'
      ? h('ul', {}, ...p.l.map(x => h('li', {}, ...rendre(x, aller))))
      : p.t === 'image'
        ? h('figure', {}, h('img', { src: `manuel/${p.nom}.png`, alt: p.s }), h('figcaption', {}, p.s))
        : h('p', {}, ...rendre(p.l, aller));
  const toutes = () => {
    const parMenu = new Map<string, string[]>();
    for (const [c, ou] of commandesRangees()) parMenu.set(ou, [...parMenu.get(ou) ?? [], c]);
    return [h('p', {}, t('ma_toutes_aide')), ...[...parMenu].map(([ou, l]) => h('section', { class: 'rangee' },
      h(
        'h3',
        {},
        ou
      ), ...l.map(c => h('div', {}, h('span', {}, nomCommande(c)), h('kbd', {}, C[c as Cle]?.touche ?? '')))))];
  };
  const montrer = () => {
    const c = l.find(x => x.id === cour), i = titres.findIndex(x => x[0] === cour), suite = titres[i + 1],
      exercice = CHAPITRES.find(x => x.manuel === cour);
    page.replaceChildren(
      h('h2', {}, titres[i][1]),
      ...(exercice ? [h('button', {
        type: 'button',
        class: 'bord exercer',
        onclick: () => { apres = () => void lancerChapitre(exercice.id); fermer(); }
      }, pic('coche', 16), t('ma_exercer'))] : []),
      ...(c ? c.paves.map(pave) : toutes()),
      ...(suite ? [h('button', { type: 'button', class: 'bord suivant', onclick: () => aller(suite[0]) },
        t('ma_suivant', { n: suite[1] }), pic('droite', 16))] : [])
    );
    page.scrollTop = 0;
  };
  function aller(x: string, rang = -1) {
    champ.value = '';
    cour = dernier = x;
    peindre();
    const e = rang < 0 ? null : page.querySelectorAll<HTMLElement>(':scope>:is(p,ul,h3,figure)')[rang];
    e?.scrollIntoView({ block: 'center' });
    e?.classList.add('trouve');
    page.focus({ preventScroll: true });
  }
  /** Passages qui contiennent tous les mots, dans l'ordre du manuel. */
  const trouver = (mots: string[]) => l.flatMap(c => c.paves.flatMap((p, i) => {
    const s = direPave(p, nomCommande), x = plier(`${c.titre} ${s}`);
    return s && mots.every(m => x.includes(m)) && mots.some(m => plier(s).includes(m)) ? [{ c, i, s }] : [];
  }));
  function peindre() {
    const mots = plier(champ.value).split(/\s+/).filter(m => m.length > 1);
    nav.replaceChildren(...titres.map(([i, n]) => h('button', {
      type: 'button',
      'data-chap': i,
      'aria-current': !mots.length && i === cour ? 'page' : null,
      onclick: () => aller(i)
    }, n)));
    if (!mots.length) { montrer(); return; }
    const r = trouver(mots);
    page.replaceChildren(h('h2', {}, t('ma_trouves', {
      n: r.length
    })), ...(r.length ? r.slice(0, 60).map(x => h('button', {
      type: 'button', class: 'passage', onclick: () => aller(x.c.id, x.i)
    }, h('small', {}, x.c.titre), h('span', {}, x.s.length > 240 ? x.s.slice(0, 240).trimEnd() + '…' : x.s))) : [
      h('p', {}, t('ma_rien'))
    ]));
    page.scrollTop = 0;
  }
  dernier = cour;
  await cadre<null>(t('manuel'), 'manuel', fin => {
    fermer = () => fin(null);
    const f = h('form', {
      onsubmit: (e: Event) => {
        e.preventDefault();
        page.querySelector<HTMLElement>('.passage')?.click();
      }
    },
      h('div', { class: 'bandeau' }, h('div', {}, h('button', {
        type: 'button', class: 'retour', 'data-cle': 'fermer', title: `${t('fermer')} (${t('touche_echap')})`,
        onclick: () => fin(null)
      }, pic('gauche', 17), h('span', {}, t('fermer'))), h('h2', {}, t('manuel'))),
        h('label', { class: 'quoi' }, pic('chercher', 16), champ), h('div', {}, boutonsFenetre())),
      h('div', { class: 'corps' }, nav, page));
    peindre();
    return f;
  });
  (apres as (() => void) | null)?.();
}
