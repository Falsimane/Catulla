// Étapes du didacticiel : ordre, chapitre, et ce qu'il faut éclairer à l'écran. Pur ; la vérification de chacune est dans `didacticiel.ts`.
// Textes (`textes.ts`) : `di_x` le titre, `di_x_t` la consigne, `di_x_b` ce qu'on en retient. Documents : clés de `coeur/src/exemple/exercice.txt`.
export interface Etape {
  id: string;
  /** Document à ouvrir d'abord. Son nom de ligne s'éclaire tant qu'il ne l'est pas. */
  doc?: string;
  /** Commande à trouver : son bouton, ou le chemin du menu, s'éclaire. */
  cmd?: string;
  /** À défaut de commande : ce qui s'éclaire. */
  sel?: string
}
export const CHAPITRES: { id: string; manuel: string; etapes: Etape[] }[] = [
  {
    id: 'ecrire', manuel: 'ecrire', etapes: [
      { id: 'ouvrir', doc: 'page' },
      { id: 'taper', doc: 'page' },
      { id: 'dialogue', doc: 'page' },
      { id: 'italique', doc: 'page', cmd: 'italique' },
      { id: 'annuler', doc: 'page', cmd: 'annuler' },
      { id: 'focus', cmd: 'focus' }
    ]
  },
  {
    id: 'ranger', manuel: 'ranger', etapes: [
      { id: 'creer', cmd: 'nouveau_texte' },
      { id: 'deplacer', sel: 'perdue' },
      { id: 'ensemble', sel: 'depart' },
      { id: 'scinder', doc: 'deux', cmd: 'scinder' },
      { id: 'jeter', sel: 'trop' }
    ]
  },
  {
    id: 'haut', manuel: 'haut', etapes: [
      { id: 'liege', cmd: 'v_liege' },
      { id: 'synopsis', sel: '.liege .fiche textarea' },
      { id: 'etiquette', cmd: 'etiqueter' },
      { id: 'plan', cmd: 'v_plan' },
      { id: 'texte', cmd: 'v_texte' },
      { id: 'schema', cmd: 'plan_livre' },
      { id: 'suite', sel: '.gr-bloc' },
      { id: 'fleche', sel: '.gr-bloc.choisi .gr-tirer' },
      { id: 'retour', cmd: 'plan_livre' }
    ]
  },
  {
    id: 'fiches', manuel: 'fiches', etapes: [
      { id: 'alma', doc: 'alma', cmd: 'inspecteur' },
      { id: 'modele', sel: 'personnages', cmd: 'nouveau_texte' },
      { id: 'noms', doc: 'page' },
      { id: 'cote', sel: 'alma', cmd: 'garder_cote' }
    ]
  },
  {
    id: 'relire', manuel: 'relire', etapes: [
      { id: 'commenter', doc: 'quai', cmd: 'commenter' },
      { id: 'prendre', doc: 'quai', cmd: 'prendre' },
      { id: 'comparer', doc: 'quai', cmd: 'instantanes' },
      { id: 'relire', doc: 'quai', cmd: 'relire' },
      { id: 'passe', doc: 'quai', cmd: 'passe_nouvelle' }
    ]
  },
  {
    id: 'chercher', manuel: 'chercher', etapes: [
      { id: 'palette', cmd: 'aller_a' },
      { id: 'partout', cmd: 'chercher_projet' },
      { id: 'remplacer', cmd: 'remplacer_partout' }
    ]
  },
  {
    id: 'livre', manuel: 'compiler', etapes: [
      { id: 'objectif', cmd: 'objectifs' },
      { id: 'compiler', cmd: 'compiler' },
      { id: 'produire', cmd: 'compiler' }
    ]
  },
  {
    id: 'garder', manuel: 'perdre', etapes: [
      { id: 'sauvegardes', cmd: 'afficher_sauvegardes' },
      { id: 'confort', cmd: 'preferences' },
      { id: 'manuel', cmd: 'manuel' }
    ]
  }
];
export const ETAPES = CHAPITRES.flatMap(c => c.etapes.map(e => ({ ...e, chapitre: c.id })));
export const rangDe = (id: string) => Math.max(0, ETAPES.findIndex(e => e.id === id));
/** Première étape d'un chapitre qui reste à faire ; la première du chapitre si tout est fait. */
export const entree = (chapitre: string, faites: readonly string[]): string => {
  const l = CHAPITRES.find(c => c.id === chapitre)!.etapes;
  return (l.find(e => !faites.includes(e.id)) ?? l[0]).id;
};
