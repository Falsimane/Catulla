// Champs propres au projet : texte, liste, case, date.
import type { ChampLibre, Fiche } from './api.ts';
import { menu } from './dom.ts';
import { modifier, S } from './etat.ts';
import { t } from './textes.ts';
export const champsLibres = (): ChampLibre[] => S.P?.manifeste.reglages.champs ?? [];
export const champLibre = (id: string) => champsLibres().find(c => c.id === id);
export const jourDit = (v: string) => {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }) : v;
};
/** Valeur telle qu'on la lit. */
export function direChamp(c: ChampLibre, v: string | boolean | undefined): string {
  if (c.genre === 'case') return t(v === true ? 'cp_oui' : 'cp_non');
  if (v == null || v === '') return '';
  return c.genre === 'liste'
    ? c.options?.find(o => o.id === v)?.nom ?? ''
    : c.genre === 'date' ? jourDit(String(v)) : String(v);
}
export const avecChamp = (f: Fiche, id: string, v: string | boolean): Record<string, string | boolean> => {
  const r = { ...f.champs };
  if (v === '' || v === false) delete r[id]; else r[id] = v;
  return r;
};
export const poserChamp = (ids: string[], id: string, v: string | boolean) => modifier(ids, f => ({
  champs: avecChamp(f, id, v)
}), 'champs');
export function menuOptions(e: Event, c: ChampLibre, ids: string[], cour?: string | boolean) {
  const r = (e.currentTarget as Element).getBoundingClientRect();
  menu(r.left, r.bottom + 2, [
    { nom: t('aucun'), coche: !cour, faire: () => void poserChamp(ids, c.id, '') },
    '-',
    ...(c.options ?? []).map(o => ({ nom: o.nom, coche: o.id === cour, faire: () => void poserChamp(ids, c.id, o.id) }))
  ]);
}
