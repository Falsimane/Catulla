// Glisser-déposer au pointeur, commun au classeur, au liège et au plan : identique sous X11 et Wayland.
import * as A from './arbre.ts';
import type { Champs } from './api.ts';
import { dansCorbeille, estTrait, fixes, lecture, operer, racines, S } from './etat.ts';
export interface Vise {
  place: A.Place;
  el: HTMLElement;
  classe: 'avant' | 'apres' | 'dans';
  /** Champs donnés en même temps : changer de colonne change l'étiquette. */
  champs?: Champs;
  /** Remplace le déplacement, pour une vue qui ne range pas. */
  faire?: () => void
}
export interface Depot { el: HTMLElement; viser(x: number, y: number, sous: Element): Vise | null }
const depots: Depot[] = []; export const recevoir = (d: Depot) => { depots.push(d); };
let tire: { x: number; y: number; actif: boolean; clic: () => void } | null = null,
  cible: Vise | null = null, defileur = 0;
const effacer = () => { cible?.el.classList.remove('avant', 'apres', 'dans'); cible = null; };
/** À appeler au pointerdown, sélection déjà faite. `clic` : appui relâché sans déplacement. */
export function saisir(e: PointerEvent, clic: () => void) { tire = { x: e.clientX, y: e.clientY, actif: false, clic }; }
addEventListener('pointermove', e => {
  if (!tire || (!tire.actif && Math.hypot(e.clientX - tire.x, e.clientY - tire.y) < 6) || lecture()) return;
  tire.actif = true;
  document.body.classList.add('tire');
  effacer();
  clearInterval(defileur);
  const sous = document.elementFromPoint(e.clientX, e.clientY), d = sous && depots.find(x => x.el.contains(sous));
  if (!d) return;
  const r = d.el.getBoundingClientRect(), pas = e.clientY < r.top + 24 ? -10 : e.clientY > r.bottom - 24 ? 10 : 0;
  if (pas) defileur = window.setInterval(() => { d.el.scrollTop += pas; }, 30);
  const v = d.viser(e.clientX, e.clientY, sous);
  if (v && (v.faire || A.deplacer(S.arbre, S.choix, v.place, fixes()))) { cible = v; v.el.classList.add(v.classe); }
});
const lacher = (annule: boolean) => {
  clearInterval(defileur);
  document.body.classList.remove('tire');
  const x = tire, c = cible;
  tire = null;
  effacer();
  if (!x || annule) return;
  if (!x.actif) x.clic(); else if (c?.faire) c.faire(); else if (c) void deposer([...S.choix], c.place, c.champs);
};
addEventListener('pointerup', () => lacher(false));
addEventListener('pointercancel', () => lacher(true));
addEventListener('keydown', e => {
  if (e.key === 'Escape' && tire?.actif) {
    e.stopPropagation();
    lacher(true);
  }
}, true);
export async function deposer(ids: string[], c: A.Place, champs?: Champs) {
  if (c.parent && c.parent !== racines().corbeille) S.ouverts.add(c.parent);
  return operer(() => {
    const arbre = dansCorbeille(c.parent)
      ? A.jeter(S.arbre, ids, racines().corbeille, fixes()) ?? A.deplacer(S.arbre, ids, c, fixes())
      : A.deplacer(S.arbre, ids, c, fixes());
    return arbre && { nom: 'deplacer', arbre, ...(champs ? { modifs: ids.map(id => ({ id, champs })) } : {}) };
  });
}
/** Tiers haut : avant ; tiers bas : après ; milieu : dedans. */
export function viserLigne(id: string, l: HTMLElement, y: number, ouvert: boolean, dedansSeul = false): Vise {
  const b = l.getBoundingClientRect(), r = (y - b.top) / b.height, p = A.place(S.arbre, id)!;
  if (estTrait(id))
    return { place: { parent: p.parent, rang: p.rang + (r > .5 ? 1 : 0) }, el: l, classe: r > .5 ? 'apres' : 'avant' };
  if (dedansSeul || (r > .28 && r < .72))
    return { place: { parent: id, rang: A.fils(S.arbre, id).length }, el: l, classe: 'dans' };
  if (r <= .28) return { place: p, el: l, classe: 'avant' };
  return ouvert && A.fils(S.arbre, id).length ? {
    place: { parent: id, rang: 0 },
    el: l,
    classe: 'apres'
  } : { place: { parent: p.parent, rang: p.rang + 1 }, el: l, classe: 'apres' };
}
