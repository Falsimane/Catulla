// Où se range chaque commande. Pur : ni état ni document, essayé à part (`tests/menus.test.ts`).
import { STYLES_PARA } from './schema.ts';
import type { Cle } from './textes.ts';

/** Un sous-menu. Si `nom` est aussi une commande, elle fournit elle-même ses entrées (les espaces de travail). */
export interface Groupe { nom: Cle; l: Ligne[] }
export type Ligne = Cle | '-' | Groupe;
/** Lignes qu'un menu montre au plus : au-delà, il se divise. */
export const LIGNES = 12;
const sm = (nom: Cle, ...l: Ligne[]): Groupe => ({ nom, l });

export const MENUS: [Cle, Ligne[]][] = [
  ['m_fichier', [
    'nouveau_projet', 'ouvrir_projet', '-', 'enregistrer', 'enregistrer_sous',
    sm('sm_sauvegardes', 'sauvegarder_vers', 'afficher_sauvegardes', 'restaurer_sauvegarde'), '-',
    sm('sm_importer', 'importer', 'importer_medias', '-', 'importer_scriv', 'reprendre_projet'), 'exporter',
    'modele_projet', '-', 'compiler', 'imprimer', '-', 'fermer_projet'
  ]],
  ['m_edition', [
    'annuler', 'retablir', '-', 'couper', 'copier', 'coller', 'coller_simple', 'tout', '-', 'trouver',
    'chercher_projet', 'remplacer_partout', '-',
    sm('sm_deplacer', 'para_haut', 'para_bas', 'trier_paras', '-', 'sel_deplacer', 'sel_copier'),
    sm('sm_casse', 'majuscules', 'minuscules', 'initiales', '-', 'nettoyer')
  ]],
  ['m_insertion', [
    'note', 'commenter', sm(
      'sm_lien',
      'lien',
      'lien_doc',
      'lien_retirer'
    ), '-', 'image_inserer', 'saut_scene', 'caracteres',
    'inserer_date', 'trouver_nom', '-', 'langue', 'langue_fin'
  ]],
  ['m_affichage', [
    'v_texte', 'v_liege', 'v_plan', '-', 'classeur', 'inspecteur',
    sm('sm_onglet', 'i_fiche', 'i_notes', 'instantanes', 'i_signets'), '-',
    sm('sm_volets', 'un_volet', 'diviser_cote', 'diviser_dessous', '-', 'verrouiller', 'suivre_fiche', 'cible_clic'),
    sm(
      'espaces', 'espace_ecrire', 'espace_construire', 'espace_relire', 'espace_vous', 'garder_espace', 'gerer_espaces'
    ), '-', 'focus', 'machine', 'invisibles', '-',
    sm('sm_taille', 'zoom_plus', 'zoom_moins', 'zoom_normal', '-', 'teinter', '-', 'reinitialiser')
  ]],
  ['m_aller', [
    'aller_a', '-', 'doc_prec', 'doc_suiv', 'retour', 'avance', '-', 'reveler', 'ouvrir_lien', '-',
    sm('sm_continue', 'aller_session', 'isoler', 'elargir'),
    sm('sm_ailleurs', 'autre_volet', 'ouvrir_autre', 'garder_cote', 'detacher')
  ]],
  ['m_reecrire', [
    'relire', 'ecouter', 'frequences', '-', 'colorer',
    sm(
      'sm_passe', 'passe_nouvelle', 'passe_suivante', 'passe_precedente', '-', 'passe_comparer', 'passe_effacer'
    ), '-', 'comm_suivant', 'comm_precedent', '-', 'prendre', 'prendre_nomme', 'prendre_selection', 'versions_projet'
  ]],
  ['m_projet', [
    'plan_livre', '-', 'reglages_projet', 'noms_livre', '-', 'objectifs', 'statistiques', 'historique', '-',
    sm(
      'sm_classeur', 'deplier', 'replier', 'replier_niveau', '-', 'isoler_branche', 'seuls_compiles', 'classeur_entier'
    )
  ]],
  ['m_documents', [
    'nouveau_texte', 'nouveau_dossier',
    sm('sm_creer', 'nouveau_modele', 'nouveau_haut', 'nouveau_trait', 'collection_nouvelle'), '-', 'renommer',
    sm(
      'sm_fiche', 'etiqueter', 'statuer', '-', 'choisir_icone', 'image_choisir', 'image_retirer', '-',
      'synopsis_du_texte', 'texte_du_synopsis'
    ), 'dupliquer',
    sm('sm_envoyer', 'deplacer_vers', 'copier_vers', 'envoyer_projet', 'dupliquer_seul', '-', 'trier'), '-', 'scinder',
    'fusionner',
    sm(
      'sm_grouper', 'scinder_titre', 'grouper', 'degrouper', '-', 'convertir', 'modele_enfants', 'faire_modele',
      'poser_fiches', 'signet_projet'
    ), '-', 'jeter', sm('sm_corbeille', 'restaurer', 'supprimer_def', '-', 'vider')
  ]],
  ['m_format', [
    'gras', 'italique', 'souligne', 'surligner', sm('sm_caracteres', 'barre', 'exposant', 'indice', 'capitales'), '-',
    sm('sm_styles', ...STYLES_PARA), 'styles_projet', 'style_chercher', '-', 'defaut', 'effacer'
  ]],
  ['m_aide', ['manuel', 'didacticiel', 'projet_exemple', '-', 'raccourcis', 'journal', 'a_propos']]
];
/** Commandes posées directement au premier niveau du menu. */
export const DIRECTES: Cle[] = ['preferences', 'quitter'];
/** Clic droit dans le texte. Ce qui demande un lien ou une sélection ne paraît qu'avec eux. */
export const menuTexte = (lien: boolean, selection: boolean): Ligne[] => [
  'couper', 'copier', 'coller', 'coller_simple', '-', 'gras', 'italique', 'surligner', '-', 'commenter', 'note',
  ...(lien ? ['ouvrir_lien' as const] : []), '-',
  sm(
    'sm_inserer', 'lien', 'lien_doc', ...(lien ? [
      'lien_retirer' as const
    ] : []), '-', 'image_inserer', 'saut_scene', '-', 'langue',
    'langue_fin'
  ),
  sm(
    'sm_scinder', 'scinder', 'scinder_titre',
    ...(selection ? ['-' as const, 'sel_deplacer' as const, 'sel_copier' as const] : [])
  ), sm('sm_forme', 'defaut', 'effacer')
];

/** Chaque commande d'un menu, sous-menus compris, avec les sous-menus où elle se range. */
export const rangees = (l: Ligne[], sous: Cle[] = []): [Cle, Cle[]][] => l.flatMap(x => x === '-'
  ? []
  : typeof x === 'string' ? [[x, sous] as [Cle, Cle[]]] : rangees(x.l, [...sous, x.nom]));
