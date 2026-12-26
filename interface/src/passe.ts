// Passe de révision portée par une transaction : ce qui vient d'être écrit prend sa couleur. Pur, essayé à part.
import type { Transaction } from 'prosemirror-state'; import { schema } from './schema.ts';
const M = schema.marks.revision;
/** Étendues nouvelles d'une transaction, dans le document qu'elle produit. */
export function neuves(tr: Transaction): [number, number][] {
  const l: [number, number][] = [];
  tr.mapping.maps.forEach((m, i) => {
    const suite = tr.mapping.slice(i + 1);
    m.forEach((_a, _b, c, d) => { const de = suite.map(c, 1), a = suite.map(d, -1); if (a > de) l.push([de, a]); });
  });
  return l;
}
/** Annuler, déplacer, ranger, restaurer ou importer n'est pas écrire. Hors d'une passe, ce qui est tapé au milieu d'un passage coloré reste à l'encre. */
export function teindre(tr: Transaction, passe: string | null): void {
  if (!tr.docChanged || ['distant', 'history$', 'entier', 'deplace', 'structure'].some(m => tr.getMeta(m))) return;
  const ui = tr.getMeta('uiEvent') as string | undefined;
  if (ui === 'drop' || (ui === 'paste' && !passe)) return;
  const m = passe ? M.create({ passe }) : null;
  for (const [de, a] of neuves(tr)) { if (m) tr.addMark(de, a, m); else tr.removeMark(de, a, M); }
}
