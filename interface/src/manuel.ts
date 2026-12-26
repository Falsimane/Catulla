// Lecture du manuel (`interface/manuel.fr.md`) : chapitres, blocs et marques en ligne. Pur, essayé à part ; aussi lu par outils/manuel.mjs.
export type Bout = {
  t: 'texte';
  s: string
} | { t: 'gras'; s: string } | { t: 'italique'; s: string } | { t: 'cmd'; c: string } | {
  t: 'lien';
  s: string;
  a: string
};
export type Pave = { t: 'titre' | 'para'; l: Bout[] } | { t: 'liste'; l: Bout[][] } | {
  t: 'image';
  s: string;
  nom: string
};
export interface Chapitre { id: string; titre: string; paves: Pave[] }
/** `**gras**`, `*italique*`, `[[commande]]`, `[texte](#chapitre)`. Rien ne s'emboîte, sauf une commande dans du texte. */
export function bouts(s: string): Bout[] {
  const l: Bout[] = [], re = /\*\*(.+?)\*\*|\*(.+?)\*|\[\[(\w+)\]\]|\[([^\]]+)\]\(#([\w-]+)\)/g;
  let i = 0;
  for (const m of s.matchAll(re)) {
    if (m.index > i) l.push({ t: 'texte', s: s.slice(i, m.index) });
    l.push(m[1]
      ? { t: 'gras', s: m[1] }
      : m[2] ? { t: 'italique', s: m[2] } : m[3] ? { t: 'cmd', c: m[3] } : { t: 'lien', s: m[4], a: m[5] });
    i = m.index + m[0].length;
  }
  if (i < s.length) l.push({ t: 'texte', s: s.slice(i) });
  return l;
}
/** Le fichier s'écrit avec des apostrophes et des espaces ordinaires ; on le lit avec ceux du français. */
export const francais = (s: string) => s
  .replace(/'/g, '’').replace(/ ([;!?])/g, '\u202f$1').replace(/ ([:»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
export function lireManuel(source: string): Chapitre[] {
  const v: Chapitre[] = [];
  for (const brut of source.split(/\n{2,}/)) for (const bloc of brut.trim() ? [brut.trim()] : []) {
    const h = /^# (.+?) \{([\w-]+)\}$/.exec(bloc);
    if (h) { v.push({ id: h[2], titre: francais(h[1]), paves: [] }); continue; }
    const p = v.at(-1)!.paves, img = /^!\[(.+)\]\((\w+)\)$/.exec(bloc);
    if (bloc.startsWith('## ')) p.push({ t: 'titre', l: bouts(francais(bloc.slice(3))) });
    else if (img) p.push({ t: 'image', s: francais(img[1]), nom: img[2] });
    else if (bloc.startsWith('- ')) p.push({
      t: 'liste', l: bloc.split('\n').map(x => bouts(francais(x.slice(2))))
    });
    else p.push({ t: 'para', l: bouts(francais(bloc)) });
  }
  return v;
}
/** Texte d'un chapitre, pour la recherche. `nom` : celui d'une commande. */
export const dire = (l: Bout[], nom: (c: string) => string) => l.map(b => b.t === 'cmd' ? nom(b.c) : b.s).join('');
export const direPave = (p: Pave, nom: (c: string) => string): string => p.t === 'image'
  ? ''
  : p.t === 'liste' ? p.l.map(x => dire(x, nom)).join('\n') : dire(p.l, nom);
