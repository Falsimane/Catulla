// Styles du projet : allure, feuille CSS produite, recherche et changement de style dans un contenu. Sans interface.
import { STYLES_PARA, type Bloc, type StylePara } from './schema.ts';
/** Taille en pour cent du texte ; retraits en cadratins et espaces en lignes, à la taille du style. */
export interface Allure {
  police?: 'texte' | 'titres' | 'fixe';
  taille?: number;
  gras?: boolean;
  italique?: boolean;
  capitales?: boolean;
  souligne?: boolean;
  aligne?: 'gauche' | 'centre' | 'droite' | 'justifie';
  alinea?: number;
  gauche?: number;
  droite?: number;
  avant?: number;
  apres?: number
}
/** Style de Catulla redéfini (`id` est le sien, sans nom), ou style du projet (`s-…`). `caractere` : pour quelques mots, non un paragraphe. */
export interface StyleProjet { id: string; nom?: string; base?: StylePara; caractere?: boolean; allure: Allure }
export const estInterne = (id: string): id is StylePara => (STYLES_PARA as readonly string[]).includes(id);
const nu: Required<Allure> = {
  police: 'texte',
  taille: 100,
  gras: false,
  italique: false,
  capitales: false,
  souligne: false,
  aligne: 'gauche',
  alinea: 0,
  gauche: 0,
  droite: 0,
  avant: 0,
  apres: 0
};
/** Allure d'origine à l'écran ; mêmes valeurs que `style.css`. */
export const ORIGINE: Record<StylePara, Required<Allure>> = {
  corps: { ...nu, alinea: 1.6 },
  titre: { ...nu, taille: 155, gras: true, avant: 1, apres: .8 },
  soustitre: { ...nu, taille: 120, gras: true, avant: 1, apres: .5 },
  citation: { ...nu, gauche: 2.2, droite: 2.2, avant: .6, apres: .6 },
  epigraphe: { ...nu, italique: true, gauche: 11, avant: .6, apres: 1.2 },
  vers: { ...nu, gauche: 2.2 },
  centre: { ...nu, aligne: 'centre' },
  code: { ...nu, police: 'fixe', taille: 88 }
};
/** Ce dont part un style : l'allure d'origine de sa base, telle que le projet l'a redéfinie. */
export const depart = (s: StyleProjet, l: StyleProjet[]): Required<Allure> => {
  if (s.caractere) return nu;
  if (estInterne(s.id)) return ORIGINE[s.id];
  const b = s.base ?? 'corps';
  return { ...ORIGINE[b], ...l.find(x => x.id === b)?.allure };
};
/** Ne garde que ce qui diffère du départ : le reste continue de le suivre. */
export function reduire(a: Allure, d: Required<Allure>): Allure {
  return Object.fromEntries(Object.entries(a).filter(([k, v]) => v != null && v !== d[k as keyof Allure])) as Allure;
}
const n = (x: number) => String(Math.round(x * 1000) / 1000);
export function declarations(a: Allure): string {
  const v: string[] = [];
  if (a.police) v.push(`font-family:${a.police === 'fixe' ? 'monospace' : 'inherit'}`);
  if (a.taille != null) v.push(`font-size:${n(a.taille / 100)}em`);
  if (a.gras != null) v.push(`font-weight:${a.gras ? 600 : 'inherit'}`);
  if (a.italique != null) v.push(`font-style:${a.italique ? 'italic' : 'normal'}`);
  if (a.capitales != null) v.push(`font-variant:${a.capitales ? 'small-caps' : 'normal'}`);
  if (a.souligne != null) v.push(`text-decoration:${a.souligne ? 'underline' : 'none'}`);
  if (a.aligne)
    v.push(`text-align:${({ gauche: 'left', centre: 'center', droite: 'right', justifie: 'justify' })[a.aligne]}`);
  if (a.alinea != null) v.push(`text-indent:${n(a.alinea)}em`);
  for (const [k, c] of [['gauche', 'left'], ['droite', 'right'], ['avant', 'top'], ['apres', 'bottom']] as const)
    if (a[k] != null) v.push(`margin-${c}:${n(a[k]!)}em`);
  return v.join(';');
}
/** Un identifiant qui ne peut rien fermer ni ouvrir dans la feuille CSS. */
export const idSur = (id: string) => /^s-[a-z0-9-]{1,38}$/.test(id);
/** Règles ajoutées à la feuille de l'application : redéfinir un style suffit à changer tous ses passages. */
export function feuilleCss(l: StyleProjet[]): string {
  return l.flatMap(s => {
    if (s.caractere) return idSur(s.id) ? [`span[data-car="${s.id}"]{${declarations(s.allure)}}`] : [];
    const interne = estInterne(s.id);
    if (!interne && !idSur(s.id)) return [];
    const a = interne ? s.allure : { ...depart(s, l), ...s.allure }, d = declarations(a), e = `p[data-style="${s.id}"]`;
    return d ? [
      `${e}{${d}}`,
      ...(a.italique == null ? [] : [`${e} em{font-style:${a.italique ? 'normal' : 'italic'}}`])
    ] : [];
  }).join('\n');
}
/** Lit les styles d'un projet sans se fier à leur forme. */
export function lireStyles(v: unknown): StyleProjet[] {
  const l: StyleProjet[] = [],
    num = (x: unknown, a: number, z: number) => typeof x === 'number' && Number.isFinite(x)
      ? Math.min(z, Math.max(a, x))
      : undefined,
    parmi = <T extends string>(x: unknown, o: readonly T[]) => o.includes(x as T) ? x as T : undefined,
    oui = (x: unknown) => typeof x === 'boolean' ? x : undefined;
  for (const x of Array.isArray(v) ? v as Record<string, unknown>[] : []) {
    const id = String(x?.id ?? ''), nom = String(x?.nom ?? '').trim();
    if (l.some(y => y.id === id) || !(estInterne(id) || (idSur(id) && nom))) continue;
    const a = (x.allure ?? {}) as Record<string, unknown>;
    const allure = Object.fromEntries(Object.entries({
      police: parmi(a.police, ['texte', 'titres', 'fixe']),
      taille: num(a.taille, 40, 400),
      gras: oui(a.gras),
      italique: oui(a.italique),
      capitales: oui(a.capitales),
      souligne: oui(a.souligne),
      aligne: parmi(a.aligne, ['gauche', 'centre', 'droite', 'justifie']),
      alinea: num(a.alinea, 0, 12),
      gauche: num(a.gauche, 0, 20),
      droite: num(a.droite, 0, 20),
      avant: num(a.avant, 0, 10),
      apres: num(a.apres, 0, 10)
    }).filter(([, y]) => y !== undefined)) as Allure;
    l.push(estInterne(id) ? {
      id,
      allure
    } : x.caractere === true ? {
      id,
      nom,
      caractere: true,
      allure
    } : { id, nom, base: parmi(x.base, STYLES_PARA) ?? 'corps', allure });
  }
  return l;
}

// ——— Dans un contenu ———
type Texte = {
  type?: string;
  text?: string;
  attrs?: { style?: string };
  marks?: { type: string; attrs?: { id?: string } }[];
  content?: Texte[]
};
const porte = (x: Texte, id: string) => !!x.marks?.some(m => m.type === 'caractere' && m.attrs?.id === id),
  taille = (x: Texte): number => x.text != null
    ? x.text.length
    : x.type === 'note' ? 2 + (x.content ?? []).reduce((a, c) => a + taille(c), 0) : 1;
/** La légende d'une image est du texte ; elle n'a pas de style de paragraphe. */
const aTexte = (b: Texte) => b.type === 'paragraphe' || b.type === 'image',
  styleDe = (b: Texte) => b.type === 'paragraphe' ? b.attrs?.style ?? 'corps' : '';
const dire = (l: Texte[]): string => l.map(x => x.text ?? (x.type === 'saut_ligne' ? ' ' : '')).join('');
/** Passage d'un style : `pos` et `fin` se comptent depuis le début du document, comme dans l'éditeur. */
export interface Passage { rang: number; pos: number; fin: number; texte: string; avant: string; apres: string }
export function passages(blocs: Bloc[], id: string): Passage[] {
  const v: Passage[] = []; let p = 1;
  (blocs as Texte[]).forEach((b, rang) => {
    if (!aTexte(b)) { p += 1; return; }
    const l = b.content ?? [], long = l.reduce((a, x) => a + taille(x), 0);
    if (styleDe(b) === id)
      v.push({ rang, pos: p + 1, fin: p + 1 + long, texte: dire(l), avant: '', apres: '' });
    let q = p + 1;
    for (let i = 0; i < l.length; i++) {
      if (porte(l[i], id)) {
        const de = i, pos = q;
        while (i < l.length && porte(l[i], id)) q += taille(l[i++]);
        v.push({
          rang,
          pos,
          fin: q,
          texte: dire(l.slice(de, i)),
          avant: dire(l.slice(0, de)),
          apres: dire(l.slice(i))
        });
        if (i < l.length) q += taille(l[i]);
      } else q += taille(l[i]);
    }
    p += long + 2;
  }); return v;
}
/** Mises en forme que l'on peut chercher : marques du texte, et notes de bas de page. */
export const FORMES = [
  'italique', 'gras', 'souligne', 'barre', 'capitales', 'exposant', 'indice', 'surligne',
  'commentaire', 'langue', 'lien', 'note'
] as const;
export type Forme = (typeof FORMES)[number];
/** Passages qui portent une mise en forme, d'un seul tenant même si d'autres marques changent au milieu. */
export function passagesForme(blocs: Bloc[], f: Forme): Passage[] {
  const v: Passage[] = [],
    a = (x: Texte) => f === 'note' ? x.type === 'note' : !!x.marks?.some(m => m.type === f),
    brut = (x: Texte): string => x.text ?? (x.content ?? []).map(brut).join('');
  let p = 1;
  (blocs as Texte[]).forEach((b, rang) => {
    if (!aTexte(b)) { p += 1; return; }
    const l = b.content ?? [];
    let q = p + 1;
    for (let i = 0; i < l.length;) {
      if (!a(l[i])) { q += taille(l[i++]); continue; }
      const de = i, pos = q;
      do q += taille(l[i++]); while (f !== 'note' && i < l.length && a(l[i]));
      v.push({
        rang,
        pos,
        fin: q,
        texte: l.slice(de, i).map(f === 'note' ? brut : x => dire([x])).join(''),
        avant: dire(l.slice(0, de)),
        apres: dire(l.slice(i))
      });
    }
    p += l.reduce((n, x) => n + taille(x), 0) + 2;
  });
  return v;
}
/** Nombre de passages de chaque style dans un contenu. */
export function denombrer(blocs: Bloc[], m = new Map<string, number>()): Map<string, number> {
  for (const b of blocs as Texte[]) {
    if (!aTexte(b)) continue;
    const s = styleDe(b);
    if (s) m.set(s, (m.get(s) ?? 0) + 1);
    let avant = '';
    for (const x of b.content ?? []) {
      const i = x.marks?.find(k => k.type === 'caractere')?.attrs?.id ?? '';
      if (i && i !== avant) m.set(i, (m.get(i) ?? 0) + 1);
      avant = i;
    }
  }
  return m;
}
/** Donne un autre style aux passages choisis (tous sans `ou`). Vers rien : le corps, ou des mots sans style. Rend `null` si rien ne change. */
export function restyler(blocs: Bloc[], id: string, vers: string, ou?: (p: Passage) => boolean): Bloc[] | null {
  const l = passages(blocs, id).filter(p => !ou || ou(p));
  if (!l.length || id === vers) return null;
  const parag = new Set(l.map(p => p.rang)), entier = new Map<number, Passage[]>();
  for (const p of l) entier.set(p.rang, [...(entier.get(p.rang) ?? []), p]);
  let pos = 1;
  return (blocs as Texte[]).map((b, rang) => {
    if (!aTexte(b)) { pos += 1; return b; }
    const c = b.content ?? [], debut = pos + 1;
    pos += c.reduce((a, x) => a + taille(x), 0) + 2;
    if (!parag.has(rang)) return b;
    if (styleDe(b) === id) return { ...b, attrs: { ...b.attrs, style: vers || 'corps' } };
    let q = debut;
    return {
      ...b, content: c.map(x => {
        const ici = q;
        q += taille(x);
        if (!porte(x, id) || !entier.get(rang)!.some(p => ici >= p.pos && ici < p.fin)) return x;
        const marks = x.marks!.flatMap(m => m.type === 'caractere' && m.attrs?.id === id ? vers ? [
          { ...m, attrs: { ...m.attrs, id: vers } }
        ] : [] : [
          m
        ]),
          { marks: _, ...reste } = x;
        return marks.length ? { ...reste, marks } : reste;
      })
    };
  }) as Bloc[];
}
/** Réunit des styles venus d'ailleurs. `choix` dit que faire de chaque nom déjà pris ; un nom libre entre tel quel. */
export type Choix = 'garder' | 'remplacer' | 'deux';
export const memeNom = (a: StyleProjet, b: StyleProjet) => estInterne(a.id) || estInterne(b.id)
  ? a.id === b.id
  : (a.nom ?? '').toLocaleLowerCase('fr') === (b.nom ?? '').toLocaleLowerCase('fr') && !!a.caractere === !!b.caractere;
export function reunir(
  ici: StyleProjet[],
  venus: StyleProjet[],
  choix: (s: StyleProjet) => Choix,
  neuf: () => string
): StyleProjet[] {
  const l = structuredClone(ici);
  for (const s of venus) {
    const k = l.findIndex(x => memeNom(x, s));
    if (k < 0) {
      l.push({ ...structuredClone(s), id: estInterne(s.id) || !l.some(x => x.id === s.id) ? s.id : neuf() });
      continue;
    }
    const c = choix(s);
    if (c === 'remplacer') l[k] = { ...structuredClone(s), id: l[k].id }; else if (c === 'deux' && !estInterne(s.id)) {
      let i = 2;
      while (l.some(x => memeNom(x, { ...s, nom: `${s.nom} ${i}` }))) i++;
      l.push({ ...structuredClone(s), id: neuf(), nom: `${s.nom} ${i}` });
    }
  }
  return l;
}
