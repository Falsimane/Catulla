// La fenêtre n'a pas de barre de titre : notre bandeau la déplace et porte ses boutons.
import { invoke } from './api.ts';
import { h } from './dom.ts';
import { pic, type Trace } from './icones.ts';
import { t, type Cle } from './textes.ts';
const geste = (g: string) => void invoke('fenetre', { geste: g });
/** Bouton d'icône. L'appui ne prend pas le clavier : le curseur reste dans le texte. */
export const rond = (nom: string, i: Trace, faire: () => void, taille = 18, classe = '') => h('button', {
  type: 'button',
  class: ('rond ' + classe).trim(),
  title: nom,
  'aria-label': nom,
  onmousedown: (e: Event) => e.preventDefault(),
  onclick: faire
}, pic(i, taille));
export const boutonsFenetre = () => h('span', {
  class: 'fenetre'
}, ...([
  ['fen_reduire', 'reduire'], ['fen_agrandir', 'agrandir'], ['fen_fermer', 'fermer']
] as [Cle, Trace][]).map(([c, i]) => rond(t(c), i, () => geste(i), 16)));
/** Le bandeau, et la bande vide au-dessus d'une boîte ouverte. */
const saisissable = (e: MouseEvent) => {
  const c = e.target as Element;
  return e.button === 0
    && e.clientY < 60
    && (c.tagName === 'DIALOG' || !!c.closest?.('.bandeau'))
    && !c.closest('button,input,select,textarea,label');
};
let prise: { x: number; y: number } | null = null;
addEventListener('pointerdown', e => { prise = saisissable(e) ? { x: e.clientX, y: e.clientY } : null; });
addEventListener('pointermove', e => {
  if (!prise) return;
  if (!(e.buttons & 1)) prise = null; else if (Math.hypot(e.clientX - prise.x, e.clientY - prise.y) > 4) {
    prise = null;
    geste('glisser');
  }
});
addEventListener('pointerup', () => { prise = null; });
addEventListener('dblclick', e => { if (saisissable(e)) geste('agrandir'); });
