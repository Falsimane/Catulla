// Où se trouve ce qu'on cherche dans le texte affiché, notes comprises. Rien n'est écrit dans le document.
import { Plugin, PluginKey, type EditorState } from 'prosemirror-state';
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view';
import type { Node } from 'prosemirror-model';
import { plat, schema } from './schema.ts';
/** `note` : place de la note qui contient l'occurrence, ou -1. */
export interface Occurrence { de: number; a: number; note: number }
export interface Relevees { re: RegExp | null; l: Occurrence[] }
interface Etat extends Relevees { doc: Node | null; n: number; large: boolean; deco: DecorationSet }
const VIDE: Etat = { re: null, doc: null, l: [], n: -1, large: false, deco: DecorationSet.empty },
  cle = new PluginKey<Etat>('chercher');
/** Redessiner les paragraphes teintés coûte bien plus que chercher : d'abord les occurrences voisines de la courante, puis les autres après une pause. */
const PROCHES = 150, TEINTES = 1500;
/** Un paragraphe inchangé n'est relu qu'une fois par recherche. */
let lus = new WeakMap<Node, Occurrence[]>(), lusPour: RegExp | null = null;
function lire(b: Node, re: RegExp): Occurrence[] {
  const deja = lus.get(b);
  if (deja) return deja;
  const l = [...plat(b).matchAll(re)].filter(x => x[0]).map(x => ({ de: x.index, a: x.index + x[0].length, note: -1 })),
    n = l.length;
  b.forEach((c, p) => {
    if (c.type === schema.nodes.note)
      for (const x of plat(c).matchAll(re))
        if (x[0]) l.push({ de: p + 1 + x.index, a: p + 1 + x.index + x[0].length, note: p });
  });
  if (l.length > n) l.sort((x, y) => x.de - y.de);
  lus.set(b, l);
  return l;
}
export function occurrences(doc: Node, re: RegExp): Occurrence[] {
  if (re !== lusPour) { lus = new WeakMap(); lusPour = re; }
  const v: Occurrence[] = [];
  doc.forEach((s, p) => s.forEach((b, q) => {
    if (!b.isTextblock) return;
    const d = p + q + 2;
    for (const x of lire(b, re)) v.push({ de: d + x.de, a: d + x.a, note: x.note < 0 ? -1 : d + x.note });
  }));
  return v;
}
function teinter(doc: Node, l: Occurrence[], n: number, combien: number): DecorationSet {
  const de = Math.max(0, Math.min(Math.max(0, n) - combien / 2, l.length - combien)), v: Decoration[] = [];
  for (let i = de; i < Math.min(l.length, de + combien); i++) {
    const x = l[i], class_ = i === n ? 'trouvaille courante' : 'trouvaille';
    if (x.note < 0) v.push(Decoration.inline(x.de, x.a, { class: class_ }));
    // Une note montre son appel : une seule teinte, celle de l'occurrence courante s'il y en a une dedans.
    else if (i === n || (l[i - 1]?.note !== x.note && l[n]?.note !== x.note))
      v.push(Decoration.node(x.note, x.note + doc.nodeAt(x.note)!.nodeSize, { class: class_ }));
  }
  return DecorationSet.create(doc, v);
}
/** `suivre` est prévenu quand le texte change ou qu'un autre document paraît. */
let suivre: (v: EditorView, neuf: boolean) => void = () => { };
export const surChangement = (f: typeof suivre) => { suivre = f; };
export const chercheur = () => new Plugin<Etat>({
  key: cle,
  state: {
    init: () => VIDE,
    apply: (tr, v) => (tr.getMeta(cle) as Etat | undefined)
      ?? (tr.docChanged && v.re ? { ...v, deco: v.deco.map(tr.mapping, tr.doc) } : v)
  },
  props: { decorations: s => cle.getState(s)!.deco },
  view: v => {
    suivre(v, true);
    return { update(v, avant) { if (v.state.doc !== avant.doc) suivre(v, false); } };
  }
});
/** Recherche en cours dans cet éditeur, à jour du texte. */
export function trouvees(s: EditorState): Relevees & { n: number } {
  const e = cle.getState(s) ?? VIDE;
  return !e.re ? VIDE : e.doc === s.doc ? e : { re: e.re, l: occurrences(s.doc, e.re), n: -1 };
}
/** Pose une recherche ; `n` est l'occurrence courante. Rien, et les teintes s'en vont. */
export function poser(vue: EditorView, re: RegExp | null, l: Occurrence[] = [], n = -1, tr = vue.state.tr) {
  const avant = cle.getState(vue.state) ?? VIDE;
  if (!re && !avant.re && !tr.selectionSet) return;
  const large = avant.re === re && avant.large;
  vue.dispatch(tr.setMeta(cle, re ? {
    re, doc: tr.doc, l, n, large, deco: teinter(tr.doc, l, n, large ? TEINTES : PROCHES)
  } : VIDE));
}
/** Teinte aussi ce qui est loin de l'occurrence courante. */
export function etendre(vue: EditorView) {
  const e = cle.getState(vue.state) ?? VIDE;
  if (!e.re || e.large || e.doc !== vue.state.doc) return;
  const deco = e.l.length > PROCHES ? teinter(e.doc, e.l, e.n, TEINTES) : e.deco;
  vue.dispatch(vue.state.tr.setMeta(cle, { ...e, large: true, deco }));
}
