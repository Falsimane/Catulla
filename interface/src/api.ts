import type { Arbre } from './arbre.ts'; import type { Bloc } from './schema.ts';
declare global {
  interface Window {
    __TAURI__: {
      core: { invoke<T>(c: string, a?: object): Promise<T> };
      event: { listen(n: string, f: () => void): Promise<unknown> }
    };
    catulla?: unknown
  }
}
export const invoke = <T = void>(c: string, a?: object): Promise<T> => window.__TAURI__.core.invoke<T>(c, a);
export interface Objectif { min?: number; max?: number }
/** Un document sans son texte ni ses notes : ce que l'interface garde en mémoire pour tous. */
export interface Fiche {
  id: string;
  genre: 'dossier' | 'texte' | 'media' | 'separateur';
  titre: string;
  synopsis: string;
  vide: boolean;
  extrait: string;
  mots: number;
  signes: number;
  cree: number;
  modifie: number;
  objectif: Objectif | null;
  inclureCompilation: boolean;
  statut: string | null;
  etiquette: string | null;
  motsCles: string[];
  typeSection: string | null;
  icone?: string | null;
  fichier?: { nom: string; ext: string };
  champs?: Record<string, string | boolean>;
  /** Dossier : modèle repris par chaque nouvel enfant. */
  modeleEnfants?: string | null;
  /** Fiche : autres noms sous lesquels le texte la désigne. */
  autresNoms?: string;
  signets?: Signet[];
  /** Portrait d'une fiche, image d'une scène. */
  image?: { id: string; ext: string } | null
}
/** Renvoi posé à portée de main : un document (identifiant), une adresse, un fichier (chemin). */
export interface Signet { genre: 'doc' | 'lien' | 'fichier'; cible: string; titre?: string }
/** Ce que le manuscrit dit d'une fiche : passages qui la nomment, liens vers elle. */
export interface Citation { id: string; n: number; liens: number; extrait: string }
export interface Valeur { id: string; nom: string; couleur?: string; parent?: string }
/** Champ propre au projet ; la valeur d'un document est dans `Fiche.champs`, sous l'identifiant du champ. */
export interface ChampLibre {
  id: string;
  nom: string;
  genre: 'texte' | 'liste' | 'case' | 'date';
  options?: { id: string; nom: string }[]
}
/** Critère : une des valeurs `v` suffit. '' : sans valeur. */
export interface Filtre { c: string; v: string[] }
export interface Recherche { q: string; portees: string[]; manuscrit: boolean; accents: boolean; filtres: Filtre[] }
/** Liste rangée à la main (`ids`), ou recherche toujours à jour (`recherche`). */
export interface Collection { id: string; nom: string; couleur: string; ids: string[]; recherche?: Recherche }
/** Passe de révision : `couleur` parmi r1 à r5, `avant` le nom des versions prises en la commençant. */
export interface Passe { id: string; nom: string; couleur: string; date: number; avant?: string }
/** Une version parmi toutes celles du projet. */
export interface Version extends Inst { doc: string; mots: number }
export type Liste = 'statuts' | 'etiquettes' | 'motsCles' | 'typesSection';
export interface But { mots?: number; echeance?: string; session?: number; heure?: number; suppressions?: boolean }
export type Reglages = Record<Liste, Valeur[]> & {
  but?: But;
  structure?: { dossiers?: string[]; textes?: string[] } | null;
  compilation?: unknown;
  champs?: ChampLibre[];
  collections?: Collection[];
  styles?: unknown;
  revisions?: Passe[];
  signets?: Signet[];
  /** Noms propres proposés pendant la frappe, en plus de ceux des fiches. */
  noms?: string[];
  /** Places des fiches d'un tableau libre : dossier, document, [x, y]. */
  tableaux?: Record<string, Record<string, [number, number]>>;
  /** Plan du livre : colonnes, flèches, présences. Vérifié par `lireTrame`. */
  plan?: unknown;
  /** Projet d'exercice du didacticiel : clé d'une étape, document. */
  exercice?: Record<string, string>
};
export interface Manifeste {
  id: string;
  titre: string;
  auteur: string;
  racines: Record<'manuscrit' | 'recherche' | 'modeles' | 'corbeille', string>;
  arbre: Arbre;
  reglages: Reglages
}
export interface Projet {
  chemin: string;
  manifeste: Manifeste;
  docs: Fiche[];
  instantanes: string[];
  rapport: {
    migre: boolean;
    indexReconstruit: boolean;
    recuperes: string[];
    illisibles: string[];
    /** Le classeur vient de la copie de secours. */
    secours: boolean;
    manquants: string[];
    lectureSeule: boolean;
    /** Raccourcis du projet qui mènent ailleurs sur l'ordinateur. */
    liens: number
  }
}
export interface Inst { id: string; titre: string; date: number }
/** Document qui mène à un autre, par des liens ou par un signet. */
export interface Renvoi { id: string; liens: number; signet: boolean }
export interface Trouvaille { id: string; extrait: string }
export interface Complet { id: string; titre: string; synopsis: string; contenu: Bloc[]; notes: Bloc[] }
export type Champs = Partial<Omit<Fiche, 'id'>> & { contenu?: Bloc[]; notes?: Bloc[] };
export interface Operation {
  nom: string;
  arbre?: Arbre;
  nouveaux?: { id: string; copieDe?: string; champs: Champs }[];
  modifs?: { id: string; champs: Champs }[];
  instantanes?: [string, string][];
  instantaneAvant?: string;
  /** Réglages du projet changés du même geste ; `null` retire la clé. */
  reglages?: Record<string, unknown>
}
export interface Effet {
  arbre: Arbre;
  fiches: Fiche[];
  retires: string[];
  reglages: Record<string, unknown>;
  annuler: string | null;
  retablir: string | null;
  nom: string
}
export interface Lecture {
  titre: string;
  blocs: Bloc[];
  niveaux: number[];
  images: { cle: string; nom: string; ext: string }[];
  avis: { code: string; n: number }[]
}
