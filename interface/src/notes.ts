// Notes de bas de page : un appel numéroté dans le texte, une bulle pour écrire la note.
import type { Node } from 'prosemirror-model';
import { EditorState, TextSelection, type Command, type Plugin } from 'prosemirror-state';
import { EditorView, type NodeView } from 'prosemirror-view';
import { StepMap } from 'prosemirror-transform';
import { keymap } from 'prosemirror-keymap';
import { redo, undo } from 'prosemirror-history';
import { toggleMark } from 'prosemirror-commands';
import { h, type Rendable } from './dom.ts';
import { schema, texteDe } from './schema.ts';
import { t } from './textes.ts';
interface Bulle { dom: HTMLElement; dedans: EditorView; vue: VueNote }
let bulle: Bulle | null = null; const D = 'duDehors';
export class VueNote implements NodeView {
  dom = h('span', { class: 'appel', contentEditable: 'false' });
  constructor(
    public node: Node,
    readonly dehors: EditorView,
    readonly pos: () => number | undefined,
    readonly greffons: () => Plugin[]
  ) {
    this.dom.title = texteDe(node);
    this.dom.addEventListener('click', () => this.ouvrir());
  }
  update(n: Node) {
    if (n.type !== schema.nodes.note) return false; this.node = n; this.dom.title = texteDe(n);
    if (bulle?.vue === this) {
      const e = bulle.dedans.state, a = n.content.findDiffStart(e.doc.content);
      if (a != null) {
        let { a: fa, b: fb } = n.content.findDiffEnd(e.doc.content as never)!;
        const c = a - Math.min(fa, fb);
        if (c > 0) { fa += c; fb += c; }
        bulle.dedans.dispatch(e.tr.replace(a, fb, n.slice(a, fa)).setMeta(D, true));
      }
    }
    return true;
  }
  ouvrir() {
    fermerBulle(false); const { dehors } = this, fin = () => { fermerBulle(true); return true; };
    const dom = h('div', { id: 'bulle', role: 'dialog', 'aria-label': t('note_bas') }),
      marques = Object.fromEntries((['gras', 'italique', 'souligne'] as const).map((m, i) => [
        `Mod-${'biu'[i]}`,
        toggleMark(schema.marks[m])
      ]));
    const dedans: EditorView = new EditorView(dom, {
      state: EditorState.create({
        doc: this.node, plugins: [...this.greffons(), keymap({
          ...marques,
          'Mod-z': () => undo(dehors.state, dehors.dispatch),
          'Mod-y': () => redo(dehors.state, dehors.dispatch),
          'Mod-Shift-z': () => redo(dehors.state, dehors.dispatch),
          Escape: fin,
          Enter: fin,
          'Shift-Enter': (s, d) => {
            d?.(s.tr.replaceSelectionWith(schema.nodes.saut_ligne.create()));
            return true;
          }
        })]
      }),
      editable: () => dehors.editable,
      attributes: { spellcheck: 'false', role: 'textbox', 'aria-label': t('note_bas') },
      dispatchTransaction: tr => {
        const { state, transactions } = dedans.state.applyTransaction(tr);
        dedans.updateState(state);
        if (tr.getMeta(D)) return;
        const x = dehors.state.tr, o = StepMap.offset((this.pos() ?? 0) + 1);
        for (const y of transactions) for (const s of y.steps) { const m = s.map(o as never); if (m) x.step(m); }
        if (x.docChanged) dehors.dispatch(x);
      }
    });
    (dedans.dom as Rendable).rendre = () => dedans.focus();
    bulle = { dom, dedans, vue: this };
    const page = dehors.dom.ownerDocument, { innerWidth: L, innerHeight: H } = page.defaultView!;
    page.body.append(dom);
    const r = this.dom.getBoundingClientRect(), b = dom.getBoundingClientRect();
    dom.style.left = Math.max(8, Math.min(r.left - 20, L - b.width - 8)) + 'px';
    dom.style.top = (r.bottom + b.height + 12 > H ? Math.max(8, r.top - b.height - 6) : r.bottom + 6) + 'px';
    dedans.dispatch(dedans.state.tr.setSelection(TextSelection.atEnd(dedans.state.doc)).setMeta(D, true));
    dedans.focus();
  }
  selectNode() { this.dom.classList.add('choisi'); }
  deselectNode() { this.dom.classList.remove('choisi'); }
  stopEvent() { return false; }
  ignoreMutation() { return true; }
  destroy() { if (bulle?.vue === this) fermerBulle(false); }
}
export function fermerBulle(rendre: boolean) {
  const b = bulle;
  if (!b) return;
  bulle = null;
  b.dedans.destroy();
  b.dom.remove();
  if (rendre) {
    const p = b.vue.pos(), v = b.vue.dehors;
    if (p != null)
      v.dispatch(v.state.tr.setSelection(TextSelection.near(v.state.doc.resolve(p + b.vue.node.nodeSize))));
    v.focus();
  }
}
export const bulleOuverte = () => bulle?.dedans ?? null;
/** Un appui hors de la bulle la referme, dans quelque fenêtre que ce soit. */
export const horsBulle = (e: Event) => {
  if (bulle && !bulle.dom.contains(e.target as globalThis.Node) && !(e.target as Element).closest?.('.menu,.appel'))
    fermerBulle(false);
};
addEventListener('pointerdown', horsBulle, true);
export const insererNote: Command = (s, dis, vue) => {
  const { $to } = s.selection;
  if (!$to.parent.inlineContent || $to.parent.type === schema.nodes.note) return false;
  const p = $to.pos;
  dis?.(s.tr.insert(p, schema.nodes.note.create()).scrollIntoView());
  if (vue) ouvrirNote(vue, p);
  return true;
};
export function ouvrirNote(vue: EditorView, pos: number) {
  const d = vue.nodeDOM(pos) as HTMLElement | null;
  d?.scrollIntoView({ block: 'center' });
  d?.click();
}
/** Notes d'un document : position dans l'éditeur et texte. */
export function notesDe(doc: Node, id: string): { pos: number; texte: string }[] {
  const v: { pos: number; texte: string }[] = [];
  doc.forEach((s, p) => {
    if (s.attrs.id === id) s.descendants((n, q) => {
      if (n.type === schema.nodes.note) {
        v.push({ pos: p + 1 + q, texte: texteDe(n) });
        return false;
      }
    });
  });
  return v;
}
