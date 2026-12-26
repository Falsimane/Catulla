// Critères de recherche sur les fiches. Pur, essayé à part.
import type { ChampLibre, Fiche, Filtre, Valeur } from './api.ts';
export interface Contexte { type(id: string): string; motsCles: Valeur[]; champs: ChampLibre[] }
/** Valeurs d'une fiche pour un critère ; '' quand elle n'en a pas. Un mot-clé vaut aussi pour ceux qui le contiennent. */
export function valeursDe(f: Fiche, c: string, x: Contexte): string[] {
  switch (c) {
    case 'etiquette':
    case 'statut': return [f[c] ?? ''];
    case 'typeSection': return [x.type(f.id)];
    case 'inclus': return [f.inclureCompilation ? 'oui' : 'non'];
    case 'motsCles': {
      const v = new Set<string>();
      for (let i of f.motsCles) while (i && !v.has(i)) { v.add(i); i = x.motsCles.find(m => m.id === i)?.parent ?? ''; }
      return v.size ? [...v] : [''];
    }
  }
  const k = x.champs.find(y => y.id === c), v = f.champs?.[c];
  if (!k) return [''];
  if (k.genre === 'case') return [v === true ? 'oui' : 'non'];
  return [k.genre === 'liste' && !k.options?.some(o => o.id === v) ? '' : String(v ?? '')];
}
/** Tous les critères, et pour chacun une de ses valeurs. */
export const accorde = (f: Fiche, l: Filtre[], x: Contexte) => l.every(k => {
  const v = valeursDe(f, k.c, x);
  return k.v.some(y => v.includes(y));
});
export function basculer(l: Filtre[], c: string, v: string): Filtre[] {
  const k = l.find(x => x.c === c), w = k ? k.v.includes(v) ? k.v.filter(y => y !== v) : [...k.v, v] : [v];
  const s = k ? l.map(x => x === k ? { c, v: w } : x) : [...l, { c, v: w }];
  return s.filter(x => x.v.length);
}
/** Déplace un élément d'une liste ; `rang` est compté avant le retrait. */
export function deplacerDans<T>(l: T[], x: T, rang: number): T[] {
  const i = l.indexOf(x);
  if (i < 0) return l;
  const r = l.filter(y => y !== x);
  r.splice(Math.max(0, Math.min(r.length, rang > i ? rang - 1 : rang)), 0, x);
  return r;
}
