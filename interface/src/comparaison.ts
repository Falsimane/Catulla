// Comparer deux états d'un texte : paragraphe par paragraphe, puis mot par mot. Pur, essayé à part.
export type Signe = '=' | '+' | '-'; export interface Morceau { g: Signe; t: string }
/** `forme` : mêmes mots, mais style, italique ou autre mise en forme changés. */
export interface Para { g: Signe | '~' | 'forme'; morceaux: Morceau[] }
export interface Bilan { paras: Para[]; ajoutes: number; retires: number; touches: number }
/** Plus courte suite de retraits et d'ajouts (Myers). Au-delà de `borne` différences, tout est remplacé : le résultat reste juste, moins fin. */
export function suite<T>(a: T[], b: T[], egal: (x: T, y: T) => boolean, borne = 1500): {
  g: Signe;
  a: number;
  b: number
}[] {
  let d0 = 0;
  while (d0 < a.length && d0 < b.length && egal(a[d0], b[d0])) d0++;
  let fa = a.length, fb = b.length;
  while (fa > d0 && fb > d0 && egal(a[fa - 1], b[fb - 1])) { fa--; fb--; }
  const n = fa - d0, m = fb - d0, r: { g: Signe; a: number; b: number }[] = [];
  for (let i = 0; i < d0; i++) r.push({ g: '=', a: i, b: i });
  const max = Math.min(n + m, borne), v = new Int32Array(2 * max + 3), o = max + 1, traces: Int32Array[] = [];
  let trouve = n + m === 0 ? 0 : -1;
  for (let d = 0; d <= max && trouve < 0; d++) {
    traces.push(v.slice(o - d - 1, o + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[o + k - 1] < v[o + k + 1]) ? v[o + k + 1] : v[o + k - 1] + 1, y = x - k;
      while (x < n && y < m && egal(a[d0 + x], b[d0 + y])) { x++; y++; }
      v[o + k] = x;
      if (x >= n && y >= m) { trouve = d; break; }
    }
  }
  const milieu: typeof r = [];
  if (trouve < 0) {
    for (let i = 0; i < n; i++) milieu.push({ g: '-', a: d0 + i, b: -1 });
    for (let i = 0; i < m; i++) milieu.push({ g: '+', a: -1, b: d0 + i });
  }
  else {
    let x = n, y = m;
    for (let d = trouve; d > 0; d--) {
      const w = traces[d],
        c = d + 1,
        k = x - y,
        bas = k === -d || (k !== d && w[c + k - 1] < w[c + k + 1]),
        pk = bas ? k + 1 : k - 1, px = w[c + pk], py = px - pk;
      while (x > px && y > py && x > 0 && y > 0 && !(x === (bas ? px : px + 1) && y === (bas ? py + 1 : py))) {
        x--;
        y--;
        milieu.push({ g: '=', a: d0 + x, b: d0 + y });
      }
      if (bas) {
        y--;
        milieu.push({ g: '+', a: -1, b: d0 + y });
      } else { x--; milieu.push({ g: '-', a: d0 + x, b: -1 }); }
    }
    while (x > 0 && y > 0) { x--; y--; milieu.push({ g: '=', a: d0 + x, b: d0 + y }); }
    milieu.reverse();
  }
  r.push(...milieu); for (let i = 0; fa + i < a.length; i++) r.push({ g: '=', a: fa + i, b: fb + i }); return r;
}
/** Mots et signes, chacun avec le blanc qui le précède : une virgule ajoutée ne fait pas changer le mot voisin. */
export const jetons = (s: string): string[] =>
  s.match(/\s*(?:[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*[’']?|[^\p{L}\p{N}\s])|\s+$/gu)
  ?? [];
const estMot = (x: string) => /[\p{L}\p{N}]/u.test(x), mots = (l: string[]) => l.filter(estMot).length;
/** Ce que l'on lit d'un paragraphe : le texte, un saut de ligne, une note entre crochets. */
export function lire(b: Record<string, unknown>): string {
  if (b.type === 'separateur') return '* * *';
  const image = b.type === 'image' ? '[Image] ' : '';
  const va = (l: unknown): string => (l as Record<string, unknown>[] ?? []).map(x => x.type === 'text'
    ? String(x.text)
    : x.type === 'saut_ligne' ? '\n' : x.type === 'note' ? ` [${va(x.content)}]` : va(x.content)).join('');
  return image + va(b.content);
}
/** Comparaison mot à mot de deux paragraphes, et nombre de mots communs. */
function fin(a: string[], b: string[]): { l: Morceau[]; commun: number } {
  const l: Morceau[] = [];
  let commun = 0, moins = '', plus = '';
  const egal = (t: string) => {
    const d = l.at(-1);
    if (d?.g === '=') d.t += t; else l.push({ g: '=', t });
  }, vider = () => {
    if (moins) l.push({ g: '-', t: moins });
    if (plus) l.push({ g: '+', t: plus });
    moins = plus = '';
  };
  const na = a.map(x => x.trim()), nb = b.map(x => x.trim());
  for (const x of suite(a.map((_, i) => i), b.map((_, i) => i), (p, q) => na[p] === nb[q])) {
    if (x.g === '+') { plus += b[x.b]; continue; }
    if (x.g === '-') { moins += a[x.a]; continue; }
    const p = a[x.a], q = b[x.b], m = na[x.a];
    if (estMot(m)) commun++;
    if (p !== q) {
      moins += p.slice(0, p.length - p.trimStart().length);
      plus += q.slice(0, q.length - q.trimStart().length);
    }
    vider();
    egal(p === q ? p : m);
  }
  vider(); return { l, commun };
}
/** Mise en forme d'un paragraphe, commentaires et couleurs de révision ôtés : ils ne changent rien au texte. */
function forme(b: Record<string, unknown>): string {
  const l: [string, string][] = [];
  for (const x of (b.content as Record<string, unknown>[] ?? [])) {
    if (x.type !== 'text') { l.push([forme(x), String(x.type)]); continue; }
    const m = JSON.stringify(((x.marks as {
      type: string
    }[]) ?? []).filter(k => k.type !== 'revision' && k.type !== 'commentaire')),
      d = l.at(-1);
    if (d && d[1] === m) d[0] += x.text; else l.push([String(x.text), m]);
  }
  return JSON.stringify([b.attrs, l]);
}
export function comparer(avant: Record<string, unknown>[], apres: Record<string, unknown>[]): Bilan {
  const vif = (l: Record<string, unknown>[]) => l.map(b => ({ t: lire(b), forme: forme(b) })),
    a = vif(avant), b = vif(apres), s = suite(a, b, (x, y) => x.t === y.t), paras: Para[] = [];
  let ajoutes = 0, retires = 0;
  const seul = (g: '+' | '-', t: string) => {
    const n = mots(jetons(t));
    if (g === '+') ajoutes += n; else retires += n;
    paras.push({ g, morceaux: [{ g, t }] });
  };
  for (let i = 0; i < s.length;) {
    if (s[i].g === '=') {
      const x = a[s[i].a], y = b[s[i].b];
      paras.push({ g: x.forme === y.forme ? '=' : 'forme', morceaux: [{ g: '=', t: y.t }] });
      i++;
      continue;
    }
    const moins: string[] = [], plus: string[] = [];
    while (i < s.length && s[i].g !== '=') {
      if (s[i].g === '-') moins.push(a[s[i].a].t); else plus.push(b[s[i].b].t);
      i++;
    }
    // Chaque paragraphe nouveau est rapproché de l'ancien qui lui ressemble, dans l'ordre ; sans ressemblance, il est ajouté.
    let m = 0;
    for (const p of plus) {
      const jp = jetons(p);
      let trouve = -1, f: ReturnType<typeof fin> | null = null;
      for (let k = m; k < Math.min(moins.length, m + 12) && trouve < 0; k++) {
        const jm = jetons(moins[k]), x = fin(jm, jp);
        if (x.commun * 2 >= Math.max(1, Math.min(mots(jm), mots(jp)))) { trouve = k; f = x; }
      }
      if (!f) { seul('+', p); continue; }
      while (m < trouve) seul('-', moins[m++]);
      m++;
      for (const x of f.l) if (x.g !== '=') {
        const n = mots(jetons(x.t));
        if (x.g === '+') ajoutes += n; else retires += n;
      }
      paras.push({ g: '~', morceaux: f.l });
    }
    while (m < moins.length) seul('-', moins[m++]);
  }
  return { paras, ajoutes, retires, touches: paras.filter(p => p.g !== '=').length };
}
