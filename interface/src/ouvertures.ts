// Ce que règle l'écran de compilation, sans interface : ouvertures toutes faites, numéro du chapitre, signes entre deux scènes, haut et bas des pages.
import {
  miseEnPageDe, type Aligne, type Bande, type Casse, type Compilation, type Element, type Entetes, type Filet,
  type Format, type MiseEnPage, type Ornement, type Trois
} from './compilation.ts';

// ——— Comparer deux réglages ———
/** Même contenu, quel que soit l'ordre des champs ; un champ absent, nul ou faux vaut la même chose qu'un champ jamais réglé. */
export function cle(v: unknown): string {
  if (typeof v === 'number') return String(Math.round(v * 1000) / 1000);
  if (Array.isArray(v)) return `[${v.map(cle).join()}]`;
  if (v && typeof v === 'object') return `{${Object.entries(v).filter(([, x]) => x !== undefined
    && x !== null
    && x !== false
    && x !== ''
    && x !== 0).sort(([a], [b]) => a < b ? -1 : 1).map(([k, x]) => `${k}:${cle(x)}`).join()}}`;
  return JSON.stringify(v) ?? '';
}
export const pareils = (a: unknown, b: unknown): boolean => cle(a) === cle(b);

// ——— L'allure de chaque ligne d'une ouverture ———
export type Role = 'numero' | 'titre' | 'suite';
const CHAMP: Record<Role, 'numero' | 'intitule' | 'suite'> = { numero: 'numero', titre: 'intitule', suite: 'suite' };
export function elementDe(m: MiseEnPage, r: Role): Element {
  const { taille, gras, italique, aligne } = m.aspect;
  return m[CHAMP[r]] ?? { police: '', taille, gras, italique, casse: m.casse, ecart: 0, aligne, couleur: '', apres: 0 };
}
/** Règle une ligne sans toucher aux autres. L'aspect de la mise en page reste celui du titre : Word y lit son style, et les versions d'avant aussi. */
export function poserElement(m: MiseEnPage, r: Role, plus: Partial<Element>) {
  if (r !== 'titre') { m[CHAMP[r]] = { ...elementDe(m, r), ...plus }; return; }
  const e = { ...elementDe(m, 'titre'), ...plus };
  for (const x of ['numero', 'suite'] as const) if (lignes(m).includes(x)) m[x] ??= elementDe(m, x);
  Object.assign(m.aspect, { taille: e.taille, gras: e.gras, italique: e.italique, aligne: e.aligne });
  m.casse = e.casse;
  if (e.police || e.ecart || e.couleur || e.apres) m.intitule = e; else delete m.intitule;
}

// ——— Le numéro : ce que l'on écrit devant et derrière lui, et où il se place ———
export type Place = 'rien' | 'dessus' | 'ligne' | 'dessous';
export interface Compte { place: Place; devant: string; forme: string; derriere: string }
export const FORMES = [
  '', 'ROMAIN', 'romain', 'Mot', 'mot', 'MOT', 'Ordinal', 'ordinal', 'Ordinale', 'ordinale', 'lettre', 'LETTRE', 'Mot-en'
] as const;
const NUMERO = /^([^\n{}]*)\{n(?::([\w-]+))?\}([^\n{}]*)$/,
  colle = (s: string) => /^[\p{L}\d–—-]/u.test(s) ? ' ' + s : s,
  ligneDe = (c: Compte) => (c.devant ? c.devant + ' ' : '')
    + (c.forme ? `{n:${c.forme}}` : '{n}')
    + colle(c.derriere);
const ecrit = (c: Compte, titre: boolean): { prefixe: string; suffixe: string | null } => c.place === 'rien' ? {
  prefixe: '',
  suffixe: null
} : c.place === 'dessous' && titre ? { prefixe: '', suffixe: '\n' + ligneDe(c) } : {
  prefixe: ligneDe(c) + (titre ? c.place === 'ligne' ? ' ' : '\n' : ''),
  suffixe: null
};
/** Rien si le texte devant le titre est composé à la main : il se règle alors en toutes lettres. */
export function lireNumero(m: MiseEnPage): Compte | null {
  const lu = (s: string, place: Place): Compte | null => {
    const x = NUMERO.exec(s);
    return x && { place, devant: x[1].trim(), forme: x[2] ?? '', derriere: x[3].trim() };
  };
  if (!m.prefixe) {
    if (!m.suffixe.startsWith('\n') || !m.suffixe.includes('{n')) return {
      place: 'rien', devant: '', forme: '', derriere: ''
    };
    const c = lu(m.suffixe.slice(1), 'dessous');
    return c && ecrit(c, m.titre).suffixe === m.suffixe ? c : null;
  }
  const dessus = m.prefixe.endsWith('\n') || !m.titre,
    c = lu(m.prefixe.replace(/\n$/, ''), dessus ? 'dessus' : 'ligne');
  return c && (ecrit(c, m.titre).prefixe.trimEnd() === m.prefixe.trimEnd()) ? c : null;
}
export function ecrireNumero(m: MiseEnPage, c: Compte) {
  const avant = lireNumero(m)?.place, x = ecrit(c, m.titre);
  m.prefixe = x.prefixe;
  if (x.suffixe !== null) m.suffixe = x.suffixe; else if (avant === 'dessous') m.suffixe = '';
}
/** Montre ou retire le titre : le numéro, resté seul, n'attend plus de ligne sous lui. */
export function montrerTitre(m: MiseEnPage, oui: boolean) {
  const c = lireNumero(m);
  m.titre = oui;
  if (c && c.place !== 'rien') ecrireNumero(m, c.place === 'dessous' && !oui ? { ...c, place: 'dessus' } : c);
}
/** Les lignes que cette mise en page montre, dans l'ordre. */
export function lignes(m: MiseEnPage): Role[] {
  const c = lireNumero(m), r: Role[] = [];
  if (!c) return [...(m.prefixe.includes('\n') ? ['numero' as const] : []), 'titre'];
  if (c.place === 'dessus') r.push('numero');
  if (m.titre || c.place === 'ligne') r.push('titre');
  if (c.place === 'dessous') r.push('numero'); else if (m.suffixe.startsWith('\n')) r.push('suite');
  return r;
}
const PREMIER: Record<string, string> = {
  '': '1', romain: 'i', lettre: 'a', mot: 'un', ordinal: 'premier', ordinale: 'première', 'mot-en': 'one'
};
/** Le numéro 1 tel qu'il s'écrira. */
export function premier(forme: string): string {
  const x = PREMIER[forme.toLowerCase()];
  if (x === undefined) return '1';
  const l = forme.replace(/[^\p{L}]/gu, '');
  return !forme || forme[0] === forme[0].toLowerCase() ? x : l === l.toUpperCase()
    ? x.toUpperCase()
    : x[0].toUpperCase() + x.slice(1);
}
export const numeroEcrit = (c: Compte): string => (c.devant
  ? c.devant + ' '
  : '') + premier(c.forme) + colle(c.derriere);

// ——— Ce qui s'ouvre de la même façon ———
/** Tout ce qui fait l'ouverture, sauf ce que chaque mise en page dit : son titre et son numéro. */
export const ouvertureDe = (m: MiseEnPage) => cle([
  m.aspect, m.casse, m.numero, m.intitule, m.ornement, m.filetHaut, m.filetBas, m.blancs, m.lettrine, m.premiersMots,
  m.alineaPremier
]);
/** Les mises en page qu'un réglage d'ouverture change ensemble : le chapitre, le chapitre sans numéro, le prologue. Une mise en page « à part » reste seule. */
export function groupe(f: Format, m: MiseEnPage): MiseEnPage[] {
  if (m.aPart || m.saut === 'aucun' || !m.niveau) return [m];
  const o = sansLignes(m);
  return f.misesEnPage.filter(x => x === m
    || !x.aPart && x.saut !== 'aucun' && x.niveau === m.niveau && sansLignes(x) === o);
}
/** Une mise en page sans numéro n'a pas à en régler l'allure pour ressembler aux autres. */
const sansLignes = (m: MiseEnPage) => ouvertureDe({ ...m, numero: undefined, suite: undefined });
/** Celle du chapitre : par son type, sinon la première qui commence une page et entre dans la table. */
export const chapitreDe = (f: Format): MiseEnPage | undefined => miseEnPageDe(f, 'chapitre', 'chapitre')
  ?? f.misesEnPage.find(m => m.saut !== 'aucun' && m.niveau)
  ?? f.misesEnPage.find(m => m.titre)
  ?? f.misesEnPage[0];

// ——— Huit ouvertures toutes faites ———
export const MODELES = ['sobre', 'classique', 'grand', 'filets', 'ornement', 'gauche', 'bas', 'seul'] as const;
export type Modele = typeof MODELES[number];
interface Recette {
  compte: Compte;
  titre: Partial<Element> & { em: number };
  numero?: Partial<Element> & { em: number };
  apres: number;
  blancs: number;
  ornement?: Partial<Ornement>;
  haut?: Partial<Filet>;
  bas?: Partial<Filet>;
  lettrine?: number;
  seul?: boolean
}
const C = (place: Place, devant: string, forme: string): Compte => ({ place, devant, forme, derriere: '' });
const RECETTES: Record<Modele, Recette> = {
  sobre: { compte: C('dessus', 'Chapitre', ''), titre: { em: 1.35, gras: true }, apres: 2.6, blancs: 3 },
  classique: {
    compte: C('dessus', '', 'ROMAIN'),
    titre: { em: 1.3, casse: 'petitesCapitales', ecart: 5 },
    numero: { em: 1.9, apres: .3 },
    apres: 2.5,
    blancs: 3,
    lettrine: 3
  },
  grand: {
    compte: C('dessus', '', ''),
    titre: { em: 1.45, italique: true },
    numero: { em: 5, apres: .3 },
    apres: 2.5,
    blancs: 2,
    lettrine: 3
  },
  filets: {
    compte: C('dessus', 'Chapitre', 'ordinal'),
    titre: { em: 1.7 },
    numero: { em: .85, casse: 'majuscules', ecart: 22, apres: .3 },
    apres: 2.6,
    blancs: 3,
    haut: { longueur: 100, espace: 1 },
    bas: { longueur: 100, espace: 1 }
  },
  ornement: {
    compte: C('dessus', 'Chapitre', 'mot'),
    titre: { em: 1.7 },
    numero: { em: 1.05, casse: 'petitesCapitales', ecart: 5, apres: .3 },
    apres: 2.3,
    blancs: 2,
    ornement: { dessin: 'fleuron', apres: .9 },
    lettrine: 3
  },
  gauche: {
    compte: C('dessus', '', ''),
    titre: { em: 2, gras: true, aligne: 'gauche' },
    numero: { em: 1.1, gras: true, aligne: 'gauche', couleur: '#6a6a6a' },
    apres: 2.5,
    blancs: 3,
    bas: { longueur: 12, epaisseur: 2, espace: .9 }
  },
  bas: {
    compte: C('dessus', '', 'MOT'),
    titre: { em: 1.7, italique: true, aligne: 'droite' },
    numero: { em: .9, ecart: 20, aligne: 'droite' },
    apres: 2.2,
    blancs: 8
  },
  seul: { compte: C('dessus', '', ''), titre: { em: 1.5 }, apres: 3, blancs: 4, seul: true }
};
const demi = (x: number) => Math.round(x * 2) / 2,
  element = (e: Partial<Element> & { em: number }, corps: number): Element => {
    const { em, ...x } = e;
    return {
      police: '', gras: false, italique: false, casse: 'normale', ecart: 0, aligne: 'centre', couleur: '', ...x,
      taille: demi(em * corps), apres: demi((x.apres ?? 0) * corps)
    };
  };
export const NOUVEL_ORNEMENT: Ornement = {
  dessin: 'fleuron', place: 'haut', taille: 100, aligne: 'centre', couleur: '', apres: 12
};
export const NOUVEAU_FILET: Filet = { longueur: 100, epaisseur: .5, espace: 10, couleur: '' };
/** Donne une ouverture toute faite à une mise en page. Sur une page de papier, le titre descend un peu plus. */
export function appliquer(m: MiseEnPage, nom: Modele, corps: number, papier: boolean) {
  const r = RECETTES[nom],
    numerote = (lireNumero(m)?.place ?? 'dessus') !== 'rien',
    filet = (x?: Partial<Filet>): Filet | undefined => x && {
      ...NOUVEAU_FILET, ...x, espace: demi((x.espace ?? 1) * corps)
    };
  for (const k of ['numero', 'intitule', 'suite', 'ornement', 'filetHaut', 'filetBas'] as const) delete m[k];
  if (numerote) {
    m.titre = !r.seul;
    ecrireNumero(m, r.compte);
  }
  poserElement(m, 'titre', element(r.titre, corps));
  delete m.numero;
  delete m.suite;
  if (r.numero && numerote) m.numero = element(r.numero, corps);
  if (r.ornement) m.ornement = { ...NOUVEL_ORNEMENT, ...r.ornement, apres: demi((r.ornement.apres ?? 1) * corps) };
  if (r.haut) m.filetHaut = filet(r.haut);
  if (r.bas) m.filetBas = filet(r.bas);
  m.aspect.apres = demi(r.apres * corps);
  m.blancs = r.blancs + (papier ? 2 : 0);
  m.lettrine = r.lettrine ?? 0;
}
/** Le modèle encore reconnaissable, première lettre et hauteur dans la page mises à part. */
export function modeleDe(m: MiseEnPage, corps: number): Modele | undefined {
  const sans = (x: MiseEnPage) => cle([ouvertureDe({ ...x, lettrine: 0, blancs: 0 }), x.titre, x.prefixe, x.suffixe]);
  return MODELES.find(n => {
    const x = structuredClone(m);
    appliquer(x, n, corps, false);
    return sans(x) === sans(m);
  });
}

// ——— Entre deux scènes ———
export const SIGNES = [
  'blanc', 'asterisque', 'trois', 'asterisme', 'fleuron', 'losange', 'vague', 'image'
] as const;
export type Signe = typeof SIGNES[number] | 'autre';
export const TEXTES: Partial<Record<Signe, string>> = { asterisque: '*', trois: '* * *', asterisme: '⁂' };
export function signeDe(texte: string, dessin = ''): Signe {
  if (dessin.startsWith('image:')) return 'image';
  if (dessin) return dessin as Signe;
  return (Object.keys(TEXTES) as Signe[]).find(k => TEXTES[k] === texte.trim()) ?? 'autre';
}
/** Les mises en page qui se suivent sans titre ni saut de page. */
export const scenesDe = (f: Format): MiseEnPage[] => f.misesEnPage.filter(m => m.saut === 'aucun'
  && !m.titre
  && m.entre !== 'rien');
export function signeEntre(f: Format): Signe {
  const m = scenesDe(f)[0];
  return !m || m.entre === 'blanc' ? 'blanc' : signeDe(m.separateur, m.dessin);
}
export const signeMain = (f: Format): Signe => signeDe(f.separateur, f.dessin);
interface Porteur { separateur: string; dessin?: string }
/** Un dessin garde un signe écrit : c'est lui que montrent les sorties en texte. */
function signer(o: Porteur, s: Signe, dessin: string, texte: string) {
  if (s === 'autre') { o.separateur = texte; delete o.dessin; } else if (TEXTES[s]) {
    o.separateur = TEXTES[s];
    delete o.dessin;
  } else {
    o.dessin = dessin || s;
    o.separateur ||= '* * *';
  }
}
/** Le même signe entre les scènes et là où un séparateur est tapé dans le texte. Un blanc ne vaut qu'entre deux scènes. */
export function poserSigne(f: Format, s: Signe, dessin = '', texte = '') {
  for (const m of scenesDe(f)) {
    m.entre = s === 'blanc' ? 'blanc' : 'texte';
    if (s !== 'blanc') signer(m, s, dessin, texte);
  }
  if (s !== 'blanc') signer(f, s, dessin, texte);
}
export const poserMain = (f: Format, s: Signe, dessin = '', texte = '') => signer(f, s, dessin, texte);

// ——— Haut et bas des pages ———
export const CONTENUS = ['rien', 'livre', 'chapitre', 'auteur', 'page'] as const;
export type ContenuBande = typeof CONTENUS[number];
export const VARIABLES: Record<ContenuBande, string> = {
  rien: '', livre: '{titre}', chapitre: '{chapitre}', auteur: '{auteur}', page: '{page}'
};
export type PlaceBande = 'gauche' | 'centre' | 'droite' | 'dehors' | 'dedans';
export interface Simple { gauche: ContenuBande; droite: ContenuBande; place: PlaceBande }
/** Une bande vide garde sa place : une espace y est posée, que les sorties ne montrent pas. */
const contenuDe = (v: Trois): { c: ContenuBande; i: number } | null => {
  const l = [0, 1, 2].filter(i => v[i].trim());
  if (!l.length) return { c: 'rien', i: v.findIndex(x => x) };
  const c = CONTENUS.find(k => k !== 'rien' && VARIABLES[k] === v[l[0]].trim());
  return l.length === 1 && c ? { c, i: l[0] } : null;
};
const champs = (haut: boolean) => haut ? ['tete', 'tetePaire'] as const : ['pied', 'piedPaire'] as const;
/** Ce que dit une bande, quand elle est simple ; rien si elle est composée : plusieurs places à la fois, ou un texte à soi. */
export function lireBande(e: Entetes, haut: boolean, visAVis: boolean): Simple | null {
  const [i, p] = champs(haut), d = contenuDe(e[i]), paire = visAVis && e[p].some(x => x), g = paire
    ? contenuDe(e[p])
    : d;
  if (!d || !g) return null;
  const a = d.i < 0 ? paire ? 2 - g.i : g.i : d.i, b = g.i < 0 ? paire ? 2 - a : a : g.i;
  const place: PlaceBande = a < 0 ? 'centre' : a === b ? (['gauche', 'centre', 'droite'] as const)[a] : a === 2
    ? 'dehors'
    : 'dedans';
  return a >= 0 && a !== b && a + b !== 2 ? null : { gauche: g.c, droite: d.c, place };
}
export function ecrireBande(e: Entetes, haut: boolean, visAVis: boolean, s: Simple) {
  const [i, p] = champs(haut),
    rang = (droite: boolean) => s.place === 'gauche' ? 0 : s.place === 'centre' ? 1 : s.place === 'droite' ? 2
      : (s.place === 'dehors') === droite ? 2 : 0,
    vide = s.droite === 'rien' && (!visAVis || s.gauche === 'rien'),
    trois = (c: ContenuBande, n: number): Trois => [
      0, 1, 2
    ].map(k => k === n && !vide ? VARIABLES[c] || ' ' : '') as Trois;
  e[i] = trois(s.droite, rang(true));
  e[p] = visAVis ? trois(s.gauche, rang(false)) : ['', '', ''];
}
export const bandeDe = (e: Entetes, haut: boolean): Bande => (haut ? e.haut : e.bas) ?? {
  police: '', taille: e.taille, gras: false, italique: false, casse: 'normale', filet: false, distance: 0
};
export function poserBande(e: Entetes, haut: boolean, plus: Partial<Bande>) {
  e[haut ? 'haut' : 'bas'] = { ...bandeDe(e, haut), ...plus };
}

// ——— Réglages d'avant la 1.4.0 ———
/** Les choix qui passaient outre au format (table, notes, page de titre, types de section) entrent dans la présentation de chaque sortie : l'écran ne montre plus qu'un réglage pour chaque chose. */
export function verser(c: Compilation, formats: Format[], types: { id: string; nom: string }[]) {
  rajeunir(c.retouches.numerique, formats.find(f => f.id === 'numerique'));
  const o = c.options;
  for (const id of new Set([...Object.values(c.formats), ...Object.keys(c.associations)])) {
    const base = c.retouches[id] ?? formats.find(f => f.id === id);
    if (!base) continue;
    const f = structuredClone(base);
    for (const x of types) {
      const m = c.associations[id]?.[x.id];
      if (m && f.misesEnPage.some(y => y.id === m)) associer(f, x, m);
    }
    if (o.table != null) f.table.active = o.table;
    if (o.notes != null) f.notes = o.notes;
    if (o.sansPageDeTitre) f.pageDeTitre = 'aucune';
    if (!pareils(f, base)) c.retouches[id] = f;
  }
  o.table = null; o.notes = null; o.sansPageDeTitre = false; c.associations = {};
}

// ——— Sortes de texte ———
/** « Sobre », avant la 1.6.0, était « Livre numérique » : une feuille A4 que personne n'avait choisie. Une retouche faite alors prend la page d'aujourd'hui, sauf si son papier ou son texte ont été réglés. */
function rajeunir(f: Format | undefined, neuve: Format | undefined) {
  if (!f || !neuve) return;
  const { page: p, texte: x } = f;
  if (p.largeur !== 210 || p.hauteur !== 297 || [p.haut, p.bas, p.interieur, p.exterieur].some(m => m !== 25)) return;
  if (x.police !== 'Liberation Serif' || x.corps !== 12) return;
  f.nom = neuve.nom;
  f.page = { ...neuve.page, visAVis: p.visAVis };
  f.texte = { ...x, police: neuve.texte.police };
}
/** Donne à un type sa propre mise en page dès qu'il en partage une avec un autre : le régler ne change que lui. */
export function propre(
  f: Format,
  type: { id: string; nom: string },
  autres: { id: string; nom: string }[],
  neuf: () => string
): MiseEnPage | undefined {
  const m = miseEnPageDe(f, type.id, type.nom);
  if (!m || !autres.some(x => x.id !== type.id && miseEnPageDe(f, x.id, x.nom) === m)) return m;
  const y: MiseEnPage = { ...structuredClone(m), id: neuf(), nom: type.nom, modele: m.id };
  f.misesEnPage.splice(f.misesEnPage.indexOf(m) + 1, 0, y);
  associer(f, type, y.id);
  return y;
}
export function associer(f: Format, type: { id: string; nom: string }, mep: string) {
  const nom = type.nom.toLowerCase(), l = f.associations;
  if (!mep) { delete l[type.id]; delete l[nom]; return; }
  // Le nom sert à retrouver une sorte ajoutée dans un autre livre ; celles d'origine ont partout le même identifiant.
  if (l[nom] || !l[type.id]) l[nom] = mep;
  l[type.id] = mep;
}
export const COULEURS = ['', '#6a6a6a', '#23404a', '#7a2a22', '#2f5d3a'] as const;
export type { Aligne, Casse };
