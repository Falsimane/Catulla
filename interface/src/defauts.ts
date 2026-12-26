// Préférences : forme, valeurs par défaut, lecture tolérante. Pur, essayé à part.
import { REGLES, type Regles } from './typo.ts';
import type { Aspect } from './passages.ts';
import type { Espace } from './dispositions.ts';
export interface EtatVolet { sel: string[]; doc?: string; pos?: number; isole?: string[]; verrou?: boolean }
export interface EtatProjet {
  doc?: string;
  curseur?: number;
  ouverts?: string[];
  volets?: EtatVolet[];
  actif?: number;
  session?: { jour: string; mots: number };
  /** Dernier regard choisi sur un dossier : personnages en fiches, chapitres en texte. */
  vues?: Record<string, VoletPrefs['mode']>;
  /** Derniers documents choisis pour y déplacer ou copier. */
  cibles?: string[];
  /** Passe de révision choisie, et si elle colore la frappe. */
  revision?: { passe: string; actif: boolean };
  /** Documents gardés à côté, avec leur hauteur si elle a été réglée. */
  acote?: { id: string; h?: number }[];
  /** On a quitté le livre sur son plan, dessiné ou en récit. */
  plan?: 'graphe' | 'recit'
}
export interface VoletPrefs {
  mode: 'texte' | 'liege' | 'plan';
  taille: number;
  colonnes: number;
  numeros: boolean;
  /** Ordre du classeur, colonnes par étiquette ou par statut, tableau libre. */
  rangement: 'ordre' | 'etiquette'
  | 'statut' | 'libre';
  onglet: boolean;
  tampon: boolean;
  pastilles: boolean;
  images: boolean;
  jauges: boolean;
  /** La fiche choisie s'ouvre dans l'autre volet. */
  suivi: boolean
}
/** Où mène un clic dans le classeur. */
export type Cible = 'actif' | 'autre' | 'premier' | 'second' | 'aucun';
export type Division = 'non' | 'cote' | 'dessous'; export type Onglet = 'fiche' | 'notes' | 'signets' | 'instantanes';
export interface Prefs {
  apparence: number;
  theme: 'auto' | 'clair' | 'sombre';
  police: string;
  taille: number;
  largeur: number;
  interligne: number;
  zoom: number;
  typo: Regles;
  ortho: boolean;
  delai: number;
  garder: number;
  /** Dossier où copier aussi les sauvegardes ; vide, nulle part. */
  ailleurs: string;
  rouvrir: boolean;
  barreMenus: boolean;
  machine: boolean;
  invisibles: boolean;
  classeur: number;
  classeurVisible: boolean;
  inspecteur: number;
  /** Largeur du volet « À côté ». */
  acote: number;
  inspecteurVisible: boolean;
  onglet: Onglet;
  division: Division;
  ratio: number;
  volets: VoletPrefs[];
  colonnes: string[];
  instSauve: boolean;
  teinter: boolean;
  cible: Cible;
  abreger: boolean;
  abrev: [string, string][];
  signes: string[];
  impression: { quoi: string; mise: string; titres: boolean; parFeuille: number; details: boolean };
  /** Proposer les noms du livre pendant la frappe. */
  noms: boolean;
  /** Derniers choix de « Trouver un nom ». */
  tirage: { origine: string; genre: string; famille: boolean; eviter: boolean };
  /** Vitesse de -100 à 100, et voix choisie ; vide : celle du bureau. */
  voix: { vitesse: number; timbre: string };
  /** Notes et commentaires réduits à une ligne dans l'inspecteur. */
  notesCourtes: boolean;
  /** Projets gardés en tête de l'accueil. */
  favoris: string[];
  /** Mode focus : largeur en caractères comme ailleurs, taille en pour cent de la taille courante. */
  focus: {
    pale: boolean;
    machine: boolean;
    largeur: number;
    taille: number;
    fond: 'atelier' | 'clair' | 'sombre' | 'papier' | 'nuit'
  };
  /** Aspect relu en dernier, et longueur d'une phrase longue. */
  aspect: Aspect;
  phrase: number;
  /** Espaces de travail de l'utilisateur, après les trois fournis. */
  espaces: Espace[];
  recents: string[];
  /** Didacticiel : étape où l'on s'est arrêté, étapes faites, carte réduite. */
  didacticiel: { etape: string; faites: string[]; reduite: boolean };
  projets: Record<string, EtatProjet>
}
export const DEFAUT: Prefs = {
  apparence: 3,
  theme: 'auto',
  police: 'Noto Serif',
  taille: 18,
  largeur: 34,
  interligne: 1.7,
  zoom: 1,
  typo: { ...REGLES },
  ortho: true,
  delai: 1,
  garder: 5,
  ailleurs: '',
  rouvrir: false,
  barreMenus: false,
  machine: false,
  invisibles: false,
  classeur: 288,
  classeurVisible: true,
  inspecteur: 304,
  acote: 372,
  inspecteurVisible: false,
  onglet: 'fiche',
  division: 'non',
  ratio: .5,
  volets: [
    0, 1
  ].map(() => ({
    mode: 'texte',
    taille: 240,
    colonnes: 0,
    numeros: false,
    rangement: 'ordre',
    onglet: true,
    tampon: false,
    pastilles: false,
    images: true,
    jauges: true,
    suivi: false
  })),
  colonnes: ['etiquette', 'statut', 'mots', 'progression'],
  instSauve: false,
  teinter: false,
  cible: 'actif',
  abreger: true,
  abrev: [],
  signes: [],
  impression: { quoi: 'document', mise: 'epreuve', titres: true, parFeuille: 4, details: true },
  noms: true,
  tirage: { origine: 'fr_1950', genre: '', famille: true, eviter: true },
  voix: { vitesse: 0, timbre: '' },
  notesCourtes: false,
  favoris: [],
  focus: { pale: true, machine: false, largeur: 34, taille: 100, fond: 'atelier' },
  aspect: 'dialogues',
  phrase: 40,
  espaces: [],
  recents: [],
  didacticiel: { etape: '', faites: [], reduite: false },
  projets: {}
};
/** Valeurs par défaut de l'ancienne apparence : laissées telles quelles par l'utilisateur, elles prennent les nouvelles, une seule fois. Depuis la 3, Catulla s'ouvre sur l'accueil. */
const ANCIEN: Record<string, unknown> = {
  largeur: 38,
  interligne: 1.6,
  classeur: 270,
  inspecteur: 290,
  colonnes: ['etiquette', 'statut', 'mots', 'objectif', 'progression']
};
function rajeunir(v: Record<string, unknown>): Record<string, unknown> {
  if (!v || !Object.keys(v).length || v.apparence === DEFAUT.apparence) return v;
  const r = { ...v, apparence: DEFAUT.apparence };
  if (v.rouvrir === true) delete (r as Record<string, unknown>).rouvrir;
  if (v.apparence === 2) return r;
  for (const [k, x] of Object.entries(ANCIEN))
    if (JSON.stringify(v[k]) === JSON.stringify(x)) delete (r as Record<string, unknown>)[k];
  if (Array.isArray(v.volets))
    (r as Record<string, unknown>).volets = v.volets.map(x => x?.taille === 220 ? {
      ...x,
      taille: DEFAUT.volets[0].taille
    } : x);
  if (v.onglet === 'proprietes') (r as Record<string, unknown>).onglet = 'fiche';
  return r;
}
/** Réglages à plusieurs champs : un champ ajouté depuis garde sa valeur par défaut. */
const COMPOSES = ['typo', 'focus', 'impression', 'tirage', 'voix', 'didacticiel'];
/** Ce qui range la fenêtre. Remis à neuf si Catulla n'a pas pu s'ouvrir ; rien d'autre n'est perdu. */
const RANGEMENT = [
  'division', 'ratio', 'volets', 'colonnes', 'classeur', 'classeurVisible', 'inspecteur', 'inspecteurVisible', 'acote',
  'onglet', 'cible', 'aspect', 'focus', 'barreMenus', 'rouvrir'
];
export const sansRangement = (v: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(v ?? {}).filter(([k]) => !RANGEMENT.includes(k)));
/** Une valeur absente ou du mauvais type reprend sa valeur par défaut. */
export function fusion(v: Record<string, unknown>): Prefs {
  v = rajeunir(v);
  const p = structuredClone(DEFAUT) as unknown as Record<string, unknown>;
  for (const k of Object.keys(p))
    if (typeof v?.[k] === typeof p[k] && v[k] !== null && Array.isArray(v[k]) === Array.isArray(p[k]))
      p[k] = !COMPOSES.includes(k) ? v[k] : {
        ...(DEFAUT as unknown as Record<string, object>)[k],
        ...(v[k] as object)
      };
  const r = p as unknown as Prefs;
  r.recents = r.recents.filter(c => typeof c === 'string');
  r.favoris = r.favoris.filter(c => typeof c === 'string');
  if (!Array.isArray(r.didacticiel.faites)) r.didacticiel.faites = [];
  r.volets = DEFAUT.volets.map((d, i) => ({ ...d, ...(r.volets[i] ?? {}) }));
  return r;
}
