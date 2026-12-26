// Où va chaque bloc du plan, et par où passe chaque flèche. Pur : des nombres en entrée, des nombres et des tracés en sortie.
// Les blocs tiennent dans une grille ; les flèches n'empruntent que les couloirs entre eux, chacune sur sa file. Ainsi deux flèches ne se
// confondent jamais, aucune ne passe derrière un bloc, et celles qui se croisent le font sur un petit pont.
export const LARGE = 140, TITRE = 56, RANGEE = 20;
const MARGE = 26, COULOIR = 46, FILE = 14, PORTE = 16, ALLEE = 34, POINTE = 5, ROND = 10, PONT = 6;
export interface Case { id: string; h: number }
export interface Demande { cases: Case[][]; liens: { de: string; vers: string; large?: number }[]; par: number }
export interface Pose { x: number; y: number; h: number; rang: number; g: number; colonne: number }
export type Point = [number, number];
export interface Trait { de: string; vers: string; points: Point[]; d: string; mx: number; my: number }
export interface Dessin {
  poses: Map<string, Pose>;
  traits: Trait[];
  /** Début et largeur de chaque colonne ; la place d'un bloc à venir, pour une colonne vide. */
  colonnes: { x: number; l: number; trait: number }[];
  l: number;
  h: number
}
type Sorte = 'droit' | 'pile' | 'descend' | 'allee' | 'arc' | 'contourne';
interface Chemin {
  k: number;
  a: Pose;
  b: Pose;
  sorte: Sorte;
  /** Couloirs horizontaux et allée verticale empruntés ; -1 : aucun. */
  h1: number;
  h2: number;
  v: number;
  /** Portes : abscisse ou ordonnée, comptée depuis le milieu du côté. */
  p1: number;
  p2: number;
  f1: number;
  f2: number;
  fv: number
}
const signe = (n: number) => n > 0 ? 1 : n < 0 ? -1 : 0;
/** Files d'un couloir : deux traits qui se recouvrent n'ont jamais la même. */
function files<T>(l: T[], bouts: (x: T) => Point): Map<T, number> {
  const fins: number[] = [], m = new Map<T, number>();
  for (const x of [...l].sort((x, y) => Math.min(...bouts(x)) - Math.min(...bouts(y)))) {
    const [a, b] = bouts(x), de = Math.min(a, b), a2 = Math.max(a, b);
    let f = fins.findIndex(v => v < de - 1);
    if (f < 0) f = fins.length;
    fins[f] = a2;
    m.set(x, f);
  }
  return m;
}
const pousser = <K, V>(m: Map<K, V[]>, k: K, v: V) => { m.set(k, [...(m.get(k) ?? []), v]); };

export function tracer({ cases, liens, par }: Demande): Dessin {
  // ——— La grille : rangs communs à toutes les colonnes, pour que les couloirs traversent le plan d'un bout à l'autre ———
  const poses = new Map<string, Pose>(), occupees = new Set<string>(), hauts: number[] = [], debuts: number[] = [];
  let g0 = 0;
  const larges = cases.map(l => Math.max(1, Math.min(par, l.length)));
  cases.forEach((l, colonne) => {
    debuts.push(g0);
    l.forEach((c, i) => {
      const rang = Math.floor(i / larges[colonne]), g = g0 + i % larges[colonne];
      poses.set(c.id, { x: 0, y: 0, h: c.h, rang, g, colonne });
      occupees.add(rang + ' ' + g);
      hauts[rang] = Math.max(hauts[rang] ?? TITRE, c.h);
    });
    g0 += larges[colonne];
  });
  if (!hauts.length) hauts.push(TITRE);
  const G = g0, R = hauts.length, libre = (rang: number, de: number, a: number) => {
    for (let g = de; g < a; g++) if (occupees.has(rang + ' ' + g)) return false;
    return true;
  };

  // ——— Par où passe chacune ———
  const chemins: Chemin[] = [], larg = new Map<number, number>();
  liens.forEach((l, k) => {
    const a = poses.get(l.de), b = poses.get(l.vers);
    if (!a || !b || a === b) return;
    const c: Chemin = { k, a, b, sorte: 'descend', h1: -1, h2: -1, v: -1, p1: 0, p2: 0, f1: 0, f2: 0, fv: 0 };
    if (b.g > a.g && libre(a.rang, a.g + 1, b.g)) {
      if (a.rang === b.rang) {
        c.sorte = 'droit';
        if (l.large) larg.set(b.g, Math.max(larg.get(b.g) ?? 0, l.large + 24));
      } else {
        c.sorte = 'allee';
        c.v = b.g;
      }
    } else if (a.g === b.g && Math.abs(a.rang - b.rang) === 1) {
      c.sorte = 'pile';
      c.h1 = Math.max(a.rang, b.rang);
    } else if (a.rang === b.rang) {
      c.sorte = 'arc';
      c.h1 = b.g > a.g ? a.rang : a.rang + 1;
    } else {
      c.h1 = b.rang > a.rang ? a.rang + 1 : a.rang;
      if (Math.abs(a.rang - b.rang) > 1) { c.sorte = 'contourne'; c.v = b.g; }
    }
    chemins.push(c);
  });

  // ——— Les portes : une par flèche sur chaque côté d'un bloc, rangées selon l'endroit d'où elle vient ———
  type Porte = { vers: number; poser: (n: number) => void };
  const puits = new Map<string, Porte[]>(), droites = new Map<string, Porte[]>(), gauches = new Map<string, Porte[]>();
  for (const c of chemins) {
    const { a, b } = c, puit = (h: number, g: number, vers: number, poser: (n: number) => void) =>
      pousser(puits, h + ' ' + g, { vers, poser }), cle = (p: Pose) => p.rang + ' ' + p.g;
    if (c.sorte === 'pile') puit(c.h1, a.g, a.g, n => { c.p1 = c.p2 = n; });
    else if (c.sorte === 'allee') pousser(droites, cle(a), { vers: b.rang, poser: n => { c.p1 = n; } });
    else if (c.sorte !== 'droit') {
      // Même bloc de départ, sorties par le même côté : celle qui va à gauche part à gauche.
      puit(c.h1, a.g, b.g + (b.g === a.g ? .5 : 0), n => { c.p1 = n; });
      if (c.sorte !== 'contourne') puit(c.h1, b.g, a.g, n => { c.p2 = n; });
    }
    if (c.v >= 0) pousser(gauches, cle(b), { vers: a.rang, poser: n => { c.p2 = n; } });
  }
  for (const l of puits.values()) {
    const pas = Math.min(PORTE, (LARGE - 28) / l.length);
    l.sort((x, y) => x.vers - y.vers).forEach((p, i) => p.poser((i - (l.length - 1) / 2) * pas));
  }
  // Le milieu d'un côté est à la flèche toute droite ; les autres se posent de part et d'autre. Sans elle, la première le prend, sauf à
  // l'entrée d'un bloc dont un voisin de gauche sort par la même allée : les deux traits se suivraient sur la même ligne.
  const prisD = new Set<string>(), prisG = new Set<string>();
  for (const { sorte, a, b, v } of chemins) {
    if (sorte === 'droit') { prisD.add(a.rang + ' ' + a.g); prisG.add(b.rang + ' ' + b.g); }
    if (sorte === 'allee') prisG.add(a.rang + ' ' + v);
  }
  for (const [m, pas, pris] of [[droites, 13, prisD], [gauches, 9, prisG]] as const) for (const [ou, l] of m)
    l.sort((x, y) => x.vers - y.vers).forEach((p, i) => {
      const k = i + (pris.has(ou) ? 1 : 0), n = (k + 1) >> 1;
      p.poser(n ? (k % 2 ? 1 : -1) * n * Math.min(pas, 24 / n) : 0);
    });

  // ——— Les files, qui donnent leur largeur aux couloirs ———
  const horiz = new Map<number, Chemin[]>(), vert = new Map<number, Chemin[]>(),
    xs = (c: Chemin): Point => [c.a.g * 1e3 + c.p1, c.v >= 0 ? c.b.g * 1e3 - 500 : c.b.g * 1e3 + c.p2];
  for (const c of chemins) {
    if (c.sorte === 'arc' || c.sorte === 'descend' || c.sorte === 'contourne') pousser(horiz, c.h1, c);
    if (c.v >= 0) pousser(vert, c.v, c);
  }
  const nh: number[] = new Array(R + 1).fill(0), nv: number[] = new Array(G).fill(0);
  for (const [h, l] of horiz) {
    const f = files(l, xs);
    for (const c of l) c.f1 = f.get(c)!;
    nh[h] = Math.max(...f.values()) + 1;
  }
  for (const [g, l] of vert) {
    // Hauteurs comptées en rangs : un couloir est entre deux rangs.
    const f = files(l, c => [c.sorte === 'contourne' ? c.h1 * 2 - 1 : c.a.rang * 2, c.b.rang * 2]);
    for (const c of l) c.fv = f.get(c)!;
    nv[g] = Math.max(...f.values()) + 1;
  }
  // Où passe chaque file d'une allée, comptée depuis le bloc de droite. Un mot se lit sur la partie couchée de sa flèche : s'il n'y tient
  // pas, la file s'écarte, ou l'allée s'élargit.
  const ecarts: number[][] = nv.map(n => Array.from({ length: n }, (_, f) => 18 + FILE * f)),
    passage: number[] = new Array(G).fill(0);
  for (const [g, l] of vert) {
    const e = ecarts[g];
    for (const c of l) {
      const dit = liens[c.k].large, k = c.fv;
      if (!dit || c.sorte !== 'contourne' || c.a.g !== g) continue;
      const manque = dit + 8 - LARGE / 2 - c.p1 - e[k];
      if (manque > 0) for (let f = k; f < e.length; f++) e[f] += manque;
    }
    passage[g] = e.at(-1)! + FILE + 6;
    for (const c of l) if (liens[c.k].large && c.a.g === g - 1) passage[g] = Math.max(
      passage[g], e[c.fv] + liens[c.k].large! + 8 - (c.sorte === 'contourne' ? LARGE / 2 - c.p1 : 0)
    );
  }

  // ——— Des rangs aux points ———
  const xg: number[] = [], yr: number[] = [], yh: number[] = [];
  let x = MARGE;
  for (let g = 0; g < G; g++) {
    if (g) x += Math.max(
      debuts.includes(g) ? ALLEE + COULOIR - 12 : COULOIR,
      passage[g] && passage[g] + (debuts.includes(g) ? ALLEE : 0),
      larg.get(g) ?? 0
    );
    else x += Math.max(0, passage[g] - MARGE);
    xg.push(x);
    x += LARGE;
  }
  const l = x + MARGE;
  let y = 10;
  for (let r = 0; r <= R; r++) {
    yh.push(y);
    y += r === 0 ? (nh[0] ? 16 + FILE * nh[0] + 8 : 0) : r === R
      ? (nh[r] ? 14 + FILE * nh[r] : 0)
      : Math.max(42, 14 + FILE * nh[r] + 14);
    if (r < R) { yr.push(y); y += hauts[r]; }
  }
  const h = y + MARGE;
  for (const p of poses.values()) { p.x = xg[p.g]; p.y = yr[p.rang]; }
  const milieu = (p: Pose) => p.x + LARGE / 2, ligneDe = (p: Pose) => p.y + TITRE / 2,
    file = (h: number, f: number) => yh[h] + 14 + FILE * f, allee = (g: number, f: number) => xg[g] - ecarts[g][f];

  const brut = chemins.map((c): { de: string; vers: string; points: Point[] } => {
    const { a, b } = c, l = liens[c.k], x1 = milieu(a) + c.p1, x2 = milieu(b) + c.p2, y1 = ligneDe(a), y2 = ligneDe(b);
    const bas = (p: Pose) => p.y + p.h, sort = c.h1 > a.rang ? bas(a) : a.y;
    const points: Point[] = c.sorte === 'droit' ? [[a.x + LARGE, y1], [b.x - POINTE, y2]]
      : c.sorte === 'allee' ? [
        [
          a.x + LARGE,
          y1 + c.p1
        ], [allee(c.v, c.fv), y1 + c.p1], [allee(c.v, c.fv), y2 + c.p2], [b.x - POINTE, y2 + c.p2]
      ] : c.sorte === 'pile' ? [[x1, sort], [x1, b.rang > a.rang ? b.y - POINTE : bas(b) + POINTE]]
        : c.sorte === 'contourne' ? [
          [x1, sort], [x1, file(c.h1, c.f1)], [allee(c.v, c.fv), file(c.h1, c.f1)], [allee(c.v, c.fv), y2 + c.p2],
          [b.x - POINTE, y2 + c.p2]
        ] : [
          [x1, sort], [x1, file(c.h1, c.f1)], [x2, file(c.h1, c.f1)],
          // Entre par le côté que longe le couloir.
          [x2, c.h1 > b.rang ? bas(b) + POINTE : b.y - POINTE]
        ];
    return { de: l.de, vers: l.vers, points };
  });
  const montants = brut.map(t => t.points.slice(1).flatMap(([x, y], i): [number, number, number][] => {
    const [x0, y0] = t.points[i];
    return x === x0 ? [[x, Math.min(y0, y), Math.max(y0, y)]] : [];
  }));
  const traits = brut.map((t, k): Trait => {
    // Le mot se pose au milieu du plus long morceau couché, s'il y tient ; à défaut, au milieu de la flèche.
    let i = 0, long = -1;
    const place = Math.max(40, liens[chemins[k].k].large ?? 0);
    t.points.slice(1).forEach(([x, y], j) => {
      const [x0, y0] = t.points[j], couche = Math.abs(x - x0),
        n = y !== y0 ? Math.abs(y - y0) : couche + (couche >= place ? 1e5 : 0);
      if (n > long) { long = n; i = j; }
    });
    const [p, q] = [t.points[i], t.points[i + 1]];
    return {
      ...t,
      d: dessiner(t.points, montants.flatMap((m, j) => j === k ? [] : m)),
      mx: (p[0] + q[0]) / 2,
      my: (p[1] + q[1]) / 2
    };
  });
  return {
    poses, traits, l, h,
    // La séparation passe à gauche des flèches de l'allée, jamais sur l'une d'elles.
    colonnes: debuts.map((g, k) => ({
      x: xg[g],
      l: xg[g + larges[k] - 1] + LARGE - xg[g],
      trait: g ? Math.min((xg[g - 1] + LARGE + xg[g]) / 2, passage[g] ? xg[g] - passage[g] - 4 : Infinity) : 0
    }))
  };
}
/** Une ligne à angles droits adoucis ; un morceau couché enjambe chaque trait debout qu'il croise. */
function dessiner(l: Point[], debout: [number, number, number][]): string {
  const n = (v: number) => String(Math.round(v * 10) / 10);
  let d = `M${n(l[0][0])} ${n(l[0][1])}`, retrait = 0;
  for (let i = 1; i < l.length; i++) {
    const [x0, y0] = l[i - 1], [x, y] = l[i], sx = signe(x - x0), sy = signe(y - y0), suite = l[i + 1],
      long = Math.abs(x - x0) + Math.abs(y - y0),
      r = suite ? Math.min(ROND, long / 2, (Math.abs(suite[0] - x) + Math.abs(suite[1] - y)) / 2) : 0;
    if (sx) {
      const de = Math.min(x0, x) + PONT + (sx > 0 ? retrait : r), a = Math.max(x0, x) - PONT - (sx > 0 ? r : retrait);
      let dernier = -Infinity;
      for (const [px] of debout.filter(([px, a1, b1]) => px > de
        && px < a
        && a1 < y - 1
        && b1 > y + 1).sort((u, v) => sx * (u[0] - v[0]))) {
        if (Math.abs(px - dernier) < 2 * PONT + 1) continue;
        dernier = px;
        d += `H${n(px - sx * PONT)}A${PONT} ${PONT} 0 0 ${sx > 0 ? 1 : 0} ${n(px + sx * PONT)} ${n(y)}`;
      }
    }
    d += `L${n(x - r * sx)} ${n(y - r * sy)}`;
    if (suite) d += `Q${n(x)} ${n(y)} ${n(x + r * signe(suite[0] - x))} ${n(y + r * signe(suite[1] - y))}`;
    retrait = r;
  }
  return d;
}
/** Combien de blocs par rangée pour que le livre tienne au plus grand dans la fenêtre. On ne change d'avis que si le gain se voit. */
export function parRangee(cases: Case[][], l: number, h: number, actuel = 0, net = 0): number {
  let large = 0, haute = false;
  const note = (par: number) => {
    const d = tracer({ cases, liens: [], par });
    if (l / d.l >= net) large = Math.max(large, par);
    haute ||= Math.min(l / d.l, h / d.h) >= net;
    // À lisibilité égale, des rangées longues : le livre se lit de gauche à droite.
    return Math.min(1, l / d.l, h / d.h) * (1 + par * .015);
  };
  let mieux = 1, haut = 0;
  for (let p = 1; p <= Math.min(12, Math.max(1, ...cases.map(c => c.length))); p++) {
    const n = note(p);
    if (n > haut) { haut = n; mieux = p; }
  }
  // Trop de scènes pour tout montrer : elles remplissent la largeur, et l'on descend.
  if (!haute) return large || 1;
  return actuel && actuel <= 12 && note(actuel) > haut * .9 ? actuel : mieux;
}
