// Images posées dans un texte : les choisir, les ranger dans le projet, les montrer entre deux paragraphes avec leur légende.
import {
  NodeSelection, Plugin, PluginKey, TextSelection, type EditorState
} from 'prosemirror-state';
import type { EditorView, NodeView } from 'prosemirror-view';
import type { Node } from 'prosemirror-model';
import { closeHistory } from 'prosemirror-history';
import { invoke, type Complet } from './api.ts';
import { avis, boite, cadre, champ, h, menu, type Entree } from './dom.ts';
import { attendreOperations, enFile, enregistrer, fiches, nomDe, operer, S } from './etat.ts';
import { vivants } from './etats.ts';
import { rond } from './fenetre.ts';
import { pic } from './icones.ts';
import { adresse, GENRES, peindre } from './images.ts';
import { aRecrire, tailleGardee } from './photo.ts';
import { schema, TAILLES_IMAGE, type TailleImage } from './schema.ts';
import { erreur, t, type Cle } from './textes.ts';

/** Au-delà, l'image est réduite : 3 000 points font une pleine page d'un grand livre, à 300 points par pouce. */
const COTE = 3000, LOURD = 6e6;
export interface Illustration { src: string; ext: string; l: number; h: number }
interface Vignette { genre: 'texte' | 'portrait' | 'media'; id: string; ext: string; doc: string; legende: string }
const estImage = (n: Node | null | undefined) => n?.type === schema.nodes.image;
/** L'image choisie d'un clic, si c'en est une. */
export const imageChoisie = (s: EditorState): NodeSelection | null =>
  s.selection instanceof NodeSelection && estImage(s.selection.node) ? s.selection : null;

/** Change la taille d'une image sans ouvrir son texte : la `rang`-ième de celui-ci. */
export const retailler = (doc: string, rang: number, taille: TailleImage) => operer(async () => {
  const [d] = await invoke<Complet[]>('lire_plusieurs', { ids: [doc] }), contenu = d?.contenu,
    x = contenu?.filter(b => b.type === 'image')[rang];
  const attrs = x?.attrs as Record<string, unknown> | undefined;
  if (!x || attrs?.taille === taille) return null;
  x.attrs = { ...attrs, taille };
  return { nom: 'image', modifs: [{ id: doc, champs: { contenu } }] };
});

// ——— Le fichier ———
/** Une image prête à entrer dans un livre : en PNG ou en JPEG, droite, sans rien de l'appareil qui l'a prise. `null` : telle quelle. */
async function preparer(b: Blob): Promise<{ b: Blob | null; l: number; h: number }> {
  const u = URL.createObjectURL(b);
  try {
    const i = new Image();
    i.src = u;
    await i.decode().catch(() => { throw { code: 'media_illisible' }; });
    const dessin = b.type === GENRES.svg, l = i.naturalWidth, k = i.naturalHeight;
    if (!l || !k) throw { code: 'media_illisible' };
    const [large, haut] = tailleGardee(l, k, dessin ? COTE / 1.5 : COTE, dessin),
      o = new Uint8Array(await b.arrayBuffer());
    if (/png|jpeg/.test(b.type) && large === l && b.size < LOURD && !aRecrire(o)) return { b: null, l, h: k };
    return { b: await peindre(i, large, haut), l: large, h: haut };
  } finally { URL.revokeObjectURL(u); }
}
const genreDe = (o: ArrayBuffer): string => {
  const x = new Uint8Array(o, 0, Math.min(12, o.byteLength));
  return x[0] === 0x89 ? GENRES.png : x[0] === 0xff ? GENRES.jpg : x[0] === 0x47 ? GENRES.gif : GENRES.webp;
};
/** Range une image dans le projet. La préparer prend du temps : si l'on a changé de projet, elle n'entre pas dans l'autre. */
export async function ranger(b: Blob): Promise<Illustration> {
  const projet = S.P?.chemin, p = await preparer(b), o = new Uint8Array(await (p.b ?? b).arrayBuffer());
  if (!projet || S.P?.chemin !== projet) throw { code: 'projet_ferme' };
  const x = await enFile(() => invoke<{ id: string; ext: string }>('deposer_image', o));
  return { src: x.id, ext: x.ext, l: p.l, h: p.h };
}
const octets = (v: Vignette) => v.genre === 'media'
  ? invoke<ArrayBuffer>('media', { id: v.id }).then(o => new Blob([o], { type: GENRES[v.ext.toLowerCase()] ?? '' }))
  : invoke<ArrayBuffer>('image', { id: v.id, ext: v.ext }).then(o => new Blob([o], { type: GENRES[v.ext] }));
/** Une image déjà dans le projet sert telle quelle : deux textes peuvent montrer le même fichier. */
async function reprendre(v: Vignette): Promise<Illustration> {
  const b = await octets(v), p = await preparer(b);
  return p.b || v.genre === 'media' ? ranger(b) : { src: v.id, ext: v.ext, l: p.l, h: p.h };
}

// ——— La choisir ———
async function depuisOrdinateur(titre: Cle): Promise<Illustration | null> {
  const chemin = await invoke<string | null>('dialogue', { genre: 'image', titre: t(titre), nom: '' });
  if (!chemin) return null;
  const o = await invoke<ArrayBuffer>('lire_image', { chemin });
  return ranger(new Blob([o], { type: genreDe(o) }));
}
/** Les images du projet d'abord ; celles de l'ordinateur à côté. Sans image dans le projet, tout de suite l'ordinateur. */
export async function choisirIllustration(titre: Cle = 'ig_inserer'): Promise<Illustration | null> {
  await enregistrer();
  const l = await enFile(() => invoke<Vignette[]>('galerie'));
  if (!l.length) return depuisOrdinateur(titre);
  const r = await cadre<Vignette | 'ordinateur'>(t(titre), 'galerie', (fin, d) => {
    let vise = l[0];
    const inserer = h('button', { type: 'submit', class: 'fort', 'data-cle': 'inserer' }, t('inserer')),
      tuiles = l.map(v => {
        const toile = h('canvas', { width: 368, height: 244 }), nom = v.legende || nomDe(v.doc)[0],
          b = h('button', {
            type: 'button', class: 'imagette', title: nom, 'aria-pressed': String(v === vise),
            onclick: () => viser(v), ondblclick: () => fin(v)
          }, h('span', {}, toile), h('span', { class: 'nom' }, nom));
        return { v, b, toile, vu: false };
      });
    const viser = (v: Vignette) => {
      vise = v;
      for (const x of tuiles) x.b.setAttribute('aria-pressed', String(x.v === v));
    };
    // Seules les images à l'écran sont lues, une par une, et il n'en reste que la vignette.
    let file = Promise.resolve();
    const oeil = new IntersectionObserver(es => {
      for (const e of es) {
        const x = tuiles.find(y => y.b === e.target);
        if (!e.isIntersecting || !x || x.vu) continue;
        x.vu = true;
        oeil.unobserve(x.b);
        file = file.then(() => d.isConnected
          ? remplir(x.toile, x.v)
          : undefined).catch(() => x.b.classList.add('manque'));
      }
    });
    const grille = h('div', {
      class: 'imagettes', role: 'group', 'aria-label': t('ig_projet'), onkeydown: (e: KeyboardEvent) => {
        const i = tuiles.findIndex(x => x.b === document.activeElement),
          pas = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[e.key];
        if (e.key === 'Enter' && i >= 0) { e.preventDefault(); fin(tuiles[i].v); }
        const n = pas && i >= 0 ? tuiles[i + pas] : null;
        if (pas) e.preventDefault();
        if (n) { viser(n.v); n.b.focus(); }
      }
    }, ...tuiles.map(x => x.b));
    tuiles[0].b.setAttribute('autofocus', '');
    requestAnimationFrame(() => tuiles.forEach(x => oeil.observe(x.b)));
    return h('form', { onsubmit: (e: Event) => { e.preventDefault(); fin(vise); } },
      h('div', { class: 'tetegalerie' }, h('h2', {}, t(titre)), rond(t('fermer'), 'fermer', () => fin(null), 17)),
      h('div', { class: 'dedans' }, h('h3', {}, t('ig_projet')), grille),
      h('div', { class: 'bas' }, h('button', {
        type: 'button', class: 'bord ordinateur', 'data-cle': 'ordinateur', onclick: () => fin('ordinateur')
      }, pic('importer', 17), t('ig_ordinateur')), h('button', {
        type: 'button', 'data-cle': 'annuler_dialogue', onclick: () => fin(null)
      }, t('annuler_dialogue')), inserer));
  });
  return r === 'ordinateur' ? depuisOrdinateur(titre) : r && reprendre(r);
}
async function remplir(c: HTMLCanvasElement, v: Vignette) {
  const u = URL.createObjectURL(await octets(v));
  try {
    const i = new Image();
    i.src = u;
    await i.decode();
    const k = Math.max(c.width / i.naturalWidth, c.height / i.naturalHeight),
      l = i.naturalWidth * k, y = i.naturalHeight * k,
      x = c.getContext('2d')!;
    x.imageSmoothingQuality = 'high';
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(i, (c.width - l) / 2, (c.height - y) / 2, l, y);
  } finally { URL.revokeObjectURL(u); }
}

// ——— La poser ———
/** Où va une image : le texte, le rang du bloc devant lequel elle passe, et si ce bloc est un paragraphe vide dont elle prend la place. */
interface Lieu { id: string; rang: number; vide: boolean }
/** Entre deux paragraphes, jamais dedans : à la place d'un paragraphe vide, avant celui dont le curseur est au début, après les autres. */
function lieuDe(d: Node, pos: number): Lieu | null {
  const $p = d.resolve(Math.min(pos, d.content.size)), id = $p.depth ? $p.node(1).attrs.id as string : '';
  if (!id) return null;
  if ($p.depth === 1) return { id, rang: $p.index(1), vide: false };
  const p = $p.node(2), paragraphe = p.type === schema.nodes.paragraphe, vide = paragraphe && !p.content.size;
  return { id, rang: $p.index(1) + (vide || (paragraphe && !$p.parentOffset) ? 0 : 1), vide };
}
/** Le temps de choisir une image et de la réduire, on peut écrire, ouvrir un autre texte ou en changer l'ordre. Sa place est donc retenue
 * dans le texte lui-même, où elle suit ce qui s'écrit autour. */
const cleAncre = new PluginKey<Map<number, number>>('ancres');
/** Sans `pos`, la place est rendue. */
type Ancre = { n: number; pos?: number };
export const ancres = () => new Plugin<Map<number, number>>({
  key: cleAncre,
  state: {
    init: () => new Map(), apply(tr, m) {
      const x = tr.getMeta(cleAncre) as Ancre | undefined;
      if (!x && (!m.size || !tr.docChanged)) return m;
      const r = new Map([...m].map(([k, p]) => [k, tr.mapping.map(p)]));
      if (x) { if (x.pos == null) r.delete(x.n); else r.set(x.n, x.pos); }
      return r;
    }
  }
});
let numero = 0;
/** Les opérations de structure refusent toute écriture pendant qu'elles durent : ce qui arrive alors attend. */
async function libre() {
  for (let i = 0; S.occupe && i < 500; i++) {
    await attendreOperations();
    if (S.occupe) await new Promise(r => setTimeout(r, 20));
  }
}
/** Pose, l'une après l'autre, des images qui arrivent plus tard, là où se trouve le curseur maintenant. */
export async function deposer(v: EditorView, l: (() => Promise<Illustration | null>)[]) {
  const n = ++numero, projet = S.P?.chemin, depart = lieuDe(v.state.doc, v.state.selection.$to.pos);
  if (!depart || !v.editable) return;
  const visible = () => v.isDestroyed ? undefined : cleAncre.getState(v.state)?.get(n),
    // Le texte que l'on a quitté garde sa place, tant que son état est en mémoire.
    quitte = () => [...vivants].find(e => !e.vue && cleAncre.getState(e.etat)?.has(n)),
    retenir = (pos: number) => v.dispatch(v.state.tr.setMeta(cleAncre, { n, pos })),
    oublier = () => {
      const e = quitte();
      if (visible() != null) v.dispatch(v.state.tr.setMeta(cleAncre, { n }));
      if (e) e.etat = e.etat.apply(e.etat.tr.setMeta(cleAncre, { n }));
    };
  let lieu = depart, curseur = v.state.selection.head;
  retenir(v.state.selection.$to.pos);
  try {
    for (const f of l) {
      const x = await f();
      if (!x) return;
      await libre();
      if (S.P?.chemin !== projet) throw { code: 'projet_ferme' };
      const ici = visible(), e = quitte(),
        vrai = ici != null ? lieuDe(v.state.doc, ici) : e && lieuDe(e.etat.doc, cleAncre.getState(e.etat)!.get(n)!);
      if (vrai?.id === lieu.id) lieu = vrai;
      if (ici != null && vrai?.id === lieu.id && v.editable) {
        // L'image se choisit d'elle-même, sauf si l'on est parti écrire plus loin : elle ne prend pas le curseur.
        const suivre = v.state.selection.head === curseur;
        retenir(dansLeTexte(v, x, lieu, suivre));
        curseur = suivre ? v.state.selection.head : -1;
        continue;
      }
      const notes = lieu.id.startsWith('notes:'), doc = notes ? lieu.id.slice(6) : lieu.id;
      if (!fiches.has(doc)) { avis(t('ig_sans_texte'), 9000); return; }
      if (!await parLeProjet(x, doc, notes ? 'notes' : 'contenu', lieu)) return;
      avis(t('ig_posee', { n: nomDe(doc)[0] }), 7000);
      // La suivante va juste après.
      lieu = { ...lieu, rang: lieu.rang + 1, vide: false };
      oublier();
    }
  } catch (e) { avis(erreur(e), 9000); } finally { oublier(); }
}
/** Dans le texte affiché. Rend la place qui suit l'image. */
function dansLeTexte(v: EditorView, x: Illustration, { id, rang, vide }: Lieu, suivre: boolean): number {
  const s = v.state, P = schema.nodes.paragraphe, tr = closeHistory(s.tr);
  let de = 0;
  s.doc.forEach((n, p) => {
    if (n.attrs.id !== id) return;
    de = p + 1;
    for (let k = 0; k < rang; k++) de += n.child(k).nodeSize;
  });
  const a = vide ? de + s.doc.nodeAt(de)!.nodeSize : de;
  tr.replaceWith(de, a, [schema.nodes.image.create(x), ...(s.doc.resolve(a).nodeAfter ? [] : [P.create()])]);
  if (suivre) tr.setSelection(NodeSelection.create(tr.doc, de)).scrollIntoView();
  v.dispatch(tr);
  // La boîte où l'on a choisi l'image a rendu le clavier à la page.
  if (suivre && v.dom.ownerDocument.activeElement === v.dom.ownerDocument.body) v.focus();
  return de + v.state.doc.nodeAt(de)!.nodeSize;
}
/** Dans un texte que l'on a quitté : une opération du projet, que l'on peut annuler. */
const parLeProjet = (x: Illustration, doc: string, champ: 'contenu' | 'notes', { rang, vide }: Lieu) =>
  operer(async () => {
    const [d] = await invoke<Complet[]>('lire_plusieurs', { ids: [doc] }), l = [...d[champ]],
      r = Math.min(rang, l.length),
      remplace = vide && l[r]?.type === 'paragraphe' && !(l[r].content as unknown[] | undefined)?.length;
    l.splice(r, remplace ? 1 : 0, schema.nodes.image.create(x).toJSON());
    if (r === l.length - 1) l.push({ type: 'paragraphe', attrs: { style: 'corps' } } as typeof l[number]);
    return { nom: 'image', modifs: [{ id: doc, champs: { [champ]: l } }] };
  });
/** Ce qui se tape quand l'image est choisie va dans sa légende, au lieu de la remplacer. */
export function versLegende(v: EditorView): boolean {
  const c = imageChoisie(v.state);
  if (c) v.dispatch(v.state.tr.setSelection(TextSelection.create(v.state.doc, c.to - 1)));
  return !!c;
}
/** Ce qui se colle quand l'image est choisie va dessous, dans un paragraphe à lui. */
export function sousImage(v: EditorView) {
  const c = imageChoisie(v.state);
  if (!c) return;
  const tr = v.state.tr.insert(c.to, schema.nodes.paragraphe.create());
  v.dispatch(tr.setSelection(TextSelection.create(tr.doc, c.to + 1)));
}
/** Les fichiers d'image d'un collage ou d'un dépôt. */
export const fichiersImages = (d: DataTransfer | null) => [...d?.files ?? []].filter(f => f.type.startsWith('image/'));

// ——— La montrer ———
const ratio = (n: Node) => n.attrs.l > 0 && n.attrs.h > 0 ? n.attrs.l / n.attrs.h : 1.5;
const TAILLES: Record<TailleImage, Cle> = {
  petite: 'ig_petite', moyenne: 'ig_moyenne', grande: 'ig_grande', page: 'ig_page'
};
function montrer(i: HTMLImageElement, src: string, ext: string, desc: string, r: number) {
  i.alt = desc;
  i.style.setProperty('--ratio', String(r));
  if (i.dataset.image === src) return;
  i.dataset.image = src;
  i.classList.remove('manque');
  i.removeAttribute('src');
  adresse(src, ext).then(u => { if (i.dataset.image === src) i.src = u; }, () => {
    if (i.dataset.image === src) { i.classList.add('manque'); if (!i.alt) i.alt = t('ig_perdue'); }
  });
}
/** Les images d'un texte montré en lecture seule, qui n'a pas d'éditeur pour les charger. */
export function montrerImages(z: ParentNode) {
  for (const f of z.querySelectorAll<HTMLElement>('figure.image')) {
    const i = h('img', { draggable: false }), { src = '', ext = '', desc = '', l = '', h: k = '' } = f.dataset;
    f.prepend(h('div', { class: 'cadreimage' }, i));
    f.classList.toggle('sanslegende', !f.querySelector('figcaption')?.textContent);
    montrer(i, src, ext, desc, Number(l) / Number(k) || 1.5);
  }
}
/** Une image dans l'éditeur : un clic la choisit, et une petite barre paraît au-dessus. La légende s'écrit dessous. */
export class VueImage implements NodeView {
  dom: HTMLElement;
  contentDOM: HTMLElement;
  private image: HTMLImageElement;
  private cadre: HTMLElement;
  private barre: HTMLElement;
  private finie = false;
  constructor(
    public node: Node,
    readonly vue: EditorView,
    readonly pos: () => number | undefined,
    readonly lecture: () => boolean
  ) {
    // Dans la fenêtre qui la montre : un document gardé à côté peut en avoir une à lui.
    const page = vue.dom.ownerDocument, e = <K extends keyof HTMLElementTagNameMap>(b: K, c = '') => {
      const x = page.createElement(b);
      if (c) x.className = c;
      return x;
    };
    this.dom = e('figure', 'image');
    this.barre = e('div', 'barreimage');
    this.barre.contentEditable = 'false';
    this.cadre = e('div', 'cadreimage');
    this.cadre.contentEditable = 'false';
    this.image = e('img');
    this.image.draggable = false;
    this.contentDOM = e('figcaption');
    this.contentDOM.dataset.vide = t('ig_legende');
    this.cadre.append(this.image);
    this.dom.append(this.barre, this.cadre, this.contentDOM);
    this.cadre.addEventListener('mousedown', x => {
      if (x.button > 1 || !vue.editable) return;
      x.preventDefault();
      this.choisir();
    });
    this.cadre.addEventListener('contextmenu', x => {
      if (!vue.editable || page !== document) return;
      x.preventDefault();
      x.stopPropagation();
      this.choisir();
      menu(x.clientX, x.clientY, this.entrees());
    });
    this.barre.addEventListener('mousedown', x => x.preventDefault());
    this.barre.addEventListener('keydown', x => {
      const l = [...this.barre.querySelectorAll('button')], i = l.indexOf(page.activeElement as HTMLButtonElement),
        pas = x.key === 'ArrowRight' ? 1 : x.key === 'ArrowLeft' ? -1 : 0;
      if (x.key === 'Escape') vue.focus(); else if (pas) l[(i + pas + l.length) % l.length].focus(); else return;
      x.preventDefault();
      x.stopPropagation();
    });
    this.peindre();
  }
  private peindre() {
    const { src, ext, taille, desc } = this.node.attrs;
    this.dom.dataset.taille = taille;
    this.dom.classList.toggle('sanslegende', !this.node.content.size);
    montrer(this.image, src, ext, desc, ratio(this.node));
    for (const b of this.barre.querySelectorAll<HTMLElement>('[data-t]'))
      b.setAttribute('aria-pressed', String(b.dataset.t === taille));
  }
  choisir() {
    const p = this.pos();
    if (p == null) return;
    this.vue.dispatch(this.vue.state.tr.setSelection(NodeSelection.create(this.vue.state.doc, p)));
    this.vue.focus();
  }
  private poser(a: Record<string, unknown>) {
    const p = this.pos();
    if (this.finie || p == null) return;
    const tr = closeHistory(this.vue.state.tr);
    for (const [k, v] of Object.entries(a)) if (this.node.attrs[k] !== v) tr.setNodeAttribute(p, k, v);
    if (tr.docChanged) this.vue.dispatch(tr);
  }
  private async decrire() {
    const z = h('textarea', { rows: 3, value: this.node.attrs.desc, maxLength: 500 }),
      r = await boite<string>(t('ig_description').replace('…', ''), [
        champ('ig_desc_quoi', z), h('p', { class: 'note' }, t('ig_desc_note'))
      ], [
        { cle: 'annuler_dialogue', valeur: () => null as never },
        { cle: 'valider', valeur: () => z.value, fort: true }
      ]);
    if (r != null) this.poser({ desc: r.replace(/\s+/g, ' ').trim() });
  }
  private async remplacer() {
    try {
      const x = await choisirIllustration('ig_remplacer_titre');
      if (!x) return;
      await libre();
      if (this.finie) avis(t('ig_pas_remplacee'), 9000); else this.poser({ ...x });
    } catch (e) { avis(erreur(e)); }
  }
  private retirer() {
    this.choisir();
    if (imageChoisie(this.vue.state))
      this.vue.dispatch(closeHistory(this.vue.state.tr).deleteSelection().scrollIntoView());
  }
  private entrees(): (Entree | '-')[] {
    return [
      ...TAILLES_IMAGE.map(x => ({
        nom: t(TAILLES[x]), coche: this.node.attrs.taille === x, faire: () => this.poser({ taille: x })
      })), '-', { nom: t('ig_description'), faire: () => void this.decrire() },
      { nom: t('ig_remplacer'), faire: () => void this.remplacer() }, '-',
      { nom: t('ig_retirer'), faire: () => this.retirer() }
    ];
  }
  selectNode() {
    this.dom.classList.add('choisie');
    if (!this.vue.editable || this.lecture()) return;
    const b = (c: Cle, faire: () => void) => h('button', { type: 'button', 'data-c': c, onclick: faire }, t(c));
    this.barre.setAttribute('role', 'toolbar');
    this.barre.setAttribute('aria-label', t('ig_image'));
    this.barre.replaceChildren(h('div', {}, h('span', { class: 'groupe', role: 'group', 'aria-label': t('ig_taille') },
      ...TAILLES_IMAGE.map(x => h('button', {
        type: 'button', 'data-t': x, onclick: () => this.poser({ taille: x })
      }, t(TAILLES[x])))), h('i'), b('ig_description', () => void this.decrire()),
      b('ig_remplacer', () => void this.remplacer()), rond(t('ig_retirer'), 'corbeille', () => this.retirer(), 16)));
    this.peindre();
  }
  deselectNode() { this.dom.classList.remove('choisie'); this.barre.replaceChildren(); }
  /** Tabulation : du texte à la barre. */
  versBarre() { this.barre.querySelector('button')?.focus(); }
  update(n: Node) {
    if (n.type !== this.node.type) return false;
    this.node = n;
    this.peindre();
    return true;
  }
  stopEvent(e: Event) {
    const x = e.target as globalThis.Node;
    return this.barre.contains(x) || (this.cadre.contains(x) && !/^(drag|drop)/.test(e.type));
  }
  ignoreMutation(m: { type: string; target: globalThis.Node }) {
    return m.type !== 'selection' && (!this.contentDOM.contains(m.target)
      || (m.type === 'attributes' && m.target === this.contentDOM));
  }
  destroy() { this.finie = true; }
}
/** Touches frappées pendant qu'une image est choisie. */
export function toucheSurImage(v: EditorView, e: KeyboardEvent): boolean {
  const c = v.editable && imageChoisie(v.state);
  if (!c) return false;
  if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey) {
    (v.nodeDOM(c.from) as HTMLElement | null)?.querySelector<HTMLElement>('.barreimage button')?.focus();
    e.preventDefault();
    return true;
  }
  const lettre = e.key.length === 1 && (!(e.ctrlKey || e.metaKey || e.altKey) || e.getModifierState('AltGraph'));
  if (lettre || ['Dead', 'Process', 'Unidentified'].includes(e.key)) versLegende(v);
  return false;
}
