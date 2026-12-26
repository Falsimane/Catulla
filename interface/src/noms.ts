// Noms propres : lesquels proposer pendant la frappe, et comment en tirer de nouveaux. Pur, essayé à part.
import { plier } from './filtre.ts';
import { ORIGINES, SYLLABES, type Origine } from './prenoms.ts';
const LETTRE = /\p{L}/u, HAUT = /^\p{Lu}/u, cle = (s: string) => plier(s).replace(/’/g, '\'');
/** Un titre de fiche est un nom s'il en a l'allure : une majuscule, peu de mots, pas de ponctuation. */
const estNom = (s: string) => HAUT.test(s)
  && s.length > 2
  && s.length <= 40
  && !/[.,;:!?()«»"0-9]/.test(s)
  && s.split(' ').length <= 4;
const ARTICLE = /^(?:Le|La|Les|Un|Une|Des) |^L[’']/;
/** Noms à proposer : ceux des fiches, leurs autres noms, chaque prénom ou nom seul, puis la liste du projet. */
export function nomsConnus(fiches: { titre: string; autres: string }[], propres: string[]): string[] {
  const v = new Map<string, string>(), mettre = (s: string) => {
    s = s.trim().replace(/\s+/g, ' ');
    if (estNom(s) && !v.has(cle(s))) v.set(cle(s), s);
  };
  for (const s of propres) mettre(s);
  for (const f of fiches) {
    mettre(f.titre);
    f.autres.split(/[,;\n]/).forEach(mettre);
    if (estNom(f.titre.trim()) && !ARTICLE.test(f.titre))
      f.titre.trim().split(' ').filter(m => m.length > 2).forEach(mettre);
  }
  return [...v.values()].sort((a, b) => a.length - b.length || a.localeCompare(b, 'fr'));
}
export interface Proposition { efface: number; noms: string[] }
/** Ce que la frappe annonce : « Jea », « d'Émi », « Jean Val ». Il faut une majuscule et deux lettres. */
export function proposer(avant: string, apres: string, noms: string[], max = 5): Proposition | null {
  if (!noms.length || LETTRE.test(apres[0] ?? '') || !LETTRE.test(avant.at(-1) ?? '')) return null;
  const debuts: number[] = [];
  for (let i = avant.length - 1, mots = 0; i >= 0 && avant.length - i <= 40; i--) {
    const c = avant[i], p = avant[i - 1] ?? ' ';
    if (!/[\p{L}\p{M} ’'-]/u.test(c) || (c === ' ' && ++mots > 3)) break;
    if (HAUT.test(c) && !/[\p{L}\p{M}]/u.test(p)) debuts.unshift(i);
  }
  for (const i of debuts) {
    const s = avant.slice(i);
    if (s.length < 2) continue;
    const k = cle(s), l = noms.filter(n => n.length > s.length && cle(n).startsWith(k));
    if (l.length) return { efface: s.length, noms: l.slice(0, max) };
  }
  return null;
}

// ——— Tirer des noms ———
export interface Tirage {
  origine: Origine;
  genre: 'f' | 'm' | '';
  /** Première lettre voulue ; vide : toutes. */
  initiale: string;
  famille: boolean;
  /** Initiales déjà portées par d'autres personnages, à éviter. */
  prises: string[]
}
const liste = (s: string) => s.trim().split(/\s+/).map(m => m.replace(/_/g, ' ')),
  initiale = (s: string) => cle(s)[0]?.toUpperCase() ?? '';
function invente(r: () => number, finale: string[]): string {
  const un = (l: string[]) => l[Math.floor(r() * l.length)],
    m = un(SYLLABES.debut) + (r() < .55 ? un(SYLLABES.milieu) : '') + un(finale);
  return m[0].toUpperCase() + m.slice(1).replace(/(.)\1\1+/g, '$1$1');
}
/** Des noms tous différents. Rend moins de `n` noms, ou aucun, si les choix ne le permettent pas. */
export function tirer(o: Tirage, n: number, r: () => number = Math.random): string[] {
  const d = ORIGINES[o.origine],
    genres = o.genre ? [o.genre] : ['f', 'm'] as const,
    voulue = initiale(o.initiale),
    prises = new Set(o.prises.map(initiale)),
    bon = (s: string) => voulue ? initiale(s) === voulue : !prises.has(initiale(s)), sortis = new Set<string>();
  const familles = d ? liste(d.noms) : [],
    famille = () => !o.famille ? '' : ' ' + (d
      ? familles[Math.floor(r() * familles.length)]
      : invente(r, SYLLABES.famille));
  if (!d) {
    for (let k = 0; sortis.size < n && k < n * 200; k++) {
      const s = invente(r, SYLLABES[genres[Math.floor(r() * genres.length)]]);
      if (bon(s)) sortis.add(s + famille());
    }
    return [...sortis];
  }
  const l = [...new Set(genres.flatMap(g => liste(d[g])))].filter(bon);
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[l[i], l[j]] = [l[j], l[i]]; }
  for (const p of l.slice(0, n)) sortis.add(p + famille());
  return [...sortis];
}
