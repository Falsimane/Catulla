// Dispositions de la fenêtre. Pur, essayé à part.
export type Regard = 'texte' | 'liege' | 'plan';
const ONGLETS = ['fiche', 'notes', 'signets', 'instantanes'] as const,
  REGARDS: readonly Regard[] = ['texte', 'liege', 'plan'], DIVISIONS = ['non', 'cote', 'dessous'] as const;
/** `cote` : onglet de l'inspecteur, vide s'il est fermé. `suivi` : la fiche choisie à gauche s'ouvre dans l'autre volet. */
export interface Disposition {
  classeur: boolean;
  cote: (typeof ONGLETS)[number] | '';
  division: (typeof DIVISIONS)[number];
  ratio: number;
  modes: [Regard, Regard];
  suivi: boolean
}
/** Du plus clair au plus sombre : l'ordre des préférences. Leurs couleurs sont en tête de style.css. */
export const THEMES = ['clair', 'sepia', 'anthracite', 'sombre'] as const; export type Theme = (typeof THEMES)[number];
export interface Espace extends Disposition {
  nom: string;
  /** Livré avec Catulla : son nom vient des textes de l'interface. */
  fourni?: 'ecrire' | 'construire' | 'relire';
  theme?: Theme
}

export const FOURNIS: Espace[] = [
  {
    nom: '',
    fourni: 'ecrire',
    classeur: true,
    cote: 'fiche',
    division: 'non',
    ratio: .5,
    modes: ['texte', 'texte'],
    suivi: false
  },
  {
    nom: '',
    fourni: 'construire',
    classeur: true,
    cote: '',
    division: 'cote',
    ratio: .55,
    modes: ['liege', 'texte'],
    suivi: true
  },
  {
    nom: '',
    fourni: 'relire',
    classeur: false,
    cote: 'notes',
    division: 'non',
    ratio: .5,
    modes: ['texte', 'texte'],
    suivi: false
  },
];
/** Une préférence abîmée ou venue d'une autre version ne doit pas empêcher Catulla de s'ouvrir. */
export function valide(x: unknown): Espace | null {
  const e = x as Partial<Espace> | null;
  if (!e || typeof e !== 'object' || typeof e.nom !== 'string' || !e.nom.trim()) return null;
  const parmi = <T>(l: readonly T[], v: unknown, d: T): T => l.includes(v as T) ? v as T : d,
    m = Array.isArray(e.modes) ? e.modes : [];
  return {
    nom: e.nom.trim().slice(0, 40),
    classeur: e.classeur !== false,
    cote: parmi([...ONGLETS, ''] as const, e.cote, ''),
    division: parmi(DIVISIONS, e.division, 'non'),
    ratio: typeof e.ratio === 'number' && e.ratio >= .15 && e.ratio <= .85 ? e.ratio : .5,
    modes: [parmi(REGARDS, m[0], 'texte'), parmi(REGARDS, m[1], 'texte')],
    suivi: e.suivi === true,
    ...(THEMES.includes(e.theme as Theme) ? { theme: e.theme } : {})
  };
}
export const espacesDe = (l: unknown[]): Espace[] => [...FOURNIS, ...l.map(valide).filter((e): e is Espace => !!e)];
/** La place de la cloison ne compte pas : la déplacer n'est pas changer d'espace. */
export const correspond = (e: Espace, d: Disposition, theme: string): boolean => e.classeur === d.classeur
  && e.cote === d.cote
  && e.division === d.division
  && e.modes[0] === d.modes[0]
  && (d.division === 'non' || (e.modes[1] === d.modes[1] && e.suivi === d.suivi))
  && (!e.theme || e.theme === theme);
