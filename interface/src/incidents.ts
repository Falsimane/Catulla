// Ce qui arrive sans avoir été prévu : dit à l'utilisateur, noté dans le journal local, jamais envoyé ailleurs.
import { invoke } from './api.ts';
import { avis } from './dom.ts';
import { erreur, t } from './textes.ts';
/** Erreurs de cette séance ; les essais vérifient qu'il n'y en a pas. */
export const imprevus: string[] = [];
let dit = 0;
/** Où l'erreur s'est produite. Le message n'est gardé que s'il parle du programme : les autres peuvent citer le manuscrit. */
function lieuDe(e: Error): string {
  const m = e instanceof TypeError || e instanceof ReferenceError ? ` ${e.message}` : '';
  return `${e.name}${m} | ${(e.stack ?? '').split('\n').slice(0, 4).join(' < ')}`;
}
export function imprevu(e: unknown) {
  // Une erreur du noyau a déjà sa phrase.
  if (typeof (e as { code?: unknown } | null)?.code === 'string' && !(e instanceof Error)) {
    if ((e as { code: string }).code === 'interne') imprevus.push('interne');
    avis(erreur(e), 8000);
    return;
  }
  const l = e instanceof Error ? lieuDe(e) : typeof e;
  imprevus.push(l);
  console.error(l);
  void invoke('signaler', { quoi: l }).catch(() => { });
  // Une erreur en entraîne souvent d'autres : une seule phrase suffit.
  if (Date.now() - dit < 10_000) return;
  dit = Date.now();
  avis(t('imprevu'), 12_000);
}
export function surveiller() {
  addEventListener('error', e => { if (e.error) imprevu(e.error); });
  addEventListener('unhandledrejection', e => { e.preventDefault(); imprevu(e.reason); });
  // Un fichier lâché sur la fenêtre remplacerait la page ; ceux que nous acceptons ont déjà été pris en chemin.
  for (const n of ['dragover', 'drop'] as const)
    addEventListener(n, e => {
      if (e.defaultPrevented || !e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      if (n === 'drop') avis(t('depot_fichier'), 8000); else e.dataTransfer.dropEffect = 'none';
    });
}
