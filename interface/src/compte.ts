// Compteur. Un mot est une suite sans espace contenant une lettre ou un chiffre : « l’arbre » et « dit-il » comptent
// pour un, comme dans Word et LibreOffice ; la ponctuation isolée par une insécable ne compte pas.
export interface Compte { mots: number; signes: number; sansEspaces: number }
export function compter(t: string): Compte {
  let mots = 0;
  for (const m of t.matchAll(/[^\s\u00a0\u202f]+/g)) if (/[\p{L}\p{N}]/u.test(m[0])) mots++;
  const s = t.replace(/\n/g, ''), n = [...s].length;
  return { mots, signes: n, sansEspaces: n - (s.match(/[\s\u00a0\u202f]/g)?.length ?? 0) };
}
export const ajouter = (a: Compte, b: Compte): Compte => ({
  mots: a.mots + b.mots,
  signes: a.signes + b.signes,
  sansEspaces: a.sansEspaces + b.sansEspaces
});
