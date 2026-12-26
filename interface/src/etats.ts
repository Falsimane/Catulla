// États d'édition vivants : ceux des volets et ceux gardés pour l'historique. Un document présent dans plusieurs
// états y reste identique : chaque modification est rejouée partout, sans entrer dans l'historique des autres.
import type { EditorState, Transaction } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import type { Node } from 'prosemirror-model';
import { StepMap, type Step } from 'prosemirror-transform';
import { closeHistory, redoDepth, undoDepth } from 'prosemirror-history';
import { section, type Bloc } from './schema.ts';
export interface Vivant { cle: string; etat: EditorState; vue: EditorView | null; defile: number; usage: number }
export const vivants = new Set<Vivant>();
let horloge = 0;
export const toucher = (v: Vivant) => { v.usage = ++horloge; vivants.add(v); };
export function placeDe(d: Node, id: string): { pos: number; node: Node } | null {
  let r: { pos: number; node: Node } | null = null;
  d.forEach((n, p) => { if (n.attrs.id === id) r = { pos: p, node: n }; });
  return r;
}
/** Section à jour d'un document, si un état la contient. */
export function sectionDe(id: string): Node | null {
  for (const v of vivants) { const s = placeDe(v.etat.doc, id); if (s) return s.node; }
  return null;
}
const appliquer = (v: Vivant, tr: Transaction) => {
  tr.setMeta('distant', true).setMeta('addToHistory', false);
  if (v.vue) v.vue.dispatch(tr); else v.etat = v.etat.apply(tr);
};
const bornes = (s: Step): [number, number] => {
  const x = s as unknown as { from?: number; to?: number; pos?: number };
  return [x.from ?? x.pos ?? 0, x.to ?? x.pos ?? 0];
};
export function touchees(tr: Transaction): string[] {
  const a = new Map<string, Node>(), v: string[] = [];
  tr.before.forEach(s => void a.set(s.attrs.id, s));
  tr.doc.forEach(s => { if (a.get(s.attrs.id) !== s) v.push(s.attrs.id); });
  return v;
}
/** Donne à une section un nouveau contenu en ne touchant que ce qui diffère : ce qui a été tapé ailleurs reste annulable. */
function retoucher(v: Vivant, t: Transaction, id: string, neuf: Node): Transaction {
  const x = placeDe(t.doc, id)!;
  if (x.node.eq(neuf)) return t;
  const depart = t.steps.length, memes = x.node.childCount === neuf.childCount;
  const ecart = (a: Node, b: Node, p: number) => {
    const de = a.content.findDiffStart(b.content);
    if (de == null) return;
    let { a: fa, b: fb } = a.content.findDiffEnd(b.content)!;
    const c = de - Math.min(fa, fb);
    if (c > 0) { fa += c; fb += c; }
    t.replace(p + 1 + de, p + 1 + fa, b.slice(de, fb));
  };
  try {
    if (!memes) ecart(x.node, neuf, x.pos); else {
      let p = x.pos + x.node.nodeSize - 1;
      for (let i = neuf.childCount - 1; i >= 0; i--) {
        const a = x.node.child(i), b = neuf.child(i);
        p -= a.nodeSize;
        if (a.eq(b)) continue;
        if (a.isTextblock && a.sameMarkup(b)) ecart(a, b, p); else t.replaceWith(p, p + a.nodeSize, b);
      }
    }
  } catch { /* repli ci-dessous */ }
  const fait = placeDe(t.doc, id); if (fait?.node.eq(neuf) && t.doc.childCount === v.etat.doc.childCount) return t;
  const r = depart ? t : v.etat.tr, y = placeDe(r.doc, id)!;
  return r.replaceWith(y.pos + 1, y.pos + y.node.nodeSize - 1, neuf.content);
}
/** Rejoue une modification dans les autres états. Repli sûr : remplacer la section entière. */
export function propager(source: Vivant, tr: Transaction) {
  const ids = touchees(tr); if (!ids.length) return;
  for (const v of vivants) {
    if (v === source) continue;
    const communs = ids.filter(i => placeDe(v.etat.doc, i));
    if (!communs.length) continue;
    let t = v.etat.tr;
    for (let k = 0; k < tr.steps.length; k++) {
      const avant = tr.docs[k],
        [de, a] = bornes(tr.steps[k]), i = avant.resolve(Math.min(de, avant.content.size)).index(0);
      if (i >= avant.childCount) continue;
      const s = avant.child(i), debut = placeDe(avant, s.attrs.id)!.pos;
      if (a > debut + s.nodeSize || !communs.includes(s.attrs.id)) continue;
      const ici = placeDe(t.doc, s.attrs.id);
      if (!ici) continue;
      const e = tr.steps[k].map(StepMap.offset(ici.pos - debut) as never);
      if (e) t.maybeStep(e);
    }
    for (const i of communs) {
      const vrai = placeDe(tr.doc, i)!.node, x = placeDe(t.doc, i);
      if (x && !x.node.eq(vrai)) t = retoucher(v, t, i, vrai);
    }
    if (t.docChanged) appliquer(v, t);
  }
}
/** Nouveau contenu venu d'ailleurs : opération sur le projet, fichier modifié au-dehors. */
export function imposer(id: string, contenu: Bloc[]) {
  const n = section(id, contenu);
  for (const v of vivants) {
    const x = placeDe(v.etat.doc, id);
    if (x && !x.node.eq(n)) appliquer(v, retoucher(v, v.etat.tr, id, n));
  }
}
/** Accorde les sections d'un état à une nouvelle liste, en gardant l'historique de celles qui restent. */
export function accorder(v: Vivant, ids: string[], donner: (id: string) => Node) {
  const t = v.etat.tr, liste = () => { const l: string[] = []; t.doc.forEach(s => void l.push(s.attrs.id)); return l; };
  if (liste().join() === ids.join()) return;
  const debut = (i: number) => { let p = 0; for (let k = 0; k < i; k++) p += t.doc.child(k).nodeSize; return p; };
  ids.forEach((id, i) => {
    const l = liste();
    if (l[i] === id) return;
    const j = l.indexOf(id), n = j >= 0 ? t.doc.child(j) : donner(id);
    if (j >= 0) { const p = debut(j); t.delete(p, p + n.nodeSize); }
    t.insert(debut(i), n);
  });
  for (let i = t.doc.childCount - 1; i >= ids.length; i--) {
    const p = debut(i);
    t.delete(p, p + t.doc.child(i).nodeSize);
  }
  t.setMeta('structure', true); appliquer(v, t);
}
/** Oublie les états les plus anciens ; jamais un état affiché, ni le seul à porter un texte non enregistré. */
export function menage(max: number, sale: (id: string) => boolean) {
  const l = [...vivants].filter(v => !v.vue).sort((a, b) => a.usage - b.usage);
  for (const v of l) {
    if (vivants.size <= max) return;
    let non = false;
    v.etat.doc.forEach(s => { if (sale(s.attrs.id)) non = true; });
    if (!non) vivants.delete(v);
  }
}
export function oublier(id?: string) {
  for (const v of [...vivants]) if (!v.vue && (!id || placeDe(v.etat.doc, id))) vivants.delete(v);
}
/** Ce qui sera tapé après une opération ne se mêle pas, dans l'annulation, à ce qui l'a été avant. */
export function fermerHistoires() { for (const v of vivants) appliquer(v, closeHistory(v.etat.tr)); }
export const profondeurs = (x: 'fait' | 'defait') => new Map([
  ...vivants
].map(v => [v, x === 'fait' ? undoDepth(v.etat) : redoDepth(v.etat)]));
