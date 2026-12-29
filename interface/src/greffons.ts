// Greffons de l'éditeur : garde des sections, typographie, correcteur, caractères invisibles.
import {
  NodeSelection, Plugin, PluginKey, TextSelection, type EditorState, type Transaction,
  type Command
} from 'prosemirror-state';
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view';
import { closeHistory } from 'prosemirror-history';
import type { Mark, Node } from 'prosemirror-model';
import { corriger, type Regles } from './typo.ts';
import { abreger, type Abrev } from './phrases.ts';
import { baseDe, idsSections, plat, schema } from './schema.ts';

/** Aucune modification ne peut faire disparaître, dupliquer ou fusionner des sections, donc des documents. */
export const garde = new Plugin({
  filterTransaction(tr, st) {
    if (!tr.docChanged || tr.getMeta('structure')) return true;
    const a = idsSections(st.doc), b = idsSections(tr.doc);
    return a.length === b.length && a.every((x, i) => x === b[i]);
  }
});
/** Ctrl+A : tout le document courant ; une seconde fois, toute la vue continue. */
export const toutSelectionner: Command = (st, dis) => {
  const p = st.selection.$from;
  if (p.depth < 1) return false;
  const s = TextSelection.between(st.doc.resolve(p.start(1)), st.doc.resolve(p.end(1))),
    tout = st.doc.childCount > 1 && st.selection.from <= s.from && st.selection.to >= s.to;
  dis?.(st.tr.setSelection(tout ? TextSelection.between(st.doc.resolve(0), st.doc.resolve(st.doc.content.size)) : s));
  return true;
};
export const plusieurs = (s: EditorState) => s.selection.$from.index(0) !== s.selection.$to.index(0);
const image = (n: Node | null | undefined) => n?.type === schema.nodes.image;
/** Vrai si effacer la sélection d'un trait mêlerait deux documents, ou une légende et le texte qui l'entoure. */
export const aCheval = (s: EditorState) => {
  const { $from, $to } = s.selection;
  return plusieurs(s) || (!$from.sameParent($to) && (image($from.parent) || image($to.parent)));
};
/** Efface une sélection à cheval sur plusieurs documents, ou sur une légende : chacun perd sa part, aucun ne disparaît. */
export function effacerParts(s: EditorState): Transaction {
  const tr = s.tr, { $from, $to } = s.selection, l: [number, number][] = [], legendes = !$from.sameParent($to),
    // Une légende prise tout entière emporte son image ; prise en partie, elle la garde, et la coupe passe à son bord.
    tete = legendes && image($from.parent), queue = legendes && image($to.parent),
    from = tete && !$from.parentOffset ? $from.before() : $from.pos,
    to = queue && $to.pos === $to.end() ? $to.after() : $to.pos,
    bords = [
      ...(tete && from === $from.pos ? [$from.end(), $from.after()] : []),
      ...(queue && to === $to.pos ? [$to.before(), $to.start()] : [])
    ];
  s.doc.forEach((n, p) => {
    const a = Math.max(from, p + 1), b = Math.min(to, p + n.nodeSize - 1), x = [
      a, ...bords.filter(y => y > a && y < b).sort((y, z) => y - z), b
    ];
    for (let i = 1; i < x.length; i++) if (x[i - 1] < x[i]) l.push([x[i - 1], x[i]]);
  });
  for (const [a, b] of l.reverse()) {
    // Le bord d'une image n'est pas un texte à effacer ; un bloc entier s'efface en entier.
    if (b - a === 1 && bords.includes(a) && bords.includes(b)) continue;
    if ((tete || queue) && (tr.doc.resolve(a).depth === 1 || tr.doc.resolve(b).depth === 1)) {
      tr.delete(a, b);
      continue;
    }
    const x = TextSelection.between(tr.doc.resolve(a), tr.doc.resolve(b));
    if (x.$from.index(0) === x.$to.index(0)) tr.setSelection(x as never).deleteSelection();
  }
  return tr.setSelection(TextSelection.near(tr.doc.resolve(tr.mapping.map(from, -1)))).scrollIntoView();
}
/** Retour arrière en tête de document, Suppr en fin : la frontière tient. */
export const frontiere = (sens: -1 | 1): Command => (s, dis) => {
  if (aCheval(s)) { dis?.(effacerParts(s)); return true; }
  const { $from, empty } = s.selection;
  if (!empty || $from.depth < 2) return false;
  const sec = $from.node(1), i = $from.index(1), ici = $from.parent, voisin = sec.maybeChild(i + sens);
  if (sens < 0 ? $from.parentOffset === 0 : $from.parentOffset === ici.content.size) {
    // Au bord d'une image, la touche la choisit ; il en faut une seconde pour l'effacer.
    if (image(ici)) {
      if (sens < 0) dis?.(s.tr.setSelection(NodeSelection.create(s.doc, $from.before(2))));
      return true;
    }
    if (image(voisin)) {
      const p = sens < 0 ? $from.before(2) - voisin!.nodeSize : $from.after(2), tr = s.tr,
        vide = !ici.content.size && i > 0 && i < sec.childCount - 1;
      if (vide) tr.delete($from.before(2), $from.after(2));
      dis?.(tr.setSelection(NodeSelection.create(tr.doc, vide && sens > 0 ? $from.before(2) : p)).scrollIntoView());
      return true;
    }
  }
  if (sens < 0 && $from.index(1) === 0 && $from.parentOffset === 0) {
    if ($from.parent.attrs.style !== 'corps') dis?.(s.tr.setNodeMarkup($from.before(), null, { style: 'corps' }));
    return true;
  }
  return sens > 0 && $from.index(1) === sec.childCount - 1 && $from.parentOffset === $from.parent.content.size;
};

const etranger = (n: Node): boolean => n.marks.some(m => m.type.name === 'code'
  || (m.type.name === 'langue' && m.attrs.code !== 'fr'));
/** Une abréviation se développe quand le mot se termine ; un Ctrl+Z la rend. Rend ce que le texte a gagné. */
function developper(vue: EditorView, fin: number, tape: string, l: Abrev[]): number {
  const $f = vue.state.doc.resolve(fin),
    avant = plat($f.parent, $f.parentOffset), k = abreger(avant.slice(avant.lastIndexOf('\n') + 1), tape, l);
  if (!k) return 0;
  vue.dispatch(closeHistory(vue.state.tr).insertText(k.insere, fin - k.efface, fin).scrollIntoView());
  return k.insere.length - k.efface;
}
const horsFrancais = (st: EditorState, $p: ReturnType<Node['resolve']>) => !$p.parent.inlineContent
  || baseDe($p.parent.attrs.style) === 'code'
  || (st.storedMarks ?? $p.marks()).some(m => m.type.name === 'code'
    || (m.type.name === 'langue' && m.attrs.code !== 'fr'));
export function typographie(regles: () => Regles, abrev: () => Abrev[] = () => []) {
  return new Plugin({
    props: {
      handleKeyDown(vue, e) {
        const s = vue.state.selection;
        if (e.key === 'Enter' && s.empty && !horsFrancais(vue.state, s.$from)) developper(vue, s.from, '\n', abrev());
        return false;
      },
      handleTextInput(vue, de, a, texte) {
        const st = vue.state, $de = st.doc.resolve(de);
        if (texte.length !== 1 || horsFrancais(st, $de)) return false;
        const ligne = plat($de.parent, $de.parentOffset),
          avant = ligne.slice(ligne.lastIndexOf('\n') + 1),
          k = corriger(avant + texte, regles()), ab = abrev(), court = ab.length > 0 && !!abreger(avant, texte, ab);
        if (!k && !court) return false;
        // Deux étapes : un premier Ctrl+Z retire la correction, un second la frappe.
        vue.dispatch(st.tr.insertText(texte, de, a).scrollIntoView());
        const fin = de + 1 + (court ? developper(vue, de, texte, ab) : 0);
        if (!k) return true;
        const debut = fin - k.efface;
        if (debut < $de.start()) return true;
        const tr = closeHistory(vue.state.tr);
        if (k.insere) tr.insertText(k.insere, debut, fin); else tr.delete(debut, fin);
        vue.dispatch(tr.scrollIntoView()); return true;
      }
    }
  });
}

/** « [[Titre]] » devient un lien vers le document de ce nom. `viser` rend son identifiant, ou rien. */
export const crochets = (viser: (titre: string) => string | null) => new Plugin({
  props: {
    handleTextInput(vue, de, a, texte) {
      if (texte !== ']' || de !== a) return false;
      const $de = vue.state.doc.resolve(de);
      if (!$de.parent.inlineContent || baseDe($de.parent.attrs.style) === 'code') return false;
      const x = /\[\[([^[\]\n\ufffc]{1,160})\]$/.exec(plat($de.parent, $de.parentOffset));
      if (!x) return false;
      const id = viser(x[1].trim());
      if (!id) return false;
      const debut = de - x[0].length, tr = closeHistory(vue.state.tr);
      tr.replaceWith(debut, de, schema.text(x[1].trim(), schema.marks.lien.create({
        href: 'catulla:' + id
      }).addToSet($de.marks())));
      vue.dispatch(tr.removeStoredMark(schema.marks.lien).scrollIntoView());
      return true;
    }
  }
});
/** Débuts des blocs de texte touchés par une transaction, dans le nouveau document. */
const noeud = (d: Node, p: number) => p < 0 ? d : d.nodeAt(p), blocs = (d: Node): number[] => {
  if (d.inlineContent) return [-1];
  const l: number[] = [];
  d.descendants((n, p) => { if (n.isTextblock) { l.push(p); return false; } });
  return l;
};
function touches(tr: Transaction): number[] {
  if (tr.doc.inlineContent) return tr.docChanged ? [-1] : []; const v = new Set<number>();
  tr.mapping.maps.forEach((m, i) => m.forEach((_a, _b, c, d) => {
    const r = tr.mapping.slice(i + 1), x = Math.max(0, r.map(c, -1)), y = Math.min(tr.doc.content.size, r.map(d, 1));
    tr.doc.nodesBetween(x, y, (n, p) => { if (n.isTextblock) { v.add(p); return false; } });
  }));
  return [...v];
}
interface EtatOrtho { deco: DecorationSet; sales: number[] | null }
/** Échap et les autres touches de commande n'écrivent rien. Sans cela, ProseMirror remplace par leur code une sélection de plusieurs paragraphes. */
export const muettes = new Plugin({ props: { handleKeyPress: (_, e) => e.charCode < 32 || e.charCode === 127 } });
export const cleOrtho = new PluginKey<EtatOrtho>('ortho');
export const MOT = /[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu;
const connus = new Map<string, boolean>();
let dictionnaire = 0;
/** À chaque projet ouvert : son dictionnaire n'est pas celui du précédent. Une réponse demandée avant ne compte plus. */
export const oublierMots = () => { dictionnaire++; connus.clear(); };
/** Contrôle hors de la frappe, par lots de paragraphes ; les mots déjà vus restent en mémoire. */
export function correcteur(verifier: (m: string[]) => Promise<string[]>, actif: () => boolean, signaler: () => void) {
  let vue: EditorView | null = null, attente = 0;
  const plan = (ms: number) => { clearTimeout(attente); attente = window.setTimeout(passe, ms); };
  async function passe() {
    if (!vue) return; const st = vue.state, s = cleOrtho.getState(st)!;
    if (!actif()) { if (s.deco !== DecorationSet.empty) vue.dispatch(st.tr.setMeta(cleOrtho, 'vider')); return; }
    const l: number[] = []; if (s.sales) l.push(...new Set(s.sales)); else l.push(...blocs(st.doc));
    if (!l.length) { signaler(); return; }
    const lot: [number, Node][] = l.slice(0, 60).map(p => [
      p,
      noeud(st.doc, p)!
    ] as [number, Node]).filter(x => x[1]?.inlineContent),
      neufs = new Set<string>(), vus: [number, number, string][] = [];
    for (const [p, n] of lot) {
      if (baseDe(n.attrs.style) === 'code') continue;
      let tx = '';
      n.forEach(c => { tx += c.isText ? (etranger(c) ? ' '.repeat(c.nodeSize) : c.text) : '\n'.repeat(c.nodeSize); });
      for (const m of tx.replace(/(?:https?:\/\/|www\.)\S+|\S+@\S+/g, x => ' '.repeat(x.length)).matchAll(MOT)) {
        vus.push([p + 1 + m.index, p + 1 + m.index + m[0].length, m[0]]);
        if (!connus.has(m[0])) neufs.add(m[0]);
      }
    }
    if (neufs.size) {
      const ici = dictionnaire, a = [...neufs], f = new Set(await verifier(a));
      if (ici !== dictionnaire) return plan(30);
      for (const m of a) connus.set(m, !f.has(m));
    }
    if (!vue || vue.state.doc !== st.doc) return plan(150);
    const cur = vue.state.selection.head;
    vue.dispatch(vue.state.tr.setMeta(cleOrtho, {
      zones: lot.map(([p, n]) => [Math.max(0, p), p + n.nodeSize]),
      deco: vus.filter(([, b, m]) => !connus.get(m) && b !== cur).map(([a, b]) => Decoration.inline(a, b, {
        class: 'faute'
      })),
      reste: l.slice(60).concat(vus.filter(([, b, m]) => !connus.get(m) && b === cur).map(([a]) => {
        const $a = st.doc.resolve(a);
        return $a.depth ? $a.before() : -1;
      }))
    }));
    if (l.length > 60) plan(0); else signaler();
  }
  return new Plugin<EtatOrtho>({
    key: cleOrtho,
    state: {
      init: () => ({ deco: DecorationSet.empty, sales: null }), apply(tr, v) {
        let { deco, sales } = v;
        const m = tr.getMeta(cleOrtho);
        if (m === 'tout') return { deco, sales: null };
        if (m === 'vider') return { deco: DecorationSet.empty, sales: null };
        if (tr.docChanged) {
          deco = deco.map(tr.mapping, tr.doc);
          if (sales) sales = sales.map(p => p < 0 ? p : tr.mapping.map(p)).concat(touches(tr));
        }
        if (m) {
          for (const [a, b] of m.zones) deco = deco.remove(deco.find(a, b));
          deco = deco.add(tr.doc, m.deco);
          sales = m.reste;
        }
        return { deco, sales };
      }
    },
    props: { decorations: s => cleOrtho.getState(s)!.deco },
    view(v) {
      vue = v;
      plan(30);
      return {
        update(v, avant) {
          vue = v;
          const s = cleOrtho.getState(v.state)!;
          if (v.state.doc !== avant.doc) plan(300); else if (s.sales === null
            || (s.sales.length && !v.state.selection.eq(avant.selection)))
            plan(120);
        }, destroy() { vue = null; clearTimeout(attente); }
      };
    }
  });
}
export const recontroler = (v: EditorView) => { oublierMots(); v.dispatch(v.state.tr.setMeta(cleOrtho, 'tout')); };

const cleInv = new PluginKey<DecorationSet>('invisibles');
const signes: Record<string, string> = { '\u00a0': '°', '\u202f': '⌄', '\t': '→', ' ': '·' };
function decoInv(n: Node, p: number): Decoration[] {
  const v: Decoration[] = image(n) ? [] : [Decoration.node(p, p + n.nodeSize, { class: 'finpar' })];
  n.descendants((x, q) => {
    if (x.type === schema.nodes.note) return false;
    if (x.isText)
      for (const m of x.text!.matchAll(/[ \u00a0\u202f\t]/g))
        v.push(Decoration.inline(p + 1 + q + m.index, p + 2 + q + m.index, {
          class: 'invisible',
          'data-s': signes[m[0]]
        }));
  });
  return v;
}
export function invisibles() {
  const tout = (d: Node) => {
    const v: Decoration[] = [];
    for (const p of blocs(d)) if (p >= 0) v.push(...decoInv(d.nodeAt(p)!, p));
    return DecorationSet.create(d, v);
  };
  return new Plugin<DecorationSet>({
    key: cleInv, state: {
      init: (_, s) => tout(s.doc), apply(tr, d) {
        if (!tr.docChanged) return d;
        d = d.map(tr.mapping, tr.doc);
        for (const p of touches(tr)) {
          if (p < 0) continue;
          const n = tr.doc.nodeAt(p)!;
          d = d.remove(d.find(p, p + n.nodeSize)).add(tr.doc, decoInv(n, p));
        }
        return d;
      }
    }, props: { decorations: s => cleInv.getState(s) }
  });
}
/** Mode focus : le paragraphe où l'on écrit garde sa couleur, les autres s'effacent. */
const clePale = new PluginKey('pale');
export const pale = () => new Plugin({
  key: clePale, props: {
    decorations: s => {
      const l: Decoration[] = [], { from, to } = s.selection;
      s.doc.nodesBetween(from, to, (n, p) => {
        if (n.isTextblock && n.type !== schema.nodes.note) l.push(Decoration.node(p, p + n.nodeSize, { class: 'ici' }));
        return n.type !== schema.nodes.note;
      });
      return DecorationSet.create(s.doc, l);
    }
  }
});
export const styleCourant = (s: EditorState): string | null => {
  let v: string | null | undefined;
  s.doc.nodesBetween(s.selection.from, s.selection.to, n => {
    if (n.type === schema.nodes.paragraphe) v = v === undefined || v === n.attrs.style ? n.attrs.style : null;
  });
  return v ?? null;
};
/** Style de caractère commun à toute la sélection, ou sous le curseur. */
export const carCourant = (s: EditorState): string | null => {
  const { from, to, empty, $from } = s.selection,
    de = (l: readonly Mark[]) => l.find(m => m.type === schema.marks.caractere)?.attrs.id ?? null;
  if (empty) return de(s.storedMarks ?? $from.marks());
  let v: string | null | undefined;
  s.doc.nodesBetween(from, to, n => {
    if (n.isText) {
      const i = de(n.marks);
      v = v === undefined || v === i ? i : null;
    }
  });
  return v ?? null;
};
/** Échange les paragraphes choisis avec leur voisin, sans sortir du document. C'est le voisin qui change de place : la sélection reste. */
export const deplacerParas = (sens: -1 | 1): Command => (s, dis) => {
  const { $from, $to } = s.selection;
  if ($from.depth < 1 || $from.node(1) !== $to.node(1)) return true;
  const sec = $from.node(1), un = s.selection instanceof NodeSelection, a = $from.index(1), z = un ? a : $to.index(1);
  if (sens < 0 ? !a : z >= sec.childCount - 1) return true;
  const ou = (i: number) => {
    let p = $from.start(1);
    for (let k = 0; k < i; k++) p += sec.child(k).nodeSize;
    return p;
  },
    v = sec.child(sens < 0 ? a - 1 : z + 1),
    de = ou(a), fin = ou(z + 1), tr = closeHistory(s.tr).setMeta('deplace', true);
  if (sens < 0) tr.delete(de - v.nodeSize, de).insert(
    fin - v.nodeSize,
    v
  ); else tr.delete(fin, fin + v.nodeSize).insert(de, v);
  dis?.(tr.scrollIntoView());
  return true;
};
/** Range par ordre alphabétique les paragraphes choisis ; sans sélection étendue, rien. */
export const trierParas: Command = (s, dis) => {
  const { $from, $to } = s.selection;
  if ($from.depth < 1 || $from.node(1) !== $to.node(1) || $from.index(1) === $to.index(1)) return false;
  const sec = $from.node(1), a = $from.index(1), z = $to.index(1), l: Node[] = [];
  for (let i = a; i <= z; i++) l.push(sec.child(i));
  const tri = l.map((n, i) => ({ n, i })).sort((x, y) => x.n.textContent.localeCompare(y.n.textContent, 'fr', {
    numeric: true
  }) || x.i - y.i).map(x => x.n);
  if (tri.every((n, i) => n === l[i])) return true;
  let p = $from.start(1);
  for (let k = 0; k < a; k++) p += sec.child(k).nodeSize;
  const fin = p + l.reduce((t, n) => t + n.nodeSize, 0),
    tr = closeHistory(s.tr).replaceWith(p, fin, tri).setMeta('deplace', true);
  tr.setSelection(TextSelection.between(tr.doc.resolve(p + 1), tr.doc.resolve(fin - 1)));
  dis?.(tr.scrollIntoView());
  return true;
};
export const mettreStyle = (style: string): Command => (s, dis) => {
  const tr = s.tr;
  s.doc.nodesBetween(s.selection.from, s.selection.to, (n, p) => {
    if (n.type === schema.nodes.paragraphe && n.attrs.style !== style) tr.setNodeMarkup(p, null, { style });
  });
  if (tr.docChanged) dis?.(tr.scrollIntoView());
  return true;
};
