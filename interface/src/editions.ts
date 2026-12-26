// Modifications en lot, montrées avant d'être faites : remplacement partout et nettoyage typographique.
import { EditorState } from 'prosemirror-state';
import { baseDe, schema, section, plat, type Bloc } from './schema.ts';
import { nettoyer, superflues, type Regles } from './typo.ts';
export type Champ = 'titre' | 'contenu' | 'synopsis' | 'notes';
export const CHAMPS: Champ[] = ['titre', 'contenu', 'synopsis', 'notes'];
export interface Source { id: string; titre: string; contenu: Bloc[]; synopsis: string; notes: Bloc[] }
/** Positions dans la section pour `contenu` et `notes`, dans la chaîne pour les autres champs. */
export interface Edition {
  doc: string;
  champ: Champ;
  de: number;
  a: number;
  texte: string;
  avant: string;
  trouve: string;
  apres: string
}
export interface Motif { cherche: string; remplace: string; casse: boolean; mot: boolean }
interface Unite { base: number; texte: string }
function unites(s: Source, c: Champ): Unite[] {
  if (c === 'titre' || c === 'synopsis') return [{ base: 0, texte: s[c] }]; const v: Unite[] = [];
  section(s.id, s[c] as Bloc[]).descendants((n, p) => {
    if (n.isTextblock) v.push({ base: p + 1, texte: plat(n) }); else if (n.type === schema.nodes.note)
      v.push({ base: p + 1, texte: plat(n) });
    return n.type !== schema.nodes.note;
  });
  return v;
}
const visible = (s: string) => s.replace(/\ufffc+/g, '').replace(/\n/g, ' ');
const edition = (s: Source, champ: Champ, u: Unite, de: number, a: number, texte: string): Edition => ({
  doc: s.id,
  champ,
  de: u.base + de,
  a: u.base + a,
  texte,
  trouve: visible(u.texte.slice(de, a)),
  avant: visible(u.texte.slice(Math.max(0, de - 40), de)),
  apres: visible(u.texte.slice(a, a + 40))
});
/** Apostrophes et espaces de toute sorte se valent ; les accents comptent. */
export function motif(m: Motif): RegExp | null {
  if (!m.cherche) return null;
  const s = m.cherche.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]").replace(
    /[ \u00a0\u202f]/g,
    '[ \\u00a0\\u202f]'
  );
  return new RegExp(m.mot ? `(?<![\\p{L}\\p{N}])${s}(?![\\p{L}\\p{N}])` : s, m.casse ? 'gu' : 'giu');
}
export function remplacements(l: Source[], m: Motif, champs: Champ[]): Edition[] {
  const r = motif(m), v: Edition[] = [];
  if (r)
    for (const s of l)
      for (const c of champs)
        for (const u of unites(s, c))
          for (const x of u.texte.matchAll(r)) v.push(edition(s, c, u, x.index, x.index + x[0].length, m.remplace));
  return v;
}
/** Différences minimales entre deux textes voisins : [début, fin, remplacement], positions dans `a`. */
export function differences(a: string, b: string): [number, number, string][] {
  const A = [...a], B = [...b], v: [number, number, string][] = []; let i = 0, j = 0, p = 0;
  const pareil = (x: number, y: number, n: number) => {
    for (let k = 0; k < n; k++) if (A[x + k] !== B[y + k]) return x + k >= A.length && y + k >= B.length;
    return true;
  };
  while (i < A.length || j < B.length) {
    if (i < A.length && A[i] === B[j]) { p += A[i].length; i++; j++; continue; }
    // Plus petite retouche après laquelle trois caractères concordent de nouveau.
    let t: [number, number] | null = null;
    for (let d = 1; d < 60 && !t; d++)
      for (let x = 0; x <= d && !t; x++)
        if (i + x <= A.length && j + d - x <= B.length && pareil(i + x, j + d - x, 3)) t = [x, d - x];
    const [x, y] = t ?? [A.length - i, B.length - j], ote = A.slice(i, i + x).join('');
    v.push([p, p + ote.length, B.slice(j, j + y).join('')]);
    p += ote.length;
    i += x;
    j += y;
  }
  return v;
}
export function nettoyages(l: Source[], r: Regles): Edition[] {
  const v: Edition[] = [];
  for (const s of l) for (const c of ['contenu'] as Champ[]) {
    const sec = section(s.id, s[c] as Bloc[]);
    for (const u of unites(s, c)) {
      const $p = sec.resolve(u.base);
      const st = baseDe($p.parent.attrs.style);
      if (st === 'code') continue;
      // Code et langues étrangères : aucune retouche qui touche un passage marqué.
      const interdit = (de: number, a: number) => {
        let non = false;
        sec.nodesBetween(Math.max(0, u.base + de - 1), Math.min(sec.content.size, u.base + a + 1), n => {
          if (n.isText
            && n.marks.some(m => m.type.name === 'code' || (m.type.name === 'langue' && m.attrs.code !== 'fr')))
            non = true;
        });
        return non;
      };
      let decal = 0;
      for (const ligne of u.texte.split('\n')) {
        const net = nettoyer(r.espaces && st !== 'vers' ? superflues(ligne) : ligne, r);
        if (net !== ligne)
          for (const [de, a, t] of differences(ligne, net))
            if (!interdit(decal + de, decal + a)) v.push(edition(s, c, u, decal + de, decal + a, t));
        decal += ligne.length + 1;
      }
    }
  }
  return v;
}
/** Applique des éditions ; rend, par document, les seuls champs modifiés. */
export function appliquer(l: Source[], e: Edition[]): { id: string; champs: Partial<Source> }[] {
  const v: { id: string; champs: Partial<Source> }[] = [];
  for (const s of l) {
    const champs: Partial<Source> = {};
    for (const c of CHAMPS) {
      const x = e.filter(y => y.doc === s.id && y.champ === c).sort((p, q) => q.de - p.de); if (!x.length) continue;
      if (c === 'titre' || c === 'synopsis') {
        let t = s[c];
        for (const y of x) t = t.slice(0, y.de) + y.texte + t.slice(y.a);
        champs[c] = t;
        continue;
      }
      const etat = EditorState.create({ doc: schema.node('doc', null, [section(s.id, s[c] as Bloc[])]) }), tr = etat.tr;
      // Chaque remplacement prend la mise en forme du premier caractère remplacé.
      for (const y of x) {
        const de = y.de + 1, a = y.a + 1;
        if (!y.texte) tr.delete(de, a); else {
          const $d = tr.doc.resolve(de), m = a > de ? $d.nodeAfter?.marks ?? $d.marks() : $d.marks();
          tr.replaceWith(de, a, schema.text(y.texte, m));
        }
      }
      champs[c] = tr.doc.firstChild!.content.toJSON();
    }
    if (Object.keys(champs).length) v.push({ id: s.id, champs });
  }
  return v;
}
