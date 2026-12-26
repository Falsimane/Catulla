// Petits calculs sur du texte : début d'un document, abréviations de frappe. Pur, essayé à part.
/** Le début d'un texte, coupé à la fin d'une phrase si possible, sinon entre deux mots. */
export function debutDe(texte: string, max = 320): string {
  const s = texte.replace(/\ufffc/g, '').replace(
    /\s+/g,
    x => x.includes('\u00a0') ? '\u00a0' : x.includes('\u202f') ? '\u202f' : ' '
  ).trim();
  if (s.length <= max) return s;
  const c = s.slice(0, max + 1);
  let fin = 0;
  for (const m of c.matchAll(/[.!?…]+(?:[\u00a0\u202f ]?»)?(?=\s)/g)) fin = m.index + m[0].length;
  if (fin >= max * .3) return c.slice(0, fin);
  const mot = c.lastIndexOf(' '); return c.slice(0, mot > 0 ? mot : max).replace(/[\s,;:—–-]+$/, '') + '…';
}
export type Abrev = [string, string]; const LETTRE = /[\p{L}\p{N}_'’-]/u;
/** Abréviation qui précède le caractère tapé, et ce qui la remplace. Une majuscule au début est gardée. */
export function abreger(avant: string, tape: string, l: Abrev[]): { efface: number; insere: string } | null {
  if (!l.length || LETTRE.test(tape)) return null; let k: Abrev | null = null, haut = false;
  for (const x of l) {
    const [a, b] = x;
    if (!a
      || !b
      || (k && k[0].length >= a.length)
      || (avant.length > a.length && LETTRE.test(avant.at(-a.length - 1)!) && LETTRE.test(a[0])))
      continue;
    const f = avant.slice(-a.length);
    if (f === a) {
      k = x;
      haut = false;
    } else if (a[0].toLocaleUpperCase('fr') !== a[0] && f === a[0].toLocaleUpperCase('fr') + a.slice(1)) {
      k = x;
      haut = true;
    }
  }
  return k && { efface: k[0].length, insere: haut ? k[1][0].toLocaleUpperCase('fr') + k[1].slice(1) : k[1] };
}
/** Ordre de lecture de fiches posées librement : rangée par rangée, de gauche à droite. Une rangée tient dans une demi-hauteur de fiche. */
export function parRangees(l: { id: string; x: number; y: number }[], hauteur: number): string[] {
  const s = [...l].sort((a, b) => a.y - b.y || a.x - b.x), r: { y: number; l: typeof l }[] = [];
  for (const p of s) {
    const d = r.at(-1);
    if (d && p.y - d.y < hauteur / 2) d.l.push(p); else r.push({ y: p.y, l: [p] });
  }
  return r.flatMap(x => x.l.sort((a, b) => a.x - b.x || a.y - b.y).map(p => p.id));
}
/** Rang de chaque fiche sur des colonnes : l'ordre du récit descend toujours, deux fiches d'une même colonne ne se couvrent pas. Une fiche occupe `h` pas. */
export function etager(cols: number[], h = 3): number[] {
  const fin = new Map<number, number>();
  let avant = -1;
  return cols.map(c => { const r = Math.max(avant + 1, fin.get(c) ?? 0); avant = r; fin.set(c, r + h); return r; });
}
