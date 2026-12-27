// Réglages de compilation d'un projet, sans interface : lecture, demande envoyée au noyau, type de section déduit.
import * as A from './arbre.ts';
import type { Fiche, Valeur } from './api.ts';
import type { TailleImage } from './schema.ts';
import type { Allure } from './styles.ts';
export const SORTIES = ['docx', 'odt', 'epub', 'pdf', 'html', 'md', 'txt'] as const;
export type Sortie = typeof SORTIES[number];
export type Aligne = 'gauche' | 'centre' | 'droite' | 'justifie';
export interface Remplacement {
  actif: boolean;
  de: string;
  par: string;
  casse: boolean;
  motEntier: boolean;
  regex: boolean
}
export type Casse = 'normale' | 'majuscules' | 'petitesCapitales';
/** Allure d'une ligne de l'ouverture. Points ; `ecart` : centièmes de cadratin ; police et couleur vides : comme les autres. */
export interface Element {
  police: string;
  taille: number;
  gras: boolean;
  italique: boolean;
  casse: Casse;
  ecart: number;
  aligne: Aligne;
  couleur: string;
  apres: number
}
/** `dessin` : un ornement de Catulla, ou « image:clé » (`Format.images`). */
export interface Ornement {
  dessin: string;
  place: 'haut' | 'numero' | 'titre';
  taille: number;
  aligne: Aligne;
  couleur: string;
  apres: number
}
export interface Filet { longueur: number; epaisseur: number; espace: number; couleur: string }
export interface Bande {
  police: string;
  taille: number;
  gras: boolean;
  italique: boolean;
  casse: Casse;
  filet: boolean;
  distance: number
}
/** Les champs facultatifs sont ceux que les versions d'avant la 1.4.0 ignorent : absents, le livre sort comme avant. */
export interface MiseEnPage {
  id: string;
  nom: string;
  titre: boolean;
  metadonnees: boolean;
  synopsis: boolean;
  notes: boolean;
  texte: boolean;
  prefixe: string;
  suffixe: string;
  casse: Casse;
  niveau: number;
  aspect: { taille: number; gras: boolean; italique: boolean; aligne: Aligne; avant: number; apres: number };
  corps: { taille: number; italique: boolean; aligne: Aligne | null; gras?: boolean; retrait?: number };
  saut: 'aucun' | 'page' | 'belle';
  blancs: number;
  premiersMots: number;
  alineaPremier: boolean;
  reprise: boolean;
  entre: 'rien' | 'blanc' | 'texte';
  separateur: string;
  dessin?: string;
  numero?: Element;
  intitule?: Element;
  suite?: Element;
  ornement?: Ornement;
  filetHaut?: Filet;
  filetBas?: Filet;
  lettrine?: number;
  modele?: string;
  aPart?: boolean
}
export type Trois = [string, string, string]; export type PlaceNotes = 'page' | 'chapitre' | 'fin';
export interface Entetes {
  tete: Trois;
  pied: Trois;
  tetePaire: Trois;
  piedPaire: Trois;
  debutSansTete: boolean;
  liminaires: 'sans' | 'romain' | 'suite';
  taille: number;
  haut?: Bande;
  bas?: Bande;
  debutSansPied?: boolean;
  surBlanches?: boolean
}
export interface Format {
  version: number;
  id: string;
  nom: string;
  integre: boolean;
  page: {
    largeur: number;
    hauteur: number;
    haut: number;
    bas: number;
    interieur: number;
    exterieur: number;
    visAVis: boolean
  };
  texte: {
    police: string;
    corps: number;
    interligne: number;
    alinea: number;
    apres: number;
    justifie: boolean;
    cesure: boolean;
    /** Lignes face à face, dans le PDF. */
    grille?: boolean
  };
  policeTitres: string;
  misesEnPage: MiseEnPage[];
  associations: Record<string, string>;
  pageDeTitre: 'aucune' | 'manuscrit' | 'soumission' | 'livre';
  entetes: Entetes;
  notes: PlaceNotes;
  table: { active: boolean; titre: string; niveaux: number; fin: boolean; gras?: boolean };
  remplacements: Remplacement[];
  separateur: string;
  dessin?: string;
  coupure?: { taille: number; espace: number; sansRetrait?: boolean; lignesVides: boolean };
  numerique?: { polices: boolean; css: string; ouvre: 'chapitre' | 'debut' | 'couverture' };
  /** Les images du texte et leurs légendes. Absent : `ILLUSTRATIONS`. */
  illustrations?: Illustrations;
  /** Images dont le format se sert, en « data: ». */
  images?: Record<string, string>;
  fin: string;
  /** Styles redéfinis par ce format : identifiant d'un style de Catulla, ou nom en minuscules d'un style du projet. */
  styles?: Record<string, Allure>
}
/** `espace` : lignes autour d'une image ; `taille` : pour cent de celle du texte ; `gris` : sur le papier seulement. */
export interface Illustrations {
  espace: number;
  filet: boolean;
  gris: boolean;
  legendes: boolean;
  taille: number;
  gras: boolean;
  italique: boolean;
  aligne: Aligne
}
/** Les mêmes valeurs que dans le noyau (`format.rs`). */
export const ILLUSTRATIONS: Illustrations = {
  espace: 1, filet: false, gris: false, legendes: true, taille: 90, gras: false, italique: true, aligne: 'centre'
};
/** Une image que le livre montre : la `rang`-ième du texte `doc`, ou rien si elle vient de notes. `fine` : nette une fois imprimée. */
export interface Montree { doc: string; rang: number | null; taille: TailleImage; fine: boolean }
export interface Alerte { code: string; detail: string; n: number }
export interface Bilan { alertes: Alerte[]; sections: number; mots: string; signes: string }
export interface Apercu {
  genre: 'vide' | 'pages' | 'html' | 'texte';
  pages: number[];
  texte: string;
  css: string;
  bilan: Bilan;
  /** Toutes les parties du livre ; l'extrait montré va de `debut` à `fin`. */
  parties: { titre: string; docs: string[] }[];
  debut: number;
  fin: number;
  blanches: number;
  /** Toutes les images du livre, dans l'ordre où elles se lisent. */
  images: Montree[]
}
/** Le livre imprimé entier : son nombre de pages, celle où commence chaque partie, le folio de chaque titre. */
export interface Pages { total: number; debuts: number[]; corps: number; folios: string[] }
export const LIVRE = [
  'titre', 'titreCourt', 'sousTitre', 'auteur', 'serie', 'coordonnees', 'editeur', 'isbn', 'langue',
  'description', 'sujets', 'droits', 'date'
] as const;
export interface Compilation {
  sortie: Sortie;
  formats: Record<Sortie, string>;
  /** Copie des formats personnels choisis : le projet reste compilable ailleurs. */
  copies: Record<string, Format>;
  /** Présentations changées pour ce projet seulement, tant qu'elles ne sont pas enregistrées sous un nom. */
  retouches: Record<string, Format>;
  contenu: {
    quoi: 'manuscrit' | 'element' | 'selection' | 'collection';
    ids: string[];
    collection?: string;
    sousDocuments: boolean;
    conteneur: boolean;
    aPart: boolean
  };
  annexes: Record<string, { liminaires?: string; finales?: string }>;
  associations: Record<string, Record<string, string>>;
  /** `tome` : zéro, sans numéro ; `serieCachee` : connue de la liseuse, absente de la page de titre. */
  livre: Record<typeof LIVRE[number], string> & { tome: number; serieCachee: boolean };
  couverture: string | null;
  options: {
    notes: PlaceNotes | null;
    sansNotes: boolean;
    barre: 'garder' | 'supprimer' | 'normal';
    sansLiens: boolean;
    souligneEnItalique: boolean;
    italiqueEnSouligne: boolean;
    guillemetsDroits: boolean;
    table: boolean | null;
    sansPageDeTitre: boolean;
    commentaires: boolean
  };
  remplacements: Remplacement[]
}
export const defaut = (): Compilation => ({
  sortie: 'docx',
  formats: {
    docx: 'manuscrit-fr',
    odt: 'manuscrit-fr',
    epub: 'numerique',
    pdf: 'manuscrit-fr',
    html: 'numerique',
    md: 'manuscrit-fr',
    txt: 'manuscrit-fr'
  },
  copies: {},
  retouches: {},
  contenu: { quoi: 'manuscrit', ids: [], sousDocuments: true, conteneur: true, aPart: false },
  annexes: {},
  associations: {},
  livre: {
    ...Object.fromEntries(LIVRE.map(k => [k, k === 'langue' ? 'fr' : ''])) as Record<typeof LIVRE[number], string>,
    tome: 1, serieCachee: false
  },
  couverture: null,
  options: {
    notes: null,
    sansNotes: false,
    barre: 'garder',
    sansLiens: false,
    souligneEnItalique: false,
    italiqueEnSouligne: false,
    guillemetsDroits: false,
    table: null,
    sansPageDeTitre: false,
    commentaires: false
  },
  remplacements: []
});
const objet = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
/** Reprend les réglages gardés ; ce qui manque ou désigne un document disparu retrouve sa valeur par défaut. */
export function reprendre(v: unknown, existe: (id: string) => boolean): Compilation {
  const c = defaut(); if (!objet(v)) return c; const r = structuredClone(v) as Partial<Compilation>;
  if (SORTIES.includes(r.sortie as Sortie)) c.sortie = r.sortie!;
  for (const k of ['formats', 'copies', 'retouches', 'contenu', 'annexes', 'associations', 'livre', 'options'] as const)
    if (objet(r[k])) Object.assign(c[k], r[k]);
  if (Array.isArray(r.remplacements)) c.remplacements = r.remplacements;
  c.contenu.ids = (Array.isArray(c.contenu.ids) ? c.contenu.ids : []).filter(existe);
  if (c.contenu.quoi !== 'manuscrit' && c.contenu.quoi !== 'collection' && !c.contenu.ids.length)
    c.contenu.quoi = 'manuscrit';
  if (r.couverture && existe(r.couverture)) c.couverture = r.couverture;
  if (!Number.isInteger(c.livre.tome) || c.livre.tome < 1) c.livre.tome = 1;
  c.livre.serieCachee = c.livre.serieCachee === true;
  for (const a of Object.values(c.annexes))
    for (const k of ['liminaires', 'finales'] as const) if (a[k] && !existe(a[k])) delete a[k];
  return c;
}
/** Ce que reçoit le noyau : les réglages de la sortie choisie. */
export const demande = (c: Compilation) => ({
  sortie: c.sortie,
  contenu: c.contenu,
  liminaires: c.annexes[c.sortie]?.liminaires ?? null,
  finales: c.annexes[c.sortie]?.finales ?? null,
  associations: c.associations[c.formats[c.sortie]] ?? {},
  livre: c.livre,
  couverture: c.couverture,
  options: c.options,
  remplacements: c.remplacements
});
export interface Structure { dossiers?: string[]; textes?: string[] }
/** Même règle que le noyau (livre.rs, type_de) : choix manuel, table du projet par niveau, sinon rôle dans l'arbre. `niveau` : 1 sous le manuscrit, 0 hors de lui. */
export function typeSelon(
  f: Fiche | undefined,
  niveau: number,
  aDossier: () => boolean,
  types: Valeur[],
  s: Structure = {}
): string {
  const connu = (x?: string | null): x is string => !!x && types.some(v => v.id === x);
  if (connu(f?.typeSection)) return f!.typeSection!;
  if (!niveau) return 'liminaire';
  const dossier = f?.genre === 'dossier',
    l = s?.[dossier ? 'dossiers' : 'textes'], x = l?.length ? l[Math.min(niveau, l.length) - 1] : null;
  if (connu(x)) return x;
  if (!dossier) return niveau === 1 ? 'chapitre' : 'scene';
  return niveau === 1 && aDossier() ? 'partie' : niveau <= 2 ? 'chapitre' : 'scene';
}
export function typeResolu(
  arbre: A.Arbre,
  manuscrit: string,
  id: string,
  fiche: (id: string) => Fiche | undefined,
  types: Valeur[],
  s?: Structure
): string {
  const haut = A.ancetres(arbre, id), i = haut.indexOf(manuscrit);
  return typeSelon(
    fiche(id),
    i < 0 ? 0 : haut.length - i,
    () => A.fils(arbre, id).some(e => fiche(e.id)?.genre === 'dossier'),
    types,
    s
  );
}
/** Mise en page d'un type : choix du projet, puis association du format, par identifiant ou par nom. */
export const miseEnPageDe = (
  f: Format,
  type: string,
  nom: string,
  choix: Record<string, string> = {}
): MiseEnPage | undefined => {
  const id = choix[type] ?? f.associations[type] ?? f.associations[nom.toLowerCase()];
  return f.misesEnPage.find(m => m.id === id);
};
export const nomFichier = (titre: string, s: Sortie) => `${titre.replace(/[/\\\0-\x1f]+/g, ' ').trim().replace(
  /^\.+/,
  ''
).trim().slice(
  0,
  120
) || 'Livre'}.${s}`;
