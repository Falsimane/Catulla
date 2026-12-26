// Objectifs : projet et échéance, séance, document. Calculs purs, testés à part.
import type { But, Fiche } from './api.ts';
/** Jour de travail en cours ; il change à l'heure choisie, pas forcément à minuit. */
export function jourDe(d: Date, heure = 0): string {
  const x = new Date(d.getTime());
  if (x.getHours() < heure) x.setDate(x.getDate() - 1);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
/** Jours qui restent, celui-ci et celui de l'échéance compris. */
export function joursRestants(jour: string, echeance?: string): number | null {
  if (!echeance) return null;
  const n = Math.round((Date.parse(echeance + 'T12:00:00Z') - Date.parse(jour + 'T12:00:00Z')) / 864e5) + 1;
  return Number.isFinite(n) ? n : null;
}
/** Mots à écrire aujourd'hui : stable dans la journée, recalculé chaque jour. `fait` : déjà écrit aujourd'hui. */
export function quota(b: But, total: number, fait: number, jour: string): number | null {
  const j = joursRestants(jour, b.echeance);
  if (!b.mots || j == null || j < 1) return null;
  return Math.max(0, Math.ceil((b.mots - (total - fait)) / j));
}
/** Ajoute à la séance ce qui vient d'être tapé ; selon le réglage, les suppressions comptent ou non. */
export const ajouterSession = (mots: number, d: number, suppressions: boolean): number => d > 0 || suppressions
  ? mots + d
  : mots;
export const FEUILLET = 1500, MOTS_MINUTE = 250;
export const feuillets = (signes: number) => Math.ceil(signes / FEUILLET * 10) / 10,
  minutes = (mots: number) => Math.ceil(mots / MOTS_MINUTE);
export const total = (l: Pick<Fiche, 'mots' | 'signes'>[]) => l.reduce((a, f) => ({
  mots: a.mots + f.mots,
  signes: a.signes + f.signes
}), {
  mots: 0,
  signes: 0
});
