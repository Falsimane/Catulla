// Retrouver un nom avec quelques lettres, sans accents. Pur, essayé à part.
export const plier = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/œ/g, 'oe').replace(
  /æ/g,
  'ae'
).replace(
  /[’\u00a0\u202f]/g,
  x => x === '’' ? "'" : ' '
);
/** Garde ce qui contient tous les mots ; d'abord les noms qui commencent ainsi, puis ceux dont un mot commence ainsi. */
export function classer<T>(noms: (readonly [T, string])[], mots: string[]): T[] {
  if (!mots.length) return noms.map(x => x[0]);
  const debut = new RegExp(`(^|[^\\p{L}])${mots[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u'),
    note = (s: string) => s.startsWith(mots[0]) ? 0 : debut.test(s) ? 1 : 2;
  return noms.filter(([, s]) => mots.every(x => s.includes(x))).map(([i, s]) => [
    i,
    note(s)
  ] as const).sort((a, b) => a[1] - b[1]).map(x => x[0]);
}
