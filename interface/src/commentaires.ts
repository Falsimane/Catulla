// Commentaires : portés par le passage lui-même, donc jamais orphelins. Une bulle les montre et les corrige sans quitter le texte.
import { Fragment, Slice, type Mark, type Node } from 'prosemirror-model';
import { isHistoryTransaction } from 'prosemirror-history';
import { TextSelection, type EditorState, type Transaction } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import { avis, h } from './dom.ts';
import { lecture, uuid } from './etat.ts';
import { MOT, plusieurs } from './greffons.ts';
import { pic } from './icones.ts';
import { plat, schema } from './schema.ts';
import { t } from './textes.ts';
export interface Comm { id: string; texte: string; date: number; de: number; a: number }
const M = schema.marks.commentaire, de = (l: readonly Mark[]) => l.filter(m => m.type === M);
/** Commentaires d'un nœud, dans l'ordre du texte ; `base` : position de son contenu. */
export function commentairesDe(n: Node, base = 0): Comm[] {
  const v = new Map<string, Comm>();
  n.descendants((x, p) => {
    for (const k of de(x.marks)) {
      const c = v.get(k.attrs.id);
      if (c) c.a = Math.max(c.a, base + p + x.nodeSize); else v.set(k.attrs.id, {
        id: k.attrs.id,
        texte: k.attrs.texte,
        date: k.attrs.date,
        de: base + p,
        a: base + p + x.nodeSize
      });
    }
  });
  return [...v.values()];
}
export function commentairesDoc(doc: Node, id: string): Comm[] {
  let v: Comm[] = [];
  doc.forEach((s, p) => { if (s.attrs.id === id) v = commentairesDe(s, p + 1); });
  return v;
}
/** Commentaire sous le curseur ; de plusieurs qui se recouvrent, le plus court. */
export function commentaireIci(s: EditorState): Comm | null {
  const { $from, empty } = s.selection;
  if (!empty || $from.depth < 1) return null;
  const ids = new Set([...de($from.marks()), ...de($from.nodeAfter?.marks ?? [])].map(m => m.attrs.id));
  if (!ids.size) return null;
  return commentairesDe(
    $from.node(1),
    $from.start(1)
  ).filter(c => ids.has(c.id)).sort((a, b) => (a.a - a.de) - (b.a - b.de))[0] ?? null;
}
/** Change le texte d'un commentaire partout où il court ; `null` le retire, le passage reste. */
export function ecrireCommentaire(vue: EditorView, id: string, texte: string | null, doc = '') {
  const tr = vue.state.tr;
  vue.state.doc.descendants((x, p, par) => {
    if (doc && par === vue.state.doc && x.attrs.id !== doc) return false;
    for (const k of de(x.marks)) if (k.attrs.id === id && k.attrs.texte !== texte) {
      tr.removeMark(p, p + x.nodeSize, k);
      if (texte != null) tr.addMark(p, p + x.nodeSize, M.create({ ...k.attrs, texte }));
    }
  });
  if (tr.docChanged) vue.dispatch(tr);
}

/** Commentaires partis avec le texte qu'on vient d'effacer. Couper et glisser emportent les leurs ; annuler les rend. */
export function perdus(tr: Transaction): Comm[] {
  if (isHistoryTransaction(tr) || tr.getMeta('structure') || tr.getMeta('entier') || [
    'cut', 'drop'
  ].includes(tr.getMeta('uiEvent')))
    return [];
  const v = new Map<string, Comm>();
  tr.steps.forEach((s, i) => s.getMap().forEach((a, b) => {
    if (b > a) tr.docs[i].nodesBetween(a, b, n => {
      for (const k of de(n.marks)) if (k.attrs.texte) {
        const p = tr.mapping.slice(i).map(a);
        v.set(k.attrs.id, { id: k.attrs.id, texte: k.attrs.texte, date: k.attrs.date, de: p, a: p });
      }
    });
  }));
  if (!v.size) return [];
  const vieux = new Set<Node>();
  tr.before.forEach(s => void vieux.add(s));
  tr.doc.forEach(s => {
    if (!vieux.has(s)) s.descendants(n => { for (const k of de(n.marks)) v.delete(k.attrs.id); });
  });
  return [...v.values()];
}
/** Pose un commentaire sur le mot le plus proche, dans le même paragraphe. */
export function rattacher(vue: EditorView, l: Comm[], doc: string): boolean {
  const s = vue.state,
    { $from } = s.selection,
    r = $from.depth && $from.node(1).attrs.id === doc ? $from : s.doc.resolve(Math.min(l[0].de, s.doc.content.size));
  if (!r.parent.isTextblock || r.node(1).attrs.id !== doc) return false;
  const o = r.parentOffset,
    loin = (x: RegExpMatchArray) => Math.max(x.index! - o, o - x.index! - x[0].length, 0),
    m = [...plat(r.parent).matchAll(MOT)].sort((a, b) => loin(a) - loin(b))[0];
  if (!m) return false;
  const tr = s.tr, p = r.start() + m.index;
  for (const c of l) tr.addMark(p, p + m[0].length, M.create({ id: c.id, texte: c.texte, date: c.date }));
  vue.dispatch(tr.setSelection(TextSelection.create(tr.doc, p + m[0].length)).scrollIntoView());
  vue.focus();
  return true;
}
/** Une remarque ne disparaît jamais sans le dire : elle peut se reposer sur le mot voisin. */
export function direPerdus(vue: EditorView, l: Comm[]) {
  if (!l.length) return;
  const doc = vue.state.doc.resolve(Math.min(l[0].de, vue.state.doc.content.size)).node(1)?.attrs.id ?? '',
    x = l[0].texte.replace(/\s+/g, ' '),
    dire = () => avis(t('commentaire_perdu', { n: l.length, x: x.length > 60 ? x.slice(0, 58) + '…' : x }), 9000, {
      nom: t('commentaire_rattacher'), faire: () => {
        if (!rattacher(vue, l, doc)) {
          avis(t('commentaire_sans_mot'));
          dire();
        }
      }
    });
  dire();
}

interface Bulle { dom: HTMLElement; zt: HTMLTextAreaElement; vue: EditorView; id: string; doc: string; attente: number }
let bulle: Bulle | null = null; export const commentaireOuvert = () => bulle?.id ?? null;
/** Écrit ce qui est dans la bulle, sans la fermer. */
export function validerCommentaire() {
  if (!bulle || lecture()) return;
  clearTimeout(bulle.attente);
  const x = bulle.zt.value.trim();
  if (x) ecrireCommentaire(bulle.vue, bulle.id, x, bulle.doc);
}
export function fermerCommentaire(rendre = false) {
  const b = bulle;
  if (!b) return;
  clearTimeout(b.attente);
  const x = b.zt.value.trim();
  bulle = null;
  b.dom.remove();
  if (!lecture()) ecrireCommentaire(b.vue, b.id, x || null, b.doc);
  if (rendre) b.vue.focus();
}
export function ouvrirCommentaire(vue: EditorView, c: Comm, ecrire: boolean) {
  fermerCommentaire();
  const off = lecture(), haut = () => {
    zt.style.height = 'auto';
    zt.style.height = Math.min(220, zt.scrollHeight) + 'px';
  };
  const zt = h('textarea', {
    rows: 1,
    readOnly: off,
    value: c.texte,
    placeholder: t('commentaire_ici'),
    'aria-label': t('commentaire'),
    oninput: () => {
      haut();
      if (bulle) { clearTimeout(bulle.attente); bulle.attente = window.setTimeout(validerCommentaire, 700); }
    },
    onkeydown: (e: KeyboardEvent) => {
      if (e.key === 'Escape' || (e.key === 'Enter' && e.ctrlKey)) {
        e.preventDefault();
        e.stopPropagation();
        fermerCommentaire(true);
      }
    }
  });
  const dom = h('div', {
    id: 'comm',
    role: 'dialog',
    'aria-label': t('commentaire')
  }, zt, h('div', {}, h('small', {}, new Date(c.date).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })), !off && h('button', {
    type: 'button', 'data-c': 'retirer', onclick: () => {
      zt.value = '';
      fermerCommentaire(true);
    }
  }, pic('corbeille', 15), t('commentaire_retirer'))));
  bulle = { dom, zt, vue, id: c.id, doc: vue.state.doc.resolve(c.de).node(1).attrs.id, attente: 0 };
  const page = vue.dom.ownerDocument, { innerWidth: L, innerHeight: H } = page.defaultView!;
  page.body.append(dom);
  haut();
  const a = vue.coordsAtPos(c.de), b = vue.coordsAtPos(c.a, -1), r = dom.getBoundingClientRect();
  dom.style.left = Math.max(8, Math.min(a.left - 14, L - r.width - 8)) + 'px';
  dom.style.top = (b.bottom + r.height + 14 > H ? Math.max(8, a.top - r.height - 8) : b.bottom + 8) + 'px';
  if (ecrire) { zt.focus(); zt.setSelectionRange(zt.value.length, zt.value.length); }
}
export const horsCommentaire = (e: Event) => {
  if (bulle && !bulle.dom.contains(e.target as globalThis.Node)) fermerCommentaire();
};
addEventListener('pointerdown', horsCommentaire, true);
/** Le curseur a quitté le passage, ou l'on s'est remis à écrire : la bulle s'efface. */
export function suivreCommentaire(vue: EditorView, frappe: boolean) {
  if (bulle
    && bulle.vue === vue
    && !bulle.dom.contains(vue.dom.ownerDocument.activeElement)
    && (frappe || commentaireIci(vue.state)?.id !== bulle.id))
    fermerCommentaire();
}
/** Un clic sur un passage commenté montre le commentaire ; le clavier reste au texte. */
export function cliquerCommentaire(vue: EditorView) {
  requestAnimationFrame(() => {
    const c = commentaireIci(vue.state);
    if (c && bulle?.id !== c.id) ouvrirCommentaire(vue, c, false);
  });
}
/** Un passage collé porte ses propres commentaires : corriger la copie ne change pas l'original. */
export function renommerCommentaires(s: Slice): Slice {
  const neufs = new Map<string, string>();
  let oui = false;
  const va = (f: Fragment): Fragment => {
    const l: Node[] = [];
    f.forEach(n => {
      const c = n.isText ? n : n.copy(va(n.content));
      const k = de(c.marks);
      if (k.length) {
        oui = true;
        l.push(c.mark(c.marks.map(x => x.type !== M ? x : M.create({
          ...x.attrs,
          id: neufs.get(x.attrs.id) ?? (neufs.set(x.attrs.id, uuid()), neufs.get(x.attrs.id)!)
        }))));
      } else l.push(c);
    });
    return Fragment.from(l);
  };
  const f = va(s.content);
  return oui ? new Slice(f, s.openStart, s.openEnd) : s;
}
/** Commente la sélection, ou le mot sous le curseur ; sur un passage déjà commenté, rouvre le commentaire. */
export function commenter(vue: EditorView) {
  const s = vue.state, { $from, empty } = s.selection;
  let { from, to } = s.selection;
  const deja = commentaireIci(s);
  if (deja) { ouvrirCommentaire(vue, deja, true); return; }
  if (plusieurs(s)) { avis(t('commentaire_un_doc')); return; }
  if (empty) {
    const m = [
      ...plat($from.parent).matchAll(MOT)
    ].find(x => x.index <= $from.parentOffset && x.index + x[0].length >= $from.parentOffset);
    if (!m) { avis(t('commentaire_choisir')); return; }
    from = $from.start() + m.index;
    to = from + m[0].length;
  }
  const id = uuid(), tr = s.tr.addMark(from, to, M.create({ id, texte: '', date: Date.now() }));
  if (!tr.docChanged) return;
  vue.dispatch(tr.setSelection(TextSelection.create(tr.doc, to)));
  ouvrirCommentaire(vue, { id, texte: '', date: Date.now(), de: from, a: to }, true);
}
/** Commentaire suivant dans tout ce que le volet montre ; revient au premier. */
export function commentaireSuivant(vue: EditorView, sens: 1 | -1 = 1): boolean {
  const l = commentairesDe(vue.state.doc),
    p = vue.state.selection.from,
    x = sens > 0 ? l.find(c => c.de > p) ?? l[0] : [...l].reverse().find(c => c.a < p) ?? l.at(-1);
  if (!x) return false;
  vue.dispatch(vue.state.tr.setSelection(TextSelection.create(
    vue.state.doc,
    x.de + 1 > x.a ? x.a : x.de + 1
  )).scrollIntoView());
  vue.focus();
  ouvrirCommentaire(vue, x, false);
  return true;
}
