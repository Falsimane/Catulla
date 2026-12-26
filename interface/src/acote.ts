// À côté : des références gardées sous les yeux pendant que l'on écrit, dans l'inspecteur ou dans leur propre fenêtre.
// Une pastille par signet du document et du projet ; une carte par document gardé, qui reste quand on change de texte.
import { invoke, type Signet } from './api.ts';
import { horsCommentaire } from './commentaires.ts';
import { avis, demander, h, menu, type Entree } from './dom.ts';
import { Editeur, type Hote } from './editeur.ts';
import { dansCorbeille, fiches, lecture, nomDe, quand, S } from './etat.ts';
import { icone, pic } from './icones.ts';
import { poserPortrait } from './images.ts';
import { Media } from './media.ts';
import { horsBulle } from './notes.ts';
import { garderPrefs, prefs, racines } from './preferences.ts';
import {
  ajouterSignets, changerSignets, demanderSignet, duDocument, duProjet, nomSignet, type Lieu
} from './signets.ts';
import { erreur, t, type Cle } from './textes.ts';

export interface HoteAcote {
  suivre(href: string, autre: boolean): Promise<void>;
  editeur(cle: string): Omit<Hote, 'cle'>;
  montrer(): void;
  enregistrer(): void
}
let H: HoteAcote; export const brancherAcote = (x: HoteAcote) => { H = x; };

// ——— Ce qui est gardé : au projet, dans les préférences de cet ordinateur ———
interface Garde { id: string; h?: number }
const gardes = (): Garde[] => (S.P && prefs.projets[S.P.chemin]?.acote) || [];
const retenir = (l: Garde[]) => {
  if (!S.P) return;
  const c = S.P.chemin;
  prefs.projets[c] = { ...prefs.projets[c], acote: l.length ? l : undefined };
  garderPrefs();
};
export const estGarde = (id: string) => gardes().some(g => g.id === id);

const refs = h('div', { class: 'refs', role: 'toolbar', 'aria-label': t('ac_references') }),
  pile = h('div', { class: 'pile-ac' }), vide = h('p', { class: 'note' }, t('ac_vide'));
const cartes = new Map<string, Carte>(); let dansPanneau = '';

/** Hauteur la plus basse d'une carte, en pixels. */
const PLANCHER = 140;
/** Un document gardé : son portrait, son résumé et son texte, que l'on peut corriger sur place. */
class Carte {
  private ed: Editeur | null = null; private media: Media | null = null; private vues: Window | null = null;
  private nom = h('span', { class: 'nomac' });
  private dessin = h('span', { class: 'ico' });
  private image = h('div', { class: 'imageac' });
  private resume = h('p', { class: 'resume' });
  private tete = h('div', { class: 'synac' }, this.image, this.resume);
  private zone = h('div', { class: 'zone zoneac' });
  private corps = h('div', { class: 'corpsac' });
  private outils = h('span', { class: 'outilsac' });
  private bouge = h('button', {
    type: 'button',
    class: 'rond',
    onclick: () => this.vues ? this.ramener() : this.detacher()
  });
  private bord = h('div', { class: 'bordac', title: t('ac_hauteur') });
  el = h('section', {
    class: 'carteac'
  }, h('header', {}, this.dessin, this.nom, this.outils, h('button', {
    type: 'button',
    class: 'rond',
    'data-c': 'ac_ouvrir',
    title: t('ac_ouvrir'),
    'aria-label': t('ac_ouvrir'),
    onclick: (e: MouseEvent) => void H.suivre('catulla:' + this.id, e.ctrlKey)
  }, pic('ouvrir', 15)), this.bouge, h('button', {
    type: 'button',
    class: 'rond',
    'data-c': 'ac_retirer',
    title: t('ac_retirer'),
    'aria-label': t('ac_retirer'),
    onclick: () => retirer(this.id)
  }, pic('fermer', 14))), this.corps, this.bord);
  constructor(readonly id: string) {
    this.el.dataset.garde = id; this.el.setAttribute('role', 'region');
    this.bord.addEventListener('pointerdown', e => {
      e.preventDefault();
      const y0 = e.clientY, h0 = this.el.offsetHeight;
      let v = h0;
      const va = (m: PointerEvent) => {
        v = Math.max(PLANCHER, h0 + m.clientY - y0);
        this.hauteur(v);
      }, fin = () => {
        removeEventListener('pointermove', va);
        retenir(gardes().map(g => g.id === id ? { ...g, h: v } : g));
      };
      addEventListener('pointermove', va);
      addEventListener('pointerup', fin, { once: true });
    });
    this.bord.addEventListener('dblclick', () => {
      this.hauteur();
      retenir(gardes().map(g => ({ id: g.id, ...(g.id !== id && g.h ? { h: g.h } : {}) })));
    });
    this.hauteur(gardes().find(g => g.id === id)?.h); this.nommer(); void this.remplir();
  }
  /** Une hauteur choisie à la main l'emporte sur le plancher de la feuille de style. */
  hauteur(v?: number) {
    this.el.style.flex = v ? `0 0 ${v}px` : '';
    this.el.style.minHeight = v ? `${PLANCHER}px` : '';
  }
  get detachee() { return !!this.vues; }
  private defaire() {
    this.ed?.detruire();
    this.ed = null;
    this.media?.fermer();
    this.media = null;
    this.outils.replaceChildren();
    this.corps.replaceChildren();
  }
  /** L'éditeur se construit dans la fenêtre qui le montre : ProseMirror écoute le document où il naît. */
  private async remplir() {
    this.defaire(); const f = fiches.get(this.id); if (!f) return;
    if (f.genre === 'media') {
      this.media = new Media();
      if (f.fichier?.ext === 'pdf') this.outils.replaceChildren(this.media.reglages);
      this.corps.append(this.media.el);
      this.el.classList.toggle('imageseule', f.fichier?.ext !== 'pdf');
      await this.media.montrer(this.id);
      return;
    }
    this.zone = this.corps.ownerDocument.createElement('div');
    this.zone.className = 'zone zoneac';
    this.corps.append(this.tete, this.zone);
    this.ed = new Editeur(this.zone, { cle: 'acote:' + this.id, ...H.editeur('acote:' + this.id) });
    try { await this.ed.montrer([this.id]); } catch (e) { avis(erreur(e)); }
  }
  nommer() {
    const f = fiches.get(this.id);
    if (!f) return;
    const n = nomDe(this.id)[0];
    this.nom.textContent = n;
    this.el.setAttribute('aria-label', n);
    this.dessin.replaceChildren(icone(f, false));
    poserPortrait(this.image, f);
    this.resume.textContent = f.synopsis.trim();
    this.resume.hidden = !f.synopsis.trim();
    this.tete.hidden = !f.image && !f.synopsis.trim();
    const c: Cle = this.vues ? 'ac_ramener' : 'ac_detacher';
    if (this.bouge.dataset.c !== c) {
      this.bouge.dataset.c = c;
      this.bouge.title = t(c);
      this.bouge.setAttribute('aria-label', t(c));
      this.bouge.replaceChildren(pic(this.vues ? 'inspecteur' : 'detacher', 15));
    }
    if (this.vues) this.vues.document.title = n;
  }
  /** Sa propre fenêtre, pour un second écran. Même page, même texte : ce qui s'écrit d'un côté se voit de l'autre. */
  detacher() {
    if (this.vues) { this.vues.focus(); return; }
    const w = window.open('', '_blank');
    if (!w) { avis(t('ac_fenetre_refusee')); return; }
    const d = w.document, r = d.documentElement;
    this.defaire();
    this.vues = w;
    r.lang = 'fr';
    r.dataset.theme = document.documentElement.dataset.theme ?? '';
    r.style.cssText = document.documentElement.style.cssText;
    racines.add(r);
    d.head.append(h('link', { rel: 'stylesheet', href: new URL('style.css', document.baseURI).href }));
    d.body.className = 'satellite';
    d.body.append(this.el);
    this.nommer();
    void this.remplir();
    w.addEventListener('pagehide', () => { if (this.vues === w) this.rentrer(); });
    w.addEventListener('keydown', e => {
      if (e.key === 'Escape' || (e.ctrlKey && e.key.toLowerCase() === 'w')) {
        e.preventDefault();
        this.ramener();
      } else if (e.ctrlKey && e.key.toLowerCase() === 's') { e.preventDefault(); H.enregistrer(); }
    });
    w.addEventListener('pointerdown', horsBulle, true);
    w.addEventListener('pointerdown', horsCommentaire, true);
    w.addEventListener('contextmenu', e => e.preventDefault());
    peindre();
  }
  /** La fenêtre se ferme, par sa croix ou d'ici : la carte retrouve sa place. */
  private rentrer() {
    const w = this.vues;
    if (!w) return;
    racines.delete(w.document.documentElement);
    this.vues = null;
    this.defaire();
    document.adoptNode(this.el);
    this.nommer();
    if (cartes.get(this.id) === this) { peindre(); void this.remplir(); }
  }
  ramener() { const w = this.vues; this.rentrer(); w?.close(); }
  fermer() {
    const w = this.vues;
    this.vues = null;
    if (w) racines.delete(w.document.documentElement);
    this.defaire();
    this.el.remove();
    w?.close();
  }
  viser() {
    if (this.vues) this.vues.focus(); else {
      this.el.scrollIntoView({ block: 'nearest' });
      if (this.ed) this.ed.vue.focus(); else this.media?.el.focus();
    }
  }
}

/** Garde un document à côté. Le même geste sur un document déjà gardé le met en vue. */
export function garder(ids: string[]) {
  const l = ids.filter(i => fiches.has(i) && fiches.get(i)!.genre !== 'separateur');
  if (!l.length) return;
  const neufs = l.filter(i => !estGarde(i));
  if (neufs.length) retenir([...gardes(), ...neufs.map(id => ({ id }))]);
  H.montrer(); peindre(); requestAnimationFrame(() => cartes.get(l[0])?.el.scrollIntoView({ block: 'nearest' }));
}
export function retirer(id: string) {
  retenir(gardes().filter(g => g.id !== id));
  peindre();
  refs.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
}
export const detacher = (id: string) => { if (!estGarde(id)) garder([id]); cartes.get(id)?.detacher(); };
/** Autre projet : rien n'est retiré de ce qui était gardé, seulement de l'écran. */
export function viderAcote() { for (const c of cartes.values()) c.fermer(); cartes.clear(); dansPanneau = ''; }

// ——— Pastilles ———
type Ref = { s: Signet; lieu: Lieu | null; rang: number };
const liste = (doc: string): Ref[] => {
  const l: Ref[] = duDocument(doc).map((s, rang) => ({ s, lieu: 'document', rang }));
  for (const [rang, s] of duProjet().entries())
    if (!l.some(x => x.s.genre === s.genre && x.s.cible === s.cible)) l.push({ s, lieu: 'projet', rang });
  for (const g of gardes())
    if (!l.some(x => x.s.genre === 'doc' && x.s.cible === g.id))
      l.push({ s: { genre: 'doc', cible: g.id }, lieu: null, rang: -1 });
  return l;
};
async function agir(s: Signet, autre = false) {
  if (s.genre === 'doc') {
    if (!fiches.has(s.cible)) avis(t('sg_mort_aide')); else if (autre) await H.suivre(
      'catulla:' + s.cible,
      true
    ); else if (estGarde(s.cible)) retirer(s.cible); else garder([
      s.cible
    ]);
    return;
  }
  try {
    if (s.genre === 'fichier') await invoke('ouvrir_fichier', { chemin: s.cible }); else await H.suivre(s.cible, false);
  } catch (e) { avis(erreur(e)); }
}
function entrees(doc: string, r: Ref): (Entree | '-')[] {
  const { s, lieu, rang } = r,
    off = lecture(),
    mort = s.genre === 'doc' && !fiches.has(s.cible),
    l = lieu === 'projet' ? duProjet() : duDocument(doc), poser = (v: Signet[]) => void changerSignets(lieu!, doc, v);
  const ouvrir: (Entree | '-')[] = s.genre === 'doc' ? [
    { nom: t('ac_voir'), coche: estGarde(s.cible), off: mort, faire: () => void agir(s) },
    { nom: t('ac_detacher'), off: mort, faire: () => detacher(s.cible) },
    { nom: t('ouvrir'), off: mort, faire: () => void H.suivre('catulla:' + s.cible, false) },
    { nom: t('ouvrir_autre'), off: mort, faire: () => void H.suivre('catulla:' + s.cible, true) }
  ] : [{ nom: t('ouvrir'), faire: () => void agir(s) }];
  if (!lieu)
    return [
      ...ouvrir,
      '-',
      { nom: t('ac_retenir'), off, faire: () => void ajouterSignets('document', doc, [s]) },
      { nom: t('ac_retenir_projet'), off, faire: () => void ajouterSignets('projet', doc, [s]) }
    ];
  return [...ouvrir, '-', {
    nom: t('renommer'), off, faire: async () => {
      const n = await demander(t('renommer'), nomSignet(s));
      if (n != null) {
        const { titre: _, ...reste } = s;
        poser(l.map((x, j) => j === rang ? { ...reste, ...(n && n !== nomSignet(reste) ? { titre: n } : {}) } : x));
      }
    }
  },
  {
    nom: t('monter'),
    touche: 'Alt+↑',
    off: off || !rang,
    faire: () => deplacer(doc, r, -1)
  }, { nom: t('descendre'), touche: 'Alt+↓', off: off || rang === l.length - 1, faire: () => deplacer(doc, r, 1) },
  {
    nom: t('ac_partout'), coche: lieu === 'projet', off, faire: async () => {
      await changerSignets(lieu, doc, l.filter((_, j) => j !== rang));
      await ajouterSignets(lieu === 'projet' ? 'document' : 'projet', doc, [s], false);
    }
  }, '-', { nom: t('sg_retirer'), touche: 'Suppr', off, faire: () => oter(doc, r) }];
}
let vise = ''; const cleDe = (r: Ref) => `${r.lieu ?? 'garde'}/${r.s.genre}:${r.s.cible}`;
function deplacer(doc: string, r: Ref, d: number) {
  const v = [...(r.lieu === 'projet' ? duProjet() : duDocument(doc))];
  if (r.rang + d < 0 || r.rang + d >= v.length) return;
  v.splice(r.rang + d, 0, v.splice(r.rang, 1)[0]);
  vise = cleDe(r);
  void changerSignets(r.lieu!, doc, v);
}
const oter = (doc: string, r: Ref) => {
  if (!r.lieu) { retirer(r.s.cible); return; }
  void changerSignets(r.lieu, doc, (r.lieu === 'projet' ? duProjet() : duDocument(doc)).filter((_, j) => j !== r.rang));
};
function pastille(doc: string, r: Ref): HTMLElement {
  const { s } = r,
    f = s.genre === 'doc' ? fiches.get(s.cible) : undefined,
    mort = s.genre === 'doc' && !f,
    jete = !!f && dansCorbeille(s.cible), n = nomSignet(s), carte = f && cartes.get(s.cible);
  const b: HTMLElement = h('button', {
    type: 'button',
    class: 'ref' + (mort ? ' mort' : ''),
    'data-ref': cleDe(r),
    'aria-pressed': f ? String(!!carte) : null,
    title: [
      s.genre === 'doc' ? '' : s.cible,
      r.lieu === 'projet' ? t('ac_du_projet') : '',
      jete ? t('dans_corbeille') : '',
      mort ? t('sg_mort_aide') : ''
    ].filter(Boolean).join('\n') || n,
    onclick: (e: MouseEvent) => void agir(s, e.ctrlKey),
    oncontextmenu: (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      menu(e.clientX, e.clientY, entrees(doc, r));
    },
    onkeydown: (e: KeyboardEvent) => {
      const k = e.key, off = lecture(), l = [...refs.querySelectorAll<HTMLElement>('button')];
      if (k === 'Delete' && !off) oter(doc, r); else if (e.altKey && (k === 'ArrowUp' || k === 'ArrowDown')) {
        if (!off && r.lieu) deplacer(doc, r, k === 'ArrowUp' ? -1 : 1);
      } else if (k === 'ArrowLeft' || k === 'ArrowRight') l[l.indexOf(b) + (k === 'ArrowLeft'
        ? -1
        : 1)]?.focus(); else if (k === 'ContextMenu' || (e.shiftKey && k === 'F10')) {
          const q = b.getBoundingClientRect();
          menu(q.left, q.bottom + 2, entrees(doc, r));
        } else return;
      e.preventDefault();
      e.stopPropagation();
    }
  },
    carte?.detachee
      ? pic('detacher', 15)
      : f ? icone(f, false) : pic(s.genre === 'lien' ? 'lien' : s.genre === 'doc' ? 'vide' : 'page', 15), h(
        'span',
        {},
        n
      ), jete && h('small', {}, t('dans_corbeille')));
  return b;
}
const plus: HTMLButtonElement = h('button', {
  type: 'button',
  class: 'ref plus',
  'data-c': 'ac_ajouter',
  title: t('ac_ajouter'),
  'aria-label': t('ac_ajouter'),
  'aria-haspopup': 'true',
  onclick: () => {
    const r = plus.getBoundingClientRect(),
      doc = dansPanneau, sortes = (o: Lieu): Entree[] => (['doc', 'lien', 'fichier'] as const).map(g => ({
        nom: t(`sg_${g}`), dessin: pic(g === 'doc' ? 'texte' : g === 'lien' ? 'lien' : 'page', 16), faire: async () => {
          const s = await demanderSignet(o, doc, g);
          if (s?.genre === 'doc') garder([s.cible]);
        }
      }));
    menu(r.left, r.bottom + 2, [
      ...sortes('document'),
      '-',
      { nom: t('ac_partout'), dessin: pic('epingle', 16), faire() { }, sous: () => sortes('projet') }
    ]);
  }
}, pic('plus', 15));

// ——— Panneau ———
let vu = '';
export function peindre() {
  const l = gardes().filter(g => fiches.has(g.id));
  for (const [id, c] of cartes) if (!l.some(g => g.id === id)) { c.fermer(); cartes.delete(id); }
  for (const g of l) if (!cartes.has(g.id)) cartes.set(g.id, new Carte(g.id)); else cartes.get(g.id)!.nommer();
  const ici = l.map(g => cartes.get(g.id)!).filter(c => !c.detachee).map(c => c.el);
  if (ici.length !== pile.children.length || ici.some((x, i) => pile.children[i] !== x)) pile.replaceChildren(...ici);
  if (!dansPanneau) return;
  const rs = liste(dansPanneau), k = JSON.stringify([dansPanneau, lecture(), rs.map(r => {
    const f = r.s.genre === 'doc' ? fiches.get(r.s.cible) : null;
    return [
      r,
      f && [
        nomDe(r.s.cible),
        f.icone,
        f.genre,
        f.vide,
        !!f.synopsis,
        dansCorbeille(r.s.cible),
        !!cartes.get(r.s.cible),
        cartes.get(r.s.cible)?.detachee
      ]
    ];
  })]);
  vide.hidden = rs.length > 0;
  if (k === vu && refs.childElementCount) return;
  vu = k;
  const foyer = vise || (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('.ref')?.dataset.ref || '',
    tenait = refs.contains(document.activeElement);
  vise = '';
  plus.disabled = lecture();
  refs.replaceChildren(...rs.map(r => pastille(dansPanneau, r)), plus);
  if (foyer && tenait)
    ([
      ...refs.querySelectorAll<HTMLElement>('.ref')
    ].find(x => x.dataset.ref === foyer) ?? refs.querySelector<HTMLElement>('.ref'))?.focus();
}
/** Installe le panneau dans l'inspecteur, pour ce document. */
export function montrerAcote(doc: string, corps: HTMLElement) {
  dansPanneau = doc;
  if (corps.firstChild !== refs) corps.replaceChildren(refs, vide, pile);
  peindre();
}
export const quitterAcote = () => { dansPanneau = ''; };
quand('arbre', () => { if (cartes.size) peindre(); });
