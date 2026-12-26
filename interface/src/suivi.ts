// Ce qui s'écrit chaque jour : cumul, périodes, série, export. Calculs purs, essayés à part.
export interface Jour { ecrits: number; retires: number; autresEcrits: number; autresRetires: number; total: number }
export type Jours = Record<string, Jour>;
export type Portee = 'manuscrit' | 'tout';
export const jourVide = (total = 0): Jour => ({ ecrits: 0, retires: 0, autresEcrits: 0, autresRetires: 0, total });
/** Écarts d'un jour, gardés par document : savoir s'il est dans le manuscrit attend l'enregistrement, pas la frappe. */
export type Attente = Map<string, Map<string, [number, number]>>;
export function cumuler(a: Attente, jour: string, doc: string, d: number) {
  let j = a.get(jour);
  if (!j) a.set(jour, j = new Map());
  let x = j.get(doc);
  if (!x) j.set(doc, x = [0, 0]);
  if (d > 0) x[0] += d; else x[1] -= d;
}
export function reunirAttente(a: Attente, manuscrit: (doc: string) => boolean, total: number): Jours {
  const r: Jours = {};
  for (const [j, docs] of a) {
    const x = r[j] = jourVide(total);
    for (const [d, [plus, moins]] of docs) if (manuscrit(d)) {
      x.ecrits += plus;
      x.retires += moins;
    } else { x.autresEcrits += plus; x.autresRetires += moins; }
  }
  return r;
}
/** Remet dans l'attente ce qui n'a pas pu s'enregistrer, sans perdre ce qui s'est tapé depuis. */
export function remettre(a: Attente, b: Attente) {
  for (const [j, docs] of b) for (const [d, [p, m]] of docs) {
    if (p) cumuler(a, j, d, p);
    if (m) cumuler(a, j, d, -m);
  }
}
export const ecritsDe = (x: Jour, p: Portee) => x.ecrits + (p === 'tout' ? x.autresEcrits : 0),
  retiresDe = (x: Jour, p: Portee) => x.retires + (p === 'tout' ? x.autresRetires : 0);
/** Gain du jour : couper d'un texte pour coller dans un autre ne fait rien gagner. */
export const gain = (x: Jour, p: Portee) => ecritsDe(x, p) - retiresDe(x, p);
export function decaler(jour: string, n: number): string {
  const d = new Date(jour + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export interface Barre {
  cle: string;
  ecrits: number;
  retires: number;
  gain: number;
  total: number | null;
  vide: boolean
}
const barre = (cle: string, l: Jour[], p: Portee): Barre => ({
  cle,
  ecrits: l.reduce((a, x) => a + ecritsDe(x, p), 0),
  retires: l.reduce((a, x) => a + retiresDe(x, p), 0),
  gain: l.reduce((a, x) => a + gain(x, p), 0),
  total: l.length ? l[l.length - 1].total : null,
  vide: !l.length
});
/** Les `n` derniers jours, jours sans écriture compris. */
export const parJours = (h: Jours, fin: string, n: number, p: Portee): Barre[] => Array.from({ length: n }, (_, i) => {
  const j = decaler(fin, i - n + 1);
  return barre(j, h[j] ? [h[j]] : [], p);
});
/** Les `n` derniers mois, celui de `fin` compris. */
export const parMois = (h: Jours, fin: string, n: number, p: Portee): Barre[] => Array.from({ length: n }, (_, i) => {
  const d = new Date(fin.slice(0, 7) + '-15T12:00:00Z');
  d.setUTCMonth(d.getUTCMonth() + i - n + 1);
  const m = d.toISOString().slice(0, 7);
  return barre(m, Object.keys(h).filter(j => j.startsWith(m)).sort().map(j => h[j]), p);
});
/** Jours d'écriture d'affilée. Aujourd'hui ne rompt pas la série tant que la journée n'est pas finie. */
export function serie(h: Jours, jour: string, p: Portee): number {
  const oui = (j: string) => !!h[j] && ecritsDe(h[j], p) > 0;
  let j = oui(jour) ? jour : decaler(jour, -1), n = 0;
  while (oui(j)) { n++; j = decaler(j, -1); }
  return n;
}
/** Moyenne des jours où l'on a écrit, et meilleur de ces jours. */
export function resumer(l: Barre[]): { moyenne: number | null; mieux: Barre | null } {
  const v = l.filter(x => x.ecrits > 0);
  return {
    moyenne: v.length ? Math.round(v.reduce((a, x) => a + x.gain, 0) / v.length) : null,
    mieux: v.reduce<Barre | null>((a, x) => x.gain > 0 && (!a || x.gain > a.gain) ? x : a, null)
  };
}
/** Graduations rondes qui couvrent toutes les valeurs, zéro compris. */
export function graduer(valeurs: number[], voulu = 4): number[] {
  const haut = Math.max(0, ...valeurs),
    bas = Math.min(0, ...valeurs),
    brut = Math.max(1, (haut - bas) / voulu),
    dix = 10 ** Math.floor(Math.log10(brut)),
    pas = Math.max(1, [1, 2, 5, 10].map(k => k * dix).find(k => k >= brut)!), r: number[] = [];
  for (let v = Math.floor(bas / pas) * pas; ; v += pas) { r.push(v + 0); if (v >= haut) break; }
  return r.length > 1 ? r : [0, pas];
}
/** Un jour par ligne ; le point-virgule est ce qu'attend un tableur en français. */
export function csv(h: Jours, titres: string[]): string {
  return '\ufeff' + [titres, ...Object.keys(h).sort().map(j => {
    const x = h[j];
    return [
      j,
      x.ecrits,
      x.retires,
      x.ecrits - x.retires,
      x.autresEcrits,
      x.autresRetires,
      x.autresEcrits - x.autresRetires,
      x.total
    ];
  })].map(l => l.map(x => /[";\n]/.test(String(x))
    ? `"${String(x).replace(/"/g, '""')}"`
    : String(x)).join(';')).join('\r\n') + '\r\n';
}
