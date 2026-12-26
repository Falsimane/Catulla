// Ce qui se tape pendant une opération de structure attend, puis se rejoue là où se trouve le curseur : rien ne se perd, et rien ne s'écrit
// dans un texte que l'opération est en train de changer.
import { Plugin } from 'prosemirror-state';
import type { Slice } from 'prosemirror-model';
import type { EditorView } from 'prosemirror-view';

type Frappe = { vue: EditorView; texte?: string; touche?: KeyboardEvent; colle?: Slice };
let operations = 0, commandes = 0, suite = false, minuterie = 0;
let file: Frappe[] = [], compose = '';
const vues = new Set<EditorView>();
/** Le temps d'une opération, et de ce que sa commande fait ensuite : ouvrir le document créé, y placer le curseur. */
export const retenu = () => operations > 0 || suite;
const plusTard = (ms: number) => { clearTimeout(minuterie); minuterie = window.setTimeout(liberer, ms); };
export function debut() { operations++; }
/** Une commande qui s'attarde (une question posée, par exemple) ne retient pas la frappe plus d'un instant. */
export function fin() { if (!--operations) { suite = true; plusTard(commandes ? 400 : 0); } }
export async function commande(f: () => unknown): Promise<void> {
  commandes++;
  try { await f(); } finally { if (!--commandes && suite && !operations) plusTard(0); }
}
function liberer() {
  if (operations) return;
  suite = false;
  const l = file;
  file = [];
  for (const x of l) rejouer(x);
}
function rejouer(x: Frappe) {
  const a = document.activeElement;
  // Le curseur est passé dans un champ, le titre du document créé par exemple : la suite s'y écrit.
  if (a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement) {
    if (x.texte) document.execCommand('insertText', false, x.texte);
    else if (x.touche) {
      const { key, ctrlKey } = x.touche;
      if (a.dispatchEvent(new KeyboardEvent('keydown', {
        key,
        ctrlKey,
        bubbles: true,
        cancelable: true
      })) && key !== 'Enter')
        document.execCommand(key === 'Delete' ? 'forwardDelete' : 'delete');
    }
    return;
  }
  const v = [...vues].find(y => y.hasFocus()) ?? (vues.has(x.vue) ? x.vue : [...vues][0]);
  if (!v) return;
  const { from, to } = v.state.selection, deja = v.state;
  if (x.texte != null) {
    const tr = () => v.state.tr.insertText(x.texte!, from, to).scrollIntoView();
    if (!v.someProp('handleTextInput', f => f(v, from, to, x.texte!, tr))) v.dispatch(tr());
  } else if (x.colle) {
    if (!v.someProp('handlePaste', f => f(v, new ClipboardEvent('paste'), x.colle!, false)))
      v.dispatch(v.state.tr.replaceSelection(x.colle).scrollIntoView().setMeta('paste', true).setMeta(
        'uiEvent',
        'paste'
      ));
  } else if (x.touche && !v.someProp('handleKeyDown', f => f(v, x.touche!)) && v.state === deja) effacer(v, x.touche);
}
/** Effacer une lettre ou un mot : d'ordinaire le moteur s'en charge, mais la touche est passée. */
function effacer(v: EditorView, e: KeyboardEvent) {
  const s = v.state, { $from, from, to, empty } = s.selection;
  if (!empty) { v.dispatch(s.tr.deleteSelection()); return; }
  const n = $from.parent.content.size, o = $from.parentOffset, arriere = e.key === 'Backspace',
    x = $from.parent.textBetween(arriere ? 0 : o, arriere ? o : n, '', '\ufffc'),
    long = e.ctrlKey
      ? (arriere ? /\S*\s*$/ : /^\s*\S*/).exec(x)![0].length
      : ([...new Intl.Segmenter('fr').segment(x)].at(arriere ? -1 : 0)?.segment.length ?? 0);
  if (long) v.dispatch(arriere ? s.tr.delete(from - long, from) : s.tr.delete(to, to + long));
}
const garder = (x: Frappe) => { file.push(x); return true; };
/** Premier greffon de chaque éditeur : il voit passer la frappe avant tous les autres. */
export const patience = () => new Plugin({
  view: v => { vues.add(v); return { destroy: () => void vues.delete(v) }; },
  props: {
    handleKeyDown: (vue, touche) => retenu()
      && !touche.altKey
      && !touche.isComposing
      && ['Enter', 'Backspace', 'Delete'].includes(touche.key)
      && garder({ vue, touche }),
    handleKeyPress: (vue, e) => retenu()
      && !e.ctrlKey
      && !e.metaKey
      && e.charCode > 31
      && garder({ vue, texte: String.fromCodePoint(e.charCode) }),
    handleTextInput: (vue, _de, _a, texte) => retenu() && (vue.composing || texte === compose || garder({
      vue,
      texte
    })),
    handleDOMEvents: {
      // Un accent en deux touches n'arrive entier qu'à la fin ; le moteur le redit ensuite comme une frappe.
      compositionend: (vue, e) => {
        if (retenu() && e.data) {
          garder({ vue, texte: compose = e.data });
          setTimeout(() => { compose = ''; }, 60);
        }
        return false;
      }
    },
    handlePaste: (vue, _e, colle) => retenu() && garder({ vue, colle })
  }
});
