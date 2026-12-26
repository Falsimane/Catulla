// Polices proposées en tête de liste : celles des romans imprimés, Garamond d'abord. Les originales (Adobe Garamond, Minion, Sabon, Palatino)
// sont payantes : elles paraissent si elles sont installées. Catulla livre un équivalent libre de chacune (dossier `polices/`).
// Le noyau fait les mêmes rapprochements quand la police demandée manque (`polices`, `aspect.rs`).
import { t } from './textes.ts';
const RANGS = [
  /^(adobe )?garamond/i, /^eb garamond/i, /garamond/i, /^minion/i, /^crimson/i, /^sabon/i, /^palatino/i, /^book antiqua/i,
  /pagella/i, /baskerv/i
],
  /** Coupes faites pour des titres, des lettrines ou des formules : illisibles ou incomplètes en plein texte. */
  ECARTEES = /\b(initials|sc|math|caption|display|subhead)\b/i,
  PROCHES: Record<string, string> = { 'Crimson Pro': 'Minion', 'TeX Gyre Pagella': 'Palatino' };
const rang = (p: string) => ECARTEES.test(p) ? -1 : RANGS.findIndex(r => r.test(p));
export function enTete(familles: string[]): { tete: string[]; reste: string[] } {
  const tete = familles.filter(p => rang(p) >= 0);
  return { tete: tete.sort((a, b) => rang(a) - rang(b)), reste: familles.filter(p => rang(p) < 0) };
}
export const nomPolice = (p: string): string => PROCHES[p] ? t('po_proche', { p, m: PROCHES[p] }) : p;
