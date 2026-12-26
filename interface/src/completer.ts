// Noms proposés pendant la frappe : Tab écrit celui qui est choisi. Entrée ne choisit jamais, pour ne rien changer à la fin d'un paragraphe.
import { Plugin } from 'prosemirror-state';
import { closeHistory } from 'prosemirror-history';
import type { EditorView } from 'prosemirror-view';
import { h } from './dom.ts';
import { proposer, type Proposition } from './noms.ts';
import { baseDe, plat } from './schema.ts';
import { t } from './textes.ts';
export function completer(noms: () => string[], droite: () => boolean) {
  let p: Proposition | null = null, rang = 0, frappe = false, tour = 0;
  const bulle = h('div', { id: 'noms', class: 'volante', role: 'listbox', 'aria-label': t('nm_proposes') });
  const fermer = () => { p = null; tour++; bulle.remove(); };
  const ecrire = (v: EditorView, nom: string) => {
    if (!p) return;
    const { head } = v.state.selection, de = head - p.efface, x = droite() ? nom.replace(/'/g, '’') : nom;
    fermer();
    // Une étape à part : Ctrl+Z rend ce qui avait été tapé.
    v.dispatch(closeHistory(v.state.tr).insertText(x, de, head).scrollIntoView());
    v.focus();
  };
  const peindre = (v: EditorView) => {
    if (!p) return;
    bulle.replaceChildren(...p.noms.map((n, i) => h('button', {
      type: 'button',
      class: 'ligne',
      role: 'option',
      tabIndex: -1,
      'aria-selected': i === rang,
      onmousedown: (e: Event) => { e.preventDefault(); ecrire(v, n); }
    }, h('span', {}, n), i === rang && h('kbd', {}, 'Tab'))));
  };
  const placer = (v: EditorView) => {
    if (!p || v.isDestroyed) return;
    const c = v.coordsAtPos(v.state.selection.head - p.efface);
    if (!bulle.isConnected) document.body.append(bulle);
    const r = bulle.getBoundingClientRect(), dessous = c.bottom + 6 + r.height < innerHeight - 4;
    bulle.style.left = Math.max(6, Math.min(c.left - 12, innerWidth - r.width - 6)) + 'px';
    bulle.style.top = (dessous ? c.bottom + 6 : c.top - r.height - 6) + 'px';
  };
  const chercher = (v: EditorView) => {
    const { empty, $head } = v.state.selection;
    if (!empty || !$head.parent.inlineContent || baseDe($head.parent.attrs.style) === 'code') { fermer(); return; }
    const l = plat($head.parent), avant = l.slice(0, $head.parentOffset);
    p = proposer(avant.slice(-48), l.slice($head.parentOffset, $head.parentOffset + 1), noms());
    if (!p) { fermer(); return; }
    rang = 0;
    // La place se calcule après l'image : mesurer pendant la frappe la ralentirait.
    const k = ++tour;
    requestAnimationFrame(() => setTimeout(() => { if (k === tour && p) { peindre(v); placer(v); } }));
  };
  return new Plugin({
    props: {
      handleTextInput: () => { frappe = true; return false; },
      handleKeyDown(v, e) {
        if (!p || !bulle.isConnected || e.ctrlKey || e.altKey || e.metaKey) return false;
        if (e.key === 'Tab' && !e.shiftKey) ecrire(v, p.noms[rang]); else if (e.key === 'Escape') fermer();
        else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && p.noms.length > 1) {
          rang = (rang + (e.key === 'ArrowDown' ? 1 : -1) + p.noms.length) % p.noms.length;
          peindre(v);
        } else return false;
        e.preventDefault();
        e.stopPropagation();
        return true;
      },
      handleDOMEvents: { blur: () => { fermer(); return false; }, scroll: () => { fermer(); return false; } }
    },
    view: () => ({
      update(v, avant) {
        const change = v.state.doc !== avant.doc;
        if (change && (frappe || p) && v.hasFocus()) chercher(v);
        else if (p && (change || !v.state.selection.eq(avant.selection))) fermer();
        frappe = false;
      },
      destroy: fermer
    })
  });
}
export const nomsOuverts = () => !!document.querySelector('#noms');
