// Range les versions gardées par occasion. Pur, essayé à part.
import type { Version } from './api.ts';
/** `genre` : prises ensemble sous un même nom, faites par Catulla, ou prises à la main une à une. */
export interface Occasion {
  cle: string;
  genre: 'ensemble' | 'auto' | 'main';
  titre: string;
  date: number;
  l: Version[]
}
/** Deux versions de même nom prises à plus de cinq minutes d'intervalle viennent de deux gestes. */
const GESTE = 5 * 60_000;
/** `autos` : noms donnés par Catulla. `l` : de la plus récente à la plus ancienne. */
export function occasions(l: Version[], autos: ReadonlySet<string>): Occasion[] {
  const tri = [...l].sort((a, b) => b.date - a.date),
    r: Occasion[] = [], main: Version[] = [], parNom = new Map<string, Occasion>();
  for (const v of tri) {
    if (autos.has(v.titre)) {
      const o = parNom.get(v.titre);
      if (o) o.l.push(v); else {
        const n: Occasion = { cle: 'auto:' + v.titre, genre: 'auto', titre: v.titre, date: v.date, l: [v] };
        parNom.set(v.titre, n);
        r.push(n);
      }
      continue;
    }
    const o = v.titre ? parNom.get(v.titre) : undefined;
    if (o && o.l.at(-1)!.date - v.date <= GESTE && !o.l.some(x => x.doc === v.doc)) o.l.push(v);
    else {
      const n: Occasion = { cle: `${v.titre}:${v.id}`, genre: 'ensemble', titre: v.titre, date: v.date, l: [v] };
      if (v.titre) parNom.set(v.titre, n);
      r.push(n);
    }
  }
  // Un geste sur un seul document n'est pas une occasion à part : il rejoint les versions prises à la main.
  const reste = r.filter(o => {
    if (o.genre === 'ensemble' && o.l.length === 1) { main.push(o.l[0]); return false; }
    return true;
  });
  if (main.length) {
    main.sort((a, b) => b.date - a.date);
    reste.push({ cle: 'main', genre: 'main', titre: '', date: main[0].date, l: main });
  }
  return reste.sort((a, b) => b.date - a.date);
}
