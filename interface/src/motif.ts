// Ce qu'on tape pour chercher, et tout ce que cela désigne dans un texte bien typographié. Pur, essayé à part.
import { nettoyer, type Regles } from './typo.ts';
export interface Motif { cherche: string; remplace: string; casse: boolean; mot: boolean; accents: boolean }
const ESPACE = /[ \t\u00a0\u2000-\u200a\u202f\u205f]/, ESP = '[ \\t\\u00a0\\u2000-\\u200a\\u202f\\u205f]',
  TOUT = '"«»“”„‟‹›', OUVRANTS = '«“„‹', FERMANTS = '»”›', APOSTROPHES = "'’‘ʼ", TIRETS = '-‐‑–—';
/** Pour chaque lettre nue, toutes ses formes accentuées. */
const FORMES = new Map<string, string>();
for (const [de, a] of [[0xc0, 0x24f], [0x1e00, 0x1eff]]) for (let c = de; c <= a; c++) {
  const s = String.fromCharCode(c), nue = s.normalize('NFD')[0].toLowerCase();
  if (nue !== s.toLowerCase() && /[a-z]/.test(nue)) FORMES.set(nue, (FORMES.get(nue) ?? '') + s);
}
const LIGATURES: Record<string, string> = { oe: 'œ', Oe: 'Œ', OE: 'Œ', ae: 'æ', Ae: 'Æ', AE: 'Æ' };
const echapper = (c: string) => c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
/** Une lettre composée ou non ; sans les accents, avec n'importe lequel. */
function lettre(c: string, accents: boolean): string {
  const d = c.normalize('NFD'), nue = d[0].toLowerCase();
  if (!accents && /[a-z]/.test(nue)) return `[${d[0]}${FORMES.get(nue) ?? ''}]\\p{M}*`;
  if (d !== c) return `(?:${c}|${d})`;
  return echapper(c) + (/\p{L}/u.test(c) ? '(?!\\p{M})' : '');
}
/** Une expression régulière, où ce que le clavier ne sait pas distinguer se vaut : guillemets, apostrophes, espaces, tirets, points de suspension. */
function patron(q: string, accents: boolean): string {
  // Un collage démesuré ferait une expression que le moteur refuse : le début suffit à trouver.
  const l = [...q.slice(0, 400).normalize('NFC')], esp = (i: number) => i < l.length && ESPACE.test(l[i]);
  let s = '', ouvert = false;
  /** Un guillemet droit ferme s'il en reste un d'ouvert, ou s'il suit un mot. */
  const ferme = (i: number) => FERMANTS.includes(l[i])
    || (l[i] === '"' && i > 0 && (ouvert || !(ESPACE.test(l[i - 1]) || '([—–'.includes(l[i - 1]))));
  for (let i = 0; i < l.length; i++) {
    const c = l[i];
    if (ESPACE.test(c)) {
      let n = 1;
      while (esp(i + 1)) { n++; i++; }
      const x = l[i + 1];
      // Devant « ? » ou un guillemet fermant, l'espace est affaire de typographie : la suite l'admet déjà.
      if (s && x && (';:!?'.includes(x) || (TOUT.includes(x) && ferme(i + 1)))) continue;
      s += ESP + (n > 1 ? `{${n},}` : '+');
    } else if (TOUT.includes(c)) {
      const f = ferme(i);
      ouvert = !f;
      if (f) s += (s ? ESP + '*' : '') + `[${c === '"' ? TOUT : FERMANTS + '"'}]`; else {
        s += `[${c === '"' ? TOUT : OUVRANTS + '"'}]`;
        while (esp(i + 1)) i++;
        if (i + 1 < l.length) s += ESP + '*';
      }
    } else if (APOSTROPHES.includes(c)) s += `[${APOSTROPHES}]`;
    else if (c === '…' || (c === '.' && l[i + 1] === '.' && l[i + 2] === '.')) {
      if (c === '.') i += 2;
      s += '(?:…|\\.{3})';
    } else if (TIRETS.includes(c)) {
      const d = i;
      while (l[i + 1] === '-') i++;
      const mot = (x?: string) => !!x && /[\p{L}\p{N}]/u.test(x);
      s += '–—'.includes(c) || i > d
        ? `(?:[–—]|-{${Math.max(2, i - d + 1)}})`
        : mot(l[d - 1]) && mot(l[i + 1]) ? '[-‐‑]' : `[${TIRETS}]`;
    } else if (';:!?'.includes(c)) s += (s ? ESP + '*' : '') + echapper(c);
    else if (c === 'œ' || c === 'Œ' || c === 'æ' || c === 'Æ')
      s += `(?:${c}|${[
        ...c === 'œ' ? 'oe' : c === 'Œ' ? 'OE' : c === 'æ' ? 'ae' : 'AE'
      ].map(x => lettre(x, accents)).join('')})`;
    else {
      const deux = LIGATURES[c + l[i + 1]];
      if (deux) {
        s += `(?:${deux}|${lettre(c, accents)}${lettre(l[i + 1], accents)})`;
        i++;
      } else s += lettre(c, accents);
    }
  }
  return s;
}
/** Rien si rien n'est cherché. « Mot entier » ne borne que les côtés qui sont des lettres ou des chiffres. */
export function motif(m: Omit<Motif, 'remplace'>): RegExp | null {
  if (!m.cherche) return null;
  const B = '[\\p{L}\\p{N}\\p{M}]', s = patron(m.cherche, m.accents);
  return new RegExp(
    (m.mot && /^[\p{L}\p{N}]/u.test(m.cherche) ? `(?<!${B})` : '')
    + s
    + (m.mot && /[\p{L}\p{N}\p{M}]$/u.test(m.cherche) ? `(?!${B})` : ''),
    m.casse ? 'gu' : 'giu'
  );
}
/** Ce qui s'écrit à la place : la typographie de la frappe, puis les majuscules du mot remplacé si la recherche les ignorait. */
export function rendu(trouve: string, m: Motif, r: Regles): string {
  let x = m.remplace;
  if (!x) return x;
  const paires = (x.match(/"/g) ?? []).length % 2 === 0;
  x = nettoyer(x, { ...r, dialogues: false, tirets: false, guillemets: r.guillemets && paires });
  if (r.apostrophes) x = x.replace(/(?<!\d)'/g, '’');
  const grande = (s: string) => s !== s.toLocaleLowerCase('fr');
  if (m.casse || grande(m.cherche) || grande(x)) return x;
  const l = trouve.match(/\p{L}/gu) ?? [];
  if (l.length > 1 && l.every(grande)) return x.toLocaleUpperCase('fr');
  return l[0] && grande(l[0]) ? x.replace(/\p{L}/u, c => c.toLocaleUpperCase('fr')) : x;
}
/** Ce qu'une recherche dans le projet a pu trouver : l'expression entière d'abord, puis chacun de ses mots. */
export function pistes(q: string): string[] {
  const l = q.replace(/[«»“”]/g, '"').split('"').flatMap((p, i) => i % 2 ? [p.trim()] : p.trim().split(/\s+/)),
    entier = q.replace(/["«»“”]/g, ' ').replace(/\s+/g, ' ').trim();
  return [...new Set([entier, ...l])].filter(x => /[\p{L}\p{N}]/u.test(x));
}
