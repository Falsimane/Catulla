// Découpage d'un texte importé en documents. Pur : sert à l'aperçu comme à l'import.
import type { Bloc } from './schema.ts';
export interface Piece { titre: string; contenu: Bloc[]; enfants: Piece[] }
const brut = (b: Bloc): string => {
  const x = b as { text?: string; type: string; content?: Bloc[] };
  return x.type === 'note' ? '' : x.type === 'saut_ligne' ? ' ' : x.text ?? (x.content ?? []).map(brut).join('');
};
export const texteBlocs = (l: Bloc[]) => l.map(brut).join('\n');
const vide = (l: Bloc[]) => l.every(b => b.type !== 'separateur' && !brut(b).trim());
/** `niveau` : découper aux titres jusqu'à ce niveau (0 : non). `scenes` : couper aussi à chaque séparateur. */
export function decouper(blocs: Bloc[], niveaux: number[], niveau: number, scenes: boolean): Piece[] {
  const racine: Piece = { titre: '', contenu: [], enfants: [] },
    pile: { p: Piece; n: number }[] = [{ p: racine, n: 0 }];
  blocs.forEach((b, i) => {
    const n = niveaux[i] ?? 0;
    if (n && n <= niveau) {
      while (pile.at(-1)!.n >= n) pile.pop();
      const p: Piece = { titre: brut(b).trim(), contenu: [], enfants: [] };
      pile.at(-1)!.p.enfants.push(p);
      pile.push({ p, n });
    } else pile.at(-1)!.p.contenu.push(b);
  });
  const couper = (p: Piece): Piece => {
    p.enfants = p.enfants.map(couper); if (!scenes || !p.contenu.some(b => b.type === 'separateur')) return p;
    const l: Bloc[][] = [[]];
    for (const b of p.contenu) if (b.type === 'separateur') l.push([]); else l.at(-1)!.push(b);
    const s = l.filter(x => !vide(x));
    if (s.length < 2) return { ...p, contenu: s[0] ?? [] };
    return { ...p, contenu: [], enfants: [...s.map(contenu => ({ titre: '', contenu, enfants: [] })), ...p.enfants] };
  };
  const r = couper(racine);
  return [...(vide(r.contenu) ? [] : [{ titre: '', contenu: r.contenu, enfants: [] }]), ...r.enfants];
}
export const nombre = (l: Piece[]): number => l.reduce((n, p) => n + 1 + nombre(p.enfants), 0);
