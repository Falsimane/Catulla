// Toutes les commandes : une seule liste pour les menus, la barre, la palette et le clavier.
import { commande } from './attente.ts';
import { avis, boite, demander, type Entree, h } from './dom.ts';
import { cote, fermerInsp, montrerOnglet } from './inspecteur.ts';
import { appliquer, type Cible, DEFAUT, dialoguePrefs, garderPrefs, type Onglet, prefs } from './preferences.ts';
import { invoke } from './api.ts';
import { choisis, courant, ed, poste, volets } from './poste.ts';
import { jour, pied, seance, zoomer } from './pied.ts';
import * as A from './arbre.ts';
import {
  annulerOp, conteneur, dansCorbeille, dire, enfantsDe, estRacine, estTrait, fiches, lecture,
  modifier, nomDe, racines, retablirOp, S, sansTexte, temoigner
} from './etat.ts';
import {
  allerA, choisirIcone, demanderLien, nettoyerTypo, objectifs, reglagesProjet, remplacerPartout,
  statistiques
} from './dialogues.ts';
import { docDuLien, STYLES_PARA } from './schema.ts';
import { DIRECTES, type Ligne, MENUS, rangees } from './menus.ts';
import { type Cle, erreur, t } from './textes.ts';
import {
  chercherCible, copierVers, demanderParmi, deplacerVers, entreesCibles, entreesTri,
  envoyerSelection, horsDe, peutTrier, synopsisDuTexte, texteDuSynopsis
} from './gestes.ts';
import {
  choisirProjet, copier, exporter, projetExemple, fermerProjet, lancerImport, nouveauProjet, prendre, quitter,
  reprendreScriv, restaurerArchive, sauver, voirSauvegardes
} from './projets.ts';
import {
  accueil, actionsPalette, allerDoc, menuClavier, montrerClasseur, ouvrirMenu, recents,
  reglagesChanges
} from './atelier.ts';
import {
  voirMotCle, voirMot, chercher, choisi, elQ, fermerTrouver, finRecherche, ouvrirTrouver, qProjet,
  trouver
} from './trouver.ts';
import {
  allerPlan, autre, deux, diviser, planMontre, quitterPlan, retenirProjet, suivreFiche, suivreLien, verrouiller
} from './cloisons.ts';
import { commentaireSuivant, commenter, validerCommentaire } from './commentaires.ts';
import { menuSurligner, renvoyer } from './flottante.ts';
import { caracteres, entreesDate } from './insertions.ts';
import { deplacerParas, recontroler, styleCourant, trierParas } from './greffons.ts';
import {
  allerPasse, basculerPasse, comparerPasse, effacerCouleurs, nouvellePasse, passeActive
} from './revision.ts';
import { compiler } from './compiler.ts';
import { imprimer, repetitions } from './relecture.ts';
import { historique } from './historique.ts';
import {
  allerVoisin, convertir, creer, dansLaCorbeille, degrouper, dupliquer, fusionner, grouper,
  jeter, jetes, restaurer, scinder, supprimerDef, vider, voisin
} from './structurer.ts';
import { creerCollection, montrerCollection } from './collections.ts';
import {
  brancheMontree, dessinerArbre, elArbre, montrerBranche, niveauChoisi, plierTout, renommer,
  reveler, compilesMontres, montrerCompiles
} from './classeur.ts';
import { entreesValeurs } from './plan.ts';
import { choisirImage, retirerImage } from './images.ts';
import { choisirIllustration } from './illustrations.ts';
import { entreesEspaces, garderEspace, gererEspaces, ouvrirEspaces, prendreEspace } from './espaces.ts';
import { gererVersions } from './versions.ts';
import { detacher, estGarde, garder } from './acote.ts';
import { ajouterSignets } from './signets.ts';
import {
  entreesDossier, entreesModeles, faireModele, modeleDuProjet, modelesDoc, poserFiches
} from './modeles.ts';
import { palette } from './palette.ts';
import { envoyerAilleurs, reprendreAutre } from './envoi.ts';
import { ecouter, enLecture } from './ecouter.ts';
import { gererNoms, trouverNom } from './repertoire.ts';
import { chercherStyle, editerStyles, entreesStyles } from './feuille.ts';
import { ouvrirManuel } from './aide.ts';
import { presenterDidacticiel } from './didacticiel.ts';
import { TextSelection } from 'prosemirror-state';

interface Cmd {
  touche?: string;
  faire: () => unknown;
  hors?: boolean;
  coche?: () => boolean;
  ecrit?: boolean;
  off?: () => boolean;
  /** Entrées d'un second menu ; au clavier ou dans la palette, `faire` pose la question. */
  sous?: () => (Entree | '-')[]
}
/** En mode focus, l'inspecteur ne vient que si on l'appelle, posé sur la page ; il retrouve ensuite l'état qu'il avait. */
export let enFocus = false, avantFocus = false;
const annexe = () => document.body.classList.contains('annexe');
function focus(oui = !enFocus) {
  if (oui && !enFocus) {
    avantFocus = Boolean(cote.hidden);
    document.body.classList.remove('annexe');
  } else if (!oui && enFocus && cote.hidden !== avantFocus) {
    cote.hidden = avantFocus;
    prefs.inspecteurVisible = !avantFocus;
    garderPrefs();
  }
  enFocus = oui;
  document.body.classList.toggle('focus', oui);
  void appliquer();
  void invoke('plein_ecran', { oui });
  volets.forEach(v => v.ed.rafraichir());
  pied();
  poste.actif.focus();
  requestAnimationFrame(() => {
    if (poste.actif.vue === 'texte') {
      if (prefs.machine || oui) ed().centrer(); else ed().vue.dispatch(ed().vue.state.tr.scrollIntoView());
    }
  });
}
const lierDoc = async () => {
  const e = ed(),
    l = A.aplatir(S.arbre).map(x => x.id).filter(i => !estRacine(i) && !estTrait(i) && !dansCorbeille(i)),
    i = await allerA(l, 'lien_doc');
  if (i) e.lier('catulla:' + i, nomDe(i)[0]);
};
export const lien = async () => {
  if (docDuLien(sousCurseur())) return lierDoc();
  const e = ed(), r = await demanderLien(e.lien().href);
  if (r !== undefined) e.lier(r);
}, texteSeul = { off: () => poste.actif?.vue !== 'texte' }, sousCurseur = () => ed().lien().href;
export const poserTexte = (c: string) => ed().inserer(c), choixDuTexte = () => {
  const s = ed().vue.state;
  return s.doc.textBetween(s.selection.from, s.selection.to, ' ');
}, sansSelection = () => poste.actif?.vue !== 'texte' || ed().vue.state.selection.empty;
/** Éléments choisis que l'on peut classer, puis ceux que l'on peut déplacer. */
const classables = () => choisis().filter(i => fiches.has(i) && !estRacine(i) && !estTrait(i) && !dansCorbeille(i)),
  mobiles = () => choisis().filter(i => fiches.has(i) && !estRacine(i)), sansFiche = () => !classables().length;
const imagees = () => classables().filter(i => fiches.get(i)!.genre !== 'media');
/** Une commande qui demande un document : par un second menu, ou par une recherche au clavier. */
const versUn = (
  cle: Cle,
  quels: () => string[],
  faire: (l: string[], i: string) => Promise<void>
): Pick<Cmd, 'faire' | 'sous'> => {
  const va = () => { const l = quels(); return [cle, horsDe(l), (i: string) => void faire(l, i)] as const; };
  return { faire: () => chercherCible(...va()), sous: () => entreesCibles(...va()) };
};
const passageVers = (cle: Cle, couper: boolean): Pick<Cmd, 'faire' | 'sous'> => {
  const va = () => {
    const e = ed();
    return [
      cle,
      (i: string) => !sansTexte(i) && !estRacine(i) && !e.ids.includes(i),
      (i: string) => void envoyerSelection(e, i, couper)
    ] as const;
  };
  return { faire: () => chercherCible(...va()), sous: () => entreesCibles(...va()) };
};
const entreesCible = (): Entree[] => (['actif', 'autre', 'premier', 'second', 'aucun'] as Cible[]).map(c => ({
  nom: t(`ci_${c}`), coche: prefs.cible === c, faire: () => {
    prefs.cible = c;
    garderPrefs();
  }
}));
export const C: Partial<Record<Cle, Cmd>> = {
  nouveau_projet: { touche: 'Ctrl+Maj+N', faire: nouveauProjet, hors: true },
  ouvrir_projet: { touche: 'Ctrl+O', faire: choisirProjet, hors: true },
  importer_scriv: { faire: reprendreScriv, hors: true },
  restaurer_sauvegarde: { faire: () => restaurerArchive(null), hors: true },
  projet_exemple: { faire: projetExemple, hors: true },
  reprendre_projet: { faire: reprendreAutre, ecrit: true },
  enregistrer: { touche: 'Ctrl+S', faire: sauver },
  enregistrer_sous: { touche: 'Ctrl+Maj+S', faire: () => copier(true) },
  sauvegarder_vers: { faire: () => copier(false) },
  afficher_sauvegardes: { faire: voirSauvegardes },
  importer: { touche: 'Ctrl+Alt+O', faire: () => lancerImport(false), ecrit: true },
  importer_medias: { faire: () => lancerImport(true), ecrit: true },
  exporter: { faire: exporter },
  fermer_projet: { touche: 'Ctrl+W', faire: async () => { if (await fermerProjet()) await accueil(); } },
  preferences: { touche: 'Ctrl+,', faire: () => dialoguePrefs(reglagesChanges), hors: true },
  quitter: { touche: 'Ctrl+Q', faire: quitter, hors: true },
  annuler: { touche: 'Ctrl+Z', faire: () => S.contexte === 'texte' ? ed().annuler() : annulerOp() },
  retablir: { touche: 'Ctrl+Y', faire: () => S.contexte === 'texte' ? ed().retablir() : retablirOp() },
  couper: { touche: 'Ctrl+X', faire: () => presse('Cut') },
  copier: { touche: 'Ctrl+C', faire: () => presse('Copy') },
  coller: { touche: 'Ctrl+V', faire: () => presse('Paste') },
  coller_simple: { touche: 'Ctrl+Maj+V', faire: () => presse('PasteAsPlainText') },
  tout: { touche: 'Ctrl+A', faire: () => presse('SelectAll') },
  trouver: {
    touche: 'Ctrl+F', off: () => poste.actif?.vue === 'media', faire: () => {
      if (poste.actif.vue === 'graphe') return poste.actif.graphe.chercher();
      if (poste.actif.vue !== 'texte') { poste.actif.affichage.viser(); return; }
      ouvrirTrouver();
    }
  },
  remplacer_partout: {
    touche: 'Ctrl+Maj+R',
    faire: () => remplacerPartout(choisis(), poste.actif.vue === 'texte' ? choisi(ed().vue.state) : ''),
    ecrit: true
  },
  chercher_projet: {
    touche: 'Ctrl+Maj+F', faire: () => {
      montrerClasseur(true);
      elQ.hidden = false;
      qProjet.focus();
      qProjet.select();
    }
  },
  nettoyer: { faire: () => nettoyerTypo(choisis()), ecrit: true },
  majuscules: { ...texteSeul, faire: () => ed().casse(x => x.toLocaleUpperCase('fr')), ecrit: true },
  minuscules: { ...texteSeul, faire: () => ed().casse(x => x.toLocaleLowerCase('fr')), ecrit: true },
  initiales: {
    ...texteSeul,
    faire: () => ed().casse((x, d) => x.toLocaleLowerCase('fr').replace(
      /[\p{L}\p{N}]+/gu,
      (m, i: number) => i || d ? m[0].toLocaleUpperCase('fr') + m.slice(1) : m
    )),
    ecrit: true
  },
  note: { touche: 'Ctrl+Alt+F', ...texteSeul, faire: () => ed().note(), ecrit: true },
  lien: { touche: 'Ctrl+K', ...texteSeul, faire: lien, ecrit: true },
  lien_doc: { touche: 'Ctrl+Alt+L', ...texteSeul, faire: lierDoc, ecrit: true },
  lien_retirer: {
    off: () => poste.actif?.vue !== 'texte' || !sousCurseur(),
    faire: () => ed().lier(null),
    ecrit: true
  },
  ouvrir_lien: { off: () => poste.actif?.vue !== 'texte' || !sousCurseur(), faire: () => suivreLien(sousCurseur()) },
  commenter: { touche: 'Ctrl+Alt+C', ...texteSeul, faire: () => commenter(ed().vue), ecrit: true },
  comm_suivant: {
    touche: 'F8', ...texteSeul, faire: () => {
      if (!commentaireSuivant(ed().vue)) avis(t('aucun_commentaire'));
    }
  },
  comm_precedent: {
    touche: 'Maj+F8', ...texteSeul, faire: () => {
      if (!commentaireSuivant(ed().vue, -1)) avis(t('aucun_commentaire'));
    }
  },
  surligner: {
    touche: 'Ctrl+Maj+L', ...texteSeul, faire: () => {
      if (ed().vue.state.selection.empty) avis(t('surligner_choisir')); else menuSurligner();
    }, ecrit: true
  },
  image_inserer: {
    ...texteSeul, ecrit: true, faire: async () => {
      const e = ed();
      try { const x = await choisirIllustration(); if (x) e.image(x); } catch (x) { avis(erreur(x)); }
    }
  },
  saut_scene: { touche: 'Ctrl+Maj+H', ...texteSeul, faire: () => ed().separateur(), ecrit: true },
  caracteres: { touche: 'Ctrl+Alt+S', ...texteSeul, faire: () => caracteres(poserTexte), ecrit: true },
  inserer_date: {
    ...texteSeul,
    faire: () => demanderParmi('inserer_date', entreesDate(poserTexte)),
    sous: () => entreesDate(poserTexte),
    ecrit: true
  },
  trouver_nom: { faire: () => trouverNom(poste.actif.vue === 'texte' && !lecture() ? poserTexte : null) },
  noms_livre: { faire: () => gererNoms(poste.actif.vue === 'texte' ? choixDuTexte() : '') },
  langue_fin: { ...texteSeul, faire: () => { ed().langue(null); recontroler(ed().vue); }, ecrit: true },
  langue: {
    ...texteSeul, ecrit: true, faire: async () => {
      let c = 'en';
      const s = h('select', {
        onchange: () => {
          c = s.value;
        }
      }, ...([
        ['en', 'anglais'], ['de', 'allemand'], ['es', 'espagnol'], ['it', 'italien'], ['la', 'latin'],
        ['und', 'autre']
      ] as [string, Cle][]).map(([a, b]) => h('option', {
        value: a
      }, t(b))));
      if (await boite(t('p_nom_langue'), [
        s
      ], [{ cle: 'annuler_dialogue', valeur: () => false }, { cle: 'valider', valeur: () => true, fort: true }])) {
        ed().langue(c);
        recontroler(ed().vue);
      }
    }
  },
  v_texte: { touche: 'Ctrl+1', faire: () => poste.actif.regarder('texte'), coche: () => poste.actif.vue === 'texte' },
  v_liege: { touche: 'Ctrl+2', faire: () => poste.actif.regarder('liege'), coche: () => poste.actif.vue === 'liege' },
  v_plan: { touche: 'Ctrl+3', faire: () => poste.actif.regarder('plan'), coche: () => poste.actif.vue === 'plan' },
  plan_livre: {
    touche: 'Ctrl+Maj+B',
    faire: () => planMontre() ? quitterPlan() : allerPlan(),
    coche: () => !!planMontre()
  },
  diviser_cote: { touche: 'Ctrl+Alt+V', faire: () => diviser('cote'), coche: () => prefs.division === 'cote' },
  diviser_dessous: { touche: 'Ctrl+Alt+H', faire: () => diviser('dessous'), coche: () => prefs.division === 'dessous' },
  un_volet: { touche: 'Ctrl+Alt+U', faire: () => diviser('non'), coche: () => prefs.division === 'non' },
  autre_volet: { touche: 'F6', faire: () => autre().focus(), off: () => prefs.division === 'non' },
  classeur: {
    touche: 'Ctrl+Alt+B',
    faire: () => {
      if (!planMontre()) { montrerClasseur(!prefs.classeurVisible); return; }
      montrerClasseur(true);
      return quitterPlan();
    },
    coche: () => prefs.classeurVisible
  },
  inspecteur: {
    touche: 'Ctrl+Maj+I', faire: () => {
      if (cote.hidden || (enFocus && !annexe())) montrerOnglet(prefs.onglet, false, enFocus); else {
        fermerInsp();
        if (enFocus) poste.actif.focus();
      }
    }, coche: () => !cote.hidden && (!enFocus || annexe())
  },
  i_fiche: { touche: 'Alt+1', faire: () => montrerOnglet('fiche') },
  i_notes: { touche: 'Alt+2', faire: () => montrerOnglet('notes') },
  instantanes: { touche: 'Alt+3', faire: () => montrerOnglet('instantanes' as Onglet, true) },
  i_signets: { touche: 'Alt+4', faire: () => montrerOnglet('signets', true) },
  verrouiller: { off: () => !deux(), faire: () => verrouiller(poste.actif), coche: () => !!poste.actif?.verrou },
  suivre_fiche: {
    off: () => !deux() || (poste.actif.vue !== 'liege' && poste.actif.vue !== 'plan'), faire: () => {
      poste.actif.prefs.suivi = !poste.actif.prefs.suivi;
      garderPrefs();
      poste.actif.dessiner();
      suivreFiche();
    }, coche: () => !!poste.actif?.prefs.suivi
  },
  cible_clic: { faire: () => demanderParmi('cible_clic', entreesCible()), sous: () => entreesCible() },
  relire: {
    touche: 'F7',
    ...texteSeul,
    faire: () => poste.actif.relire.basculer(),
    coche: () => !!poste.actif?.relire.aspect
  },
  ecouter: {
    touche: 'Maj+F7',
    off: () => poste.actif?.vue !== 'texte' && !enLecture(),
    faire: () => ecouter(ed().vue, poste.actif.zone, poste.actif.tete),
    coche: enLecture
  },
  colorer: { faire: basculerPasse, coche: () => !!passeActive(), ecrit: true },
  passe_nouvelle: { faire: nouvellePasse, ecrit: true },
  passe_suivante: { touche: 'F9', faire: () => allerPasse(1) },
  passe_precedente: { touche: 'Maj+F9', faire: () => allerPasse(-1) },
  passe_comparer: { faire: comparerPasse },
  passe_effacer: { faire: effacerCouleurs, ecrit: true },
  focus: { touche: 'F11', faire: () => focus() },
  machine: {
    touche: 'Ctrl+Alt+T', faire: () => {
      prefs.machine = !prefs.machine;
      garderPrefs();
      if (prefs.machine && poste.actif.vue === 'texte') ed().centrer();
    }, coche: () => prefs.machine
  },
  invisibles: {
    touche: 'Ctrl+Alt+I', faire: () => {
      prefs.invisibles = !prefs.invisibles;
      garderPrefs();
      volets.forEach(v => v.ed.rafraichir());
    }, coche: () => prefs.invisibles
  },
  zoom_plus: { touche: 'Ctrl++', faire: () => zoomer(1) },
  zoom_moins: { touche: 'Ctrl+-', faire: () => zoomer(-1) },
  zoom_normal: { touche: 'Ctrl+0', faire: () => zoomer(0) },
  reinitialiser: {
    faire: () => {
      const { zoom, police, taille, largeur, interligne, classeur, theme, machine, invisibles, inspecteur, ratio, colonnes, volets: vs } = structuredClone(
        DEFAUT
      );
      Object.assign(prefs, {
        zoom,
        police,
        taille,
        largeur,
        interligne,
        classeur,
        theme,
        machine,
        invisibles,
        inspecteur,
        ratio,
        colonnes
      });
      vs.forEach((v, i) => Object.assign(prefs.volets[i], v));
      montrerClasseur(true);
      fermerInsp();
      diviser('non');
      if (enFocus) focus(false);
      void appliquer();
      volets.forEach(v => { v.mesurer(); v.ed.rafraichir(); void v.montrer(); });
      garderPrefs();
      pied();
      avis(t('reinitialise'));
    }
  },
  compiler: { touche: 'Ctrl+E', faire: () => compiler(S.contexte === 'texte' ? poste.actif.sel : choisis()) },
  imprimer: {
    touche: 'Ctrl+Alt+P',
    faire: () => imprimer(courant(), S.contexte === 'texte' ? poste.actif.sel : choisis())
  },
  reglages_projet: { faire: () => reglagesProjet('projet', voirMotCle) },
  objectifs: { touche: 'Ctrl+Maj+T', faire: () => objectifs(jour(), seance()) },
  statistiques: { faire: () => statistiques(choisis()) },
  frequences: { faire: () => repetitions(S.contexte === 'texte' ? poste.actif.sel : choisis(), voirMot) },
  historique: { faire: () => historique(jour()) },
  nouveau_texte: { touche: 'Ctrl+N', faire: () => creer('texte'), ecrit: true },
  nouveau_dossier: { touche: 'Ctrl+Alt+N', faire: () => creer('dossier'), ecrit: true },
  nouveau_haut: { faire: () => creer('dossier', true), ecrit: true },
  renommer: {
    touche: 'F2', faire: () => {
      if (S.contexte === 'vue' && poste.actif.ordre().includes(S.ancre)) poste.actif.editerTitre(S.ancre); else {
        const i = S.contexte === 'texte' ? courant() : S.ancre;
        finRecherche();
        montrerCollection('');
        renommer(i);
      }
    }, ecrit: true
  },
  choisir_icone: { faire: () => choisirIcone(choisis().filter(i => !estRacine(i))), ecrit: true },
  convertir: { faire: convertir, ecrit: true },
  dupliquer: { touche: 'Ctrl+D', faire: () => dupliquer(true), ecrit: true },
  dupliquer_seul: { faire: () => dupliquer(false), ecrit: true },
  grouper: { touche: 'Ctrl+Alt+G', faire: grouper, ecrit: true },
  degrouper: { faire: degrouper, ecrit: true },
  etiqueter: {
    off: sansFiche,
    faire: () => demanderParmi('etiqueter', entreesValeurs('etiquettes', 'etiquette', classables())),
    sous: () => entreesValeurs('etiquettes', 'etiquette', classables()),
    ecrit: true
  },
  statuer: {
    off: sansFiche,
    faire: () => demanderParmi('statuer', entreesValeurs('statuts', 'statut', classables())),
    sous: () => entreesValeurs('statuts', 'statut', classables()),
    ecrit: true
  },
  trier: {
    off: () => !peutTrier(choisis()),
    faire: () => demanderParmi('trier', entreesTri(choisis())),
    sous: () => entreesTri(choisis()),
    ecrit: true
  },
  deplacer_vers: { off: () => !mobiles().length, ...versUn('deplacer_vers', mobiles, deplacerVers), ecrit: true },
  copier_vers: { off: () => !mobiles().length, ...versUn('copier_vers', mobiles, copierVers), ecrit: true },
  envoyer_projet: { off: () => !mobiles().length, faire: () => envoyerAilleurs(mobiles()) },
  sel_deplacer: { off: sansSelection, ...passageVers('sel_deplacer', true), ecrit: true },
  sel_copier: { off: sansSelection, ...passageVers('sel_copier', false), ecrit: true },
  synopsis_du_texte: {
    off: () => !choisis().some(i => fiches.has(i) && !sansTexte(i)),
    faire: () => synopsisDuTexte(
      choisis(),
      S.contexte === 'texte' && poste.actif.vue === 'texte' ? choixDuTexte() : ''
    ),
    ecrit: true
  },
  texte_du_synopsis: {
    off: () => !choisis().some(i => fiches.get(i)?.synopsis.trim() && !sansTexte(i)),
    faire: () => texteDuSynopsis(choisis()),
    ecrit: true
  },
  image_choisir: { off: () => !imagees().length, faire: () => choisirImage(imagees()), ecrit: true },
  image_retirer: {
    off: () => !classables().some(i => fiches.get(i)!.image),
    faire: () => retirerImage(classables()),
    ecrit: true
  },
  espaces: { faire: ouvrirEspaces, sous: entreesEspaces },
  espace_ecrire: { touche: 'Maj+F1', faire: () => prendreEspace(0) },
  espace_construire: { touche: 'Maj+F2', faire: () => prendreEspace(1) },
  espace_relire: { touche: 'Maj+F3', faire: () => prendreEspace(2) },
  espace_vous: { touche: 'Maj+F4', off: () => !prefs.espaces.length, faire: () => prendreEspace(3) },
  garder_espace: { faire: garderEspace },
  gerer_espaces: { off: () => !prefs.espaces.length, faire: gererEspaces },
  versions_projet: { off: () => !S.P, faire: gererVersions },
  garder_cote: {
    off: () => !classables().length,
    faire: () => garder(classables()),
    coche: () => classables().length > 0 && classables().every(estGarde)
  },
  detacher: { off: () => classables().length !== 1, faire: () => detacher(classables()[0]) },
  signet_projet: {
    off: () => !classables().length,
    faire: () => ajouterSignets('projet', '', classables().map(i => ({ genre: 'doc' as const, cible: i }))),
    ecrit: true
  },
  isoler_branche: {
    off: () => {
      const l = choisis();
      return l.length !== 1 || !enfantsDe(l[0]).length || l[0] === brancheMontree();
    },
    faire: () => {
      const i = choisis()[0];
      finRecherche();
      montrerCollection('');
      montrerClasseur(true);
      montrerBranche(i);
      elArbre.focus();
    }
  },
  classeur_entier: {
    off: () => !brancheMontree() && !compilesMontres(), faire: () => {
      montrerCompiles(false);
      montrerBranche('');
      elArbre.focus();
    }
  },
  seuls_compiles: {
    faire: () => {
      finRecherche();
      montrerCollection('');
      montrerClasseur(true);
      montrerCompiles(!compilesMontres());
    }, coche: compilesMontres
  },
  collection_nouvelle: {
    faire: () => creerCollection(choisis().filter(i => !estRacine(i) && !estTrait(i) && !dansCorbeille(i))),
    ecrit: true
  },
  nouveau_modele: {
    touche: 'Ctrl+Alt+M', faire: async () => {
      const l = modelesDoc();
      if (!l.length) {
        avis(t('mo_aucun_aide'), 7000, { nom: t('poser_fiches'), faire: () => void poserFiches() });
        return;
      }
      const i = await allerA(l, 'nouveau_modele');
      if (i) await creer('texte', false, i);
    }, sous: () => entreesModeles({ creer: m => void creer('texte', false, m), lancer, entree: entreeDe }), ecrit: true
  },
  nouveau_trait: { faire: () => creer('separateur'), ecrit: true },
  faire_modele: { faire: () => faireModele(choisis()), ecrit: true },
  poser_fiches: { faire: poserFiches, ecrit: true },
  modele_enfants: {
    off: () => !choisis().some(i => conteneur(i) && i !== racines().corbeille && i !== racines().modeles),
    faire: async () => {
      const l = choisis().filter(conteneur),
        v = modelesDoc(),
        s = h('select', {
          name: 'modele'
        }, h('option', { value: '' }, t('aucun')), ...v.map(i => h('option', { value: i }, nomDe(i)[0])));
      s.value = fiches.get(l[0])?.modeleEnfants ?? '';
      if (await boite(t('modele_enfants'), [
        s,
        h('p', { class: 'note' }, t('modele_enfants_aide'))
      ], [{ cle: 'annuler_dialogue', valeur: () => false }, { cle: 'valider', valeur: () => true, fort: true }]))
        await modifier(l, () => ({ modeleEnfants: s.value || null }), 'modeleEnfants');
    }, sous: () => entreesDossier(choisis()), ecrit: true
  },
  modele_projet: { faire: modeleDuProjet },
  teinter: {
    faire: () => {
      prefs.teinter = !prefs.teinter;
      garderPrefs();
      dessinerArbre();
    }, coche: () => prefs.teinter
  },
  para_haut: { touche: 'Alt+↑', ...texteSeul, faire: () => ed().faire(deplacerParas(-1)), ecrit: true },
  para_bas: { touche: 'Alt+↓', ...texteSeul, faire: () => ed().faire(deplacerParas(1)), ecrit: true },
  trier_paras: {
    ...texteSeul, faire: () => {
      if (!trierParas(ed().vue.state)) avis(t('trier_ou')); else ed().faire(trierParas);
    }, ecrit: true
  },
  scinder: { touche: 'Ctrl+Maj+K', ...texteSeul, faire: () => scinder(false), ecrit: true },
  scinder_titre: { touche: 'Ctrl+Alt+K', ...texteSeul, faire: () => scinder(true), ecrit: true },
  fusionner: { touche: 'Ctrl+Maj+M', faire: fusionner, ecrit: true },
  jeter: { touche: 'Suppr', faire: jeter, ecrit: true },
  restaurer: { off: () => !jetes().length, faire: restaurer, ecrit: true },
  supprimer_def: { off: () => !jetes().length, faire: supprimerDef, ecrit: true },
  vider: { off: () => !dansLaCorbeille(), faire: vider, ecrit: true },
  deplier: { faire: () => plierTout(99) },
  replier: { faire: () => plierTout(0) },
  replier_niveau: { faire: () => plierTout(niveauChoisi()) },
  prendre: { touche: 'Ctrl+5', faire: () => prendre(), ecrit: true },
  prendre_nomme: {
    touche: 'Ctrl+Maj+5', faire: async () => {
      const c = courant(), n = await demander(t('nom_instantane'));
      if (n != null) await prendre(n, [c]);
    }, ecrit: true
  },
  prendre_selection: {
    faire: async () => {
      const l = [
        ...new Set(choisis().flatMap(i => A.descendants(A.trouver(S.arbre, i)!)))
      ].filter(i => !sansTexte(i) && !estRacine(i)),
        n = await demander(`${t('nom_instantane')} (${t('n_documents', { n: l.length })})`);
      if (n != null) await prendre(n, l);
    }, ecrit: true
  },
  aller_a: {
    touche: 'Ctrl+P', faire: () => palette({
      recents, actions: actionsPalette, ouvrir: (i, a, mot) => void allerDoc(i, a, mot), tout: q => {
        montrerClasseur(true);
        qProjet.value = q;
        void chercher();
        qProjet.focus();
      }
    })
  },
  aller_session: {
    touche: 'Ctrl+G', off: () => poste.actif?.vue !== 'texte' || ed().ids.length < 2, faire: async () => {
      const i = await allerA(ed().ids, 'aller_session');
      if (i) { ed().aller({ doc: i, pos: 1 }); poste.actif.focus(); }
    }
  },
  isoler: {
    touche: 'Ctrl+Alt+J', off: () => poste.actif?.vue !== 'texte' || ed().ids.length < 2, faire: async () => {
      const c = ed().curseur();
      await poste.actif.ouvrir(poste.actif.sel, { isole: [c.doc], curseur: c });
      poste.actif.focus();
    }
  },
  elargir: {
    touche: 'Ctrl+Alt+E', off: () => !poste.actif?.isole, faire: async () => {
      const c = ed().curseur();
      await poste.actif.ouvrir(poste.actif.sel, { curseur: c });
      poste.actif.focus();
    }
  },
  doc_prec: { touche: 'Ctrl+PgPréc', faire: () => allerVoisin(-1), off: () => !voisin(courant(), -1) },
  doc_suiv: { touche: 'Ctrl+PgSuiv', faire: () => allerVoisin(1), off: () => !voisin(courant(), 1) },
  retour: { touche: 'Alt+←', faire: () => poste.actif.naviguer(-1), off: () => !poste.actif?.passe.length },
  avance: { touche: 'Alt+→', faire: () => poste.actif.naviguer(1), off: () => !poste.actif?.futur.length },
  reveler: {
    touche: 'Ctrl+Alt+R', faire: () => {
      finRecherche();
      montrerCollection('');
      montrerClasseur(true);
      reveler(courant());
      elArbre.focus();
    }
  },
  ouvrir_autre: {
    touche: 'Ctrl+Alt+A', faire: async () => {
      const l = choisis();
      if (prefs.division === 'non') diviser('cote');
      const v = autre();
      await v.ouvrir(l);
      dire('courant');
      retenirProjet();
    }
  },
  gras: { touche: 'Ctrl+B', ...texteSeul, faire: () => ed().marque('gras'), ecrit: true },
  italique: { touche: 'Ctrl+I', ...texteSeul, faire: () => ed().marque('italique'), ecrit: true },
  souligne: { touche: 'Ctrl+U', ...texteSeul, faire: () => ed().marque('souligne'), ecrit: true },
  ...Object.fromEntries((['barre', 'exposant', 'indice', 'capitales'] as const).map(m => [
    m,
    { ...texteSeul, faire: () => ed().marque(m), ecrit: true }
  ])),
  effacer: { touche: 'Ctrl+Maj+E', ...texteSeul, faire: () => ed().effacer(), ecrit: true },
  defaut: { touche: 'Ctrl+Maj+D', ...texteSeul, faire: () => ed().defaut(), ecrit: true },
  ...Object.fromEntries(STYLES_PARA.map((s, i) => [
    s,
    { touche: `Ctrl+Alt+${i}`, ...texteSeul, faire: () => ed().style(s), ecrit: true }
  ])),
  styles_projet: {
    faire: () => editerStyles(poste.actif.vue === 'texte' ? styleCourant(ed().vue.state) ?? '' : ''),
    ecrit: true
  },
  style_chercher: {
    faire: () => chercherStyle({
      courant,
      aller: allerPassage
    }, poste.actif.vue === 'texte' ? styleCourant(ed().vue.state) ?? '' : '')
  },
  manuel: { touche: 'F1', faire: () => ouvrirManuel(), hors: true },
  didacticiel: { faire: () => presenterDidacticiel(), hors: true },
  raccourcis: { touche: 'Ctrl+F1', faire: raccourcis, hors: true },
  journal: {
    hors: true, faire: async () => {
      const chemin = await invoke<string | null>('journal');
      if (chemin) await invoke('ouvrir_fichier', { chemin }); else avis(t('journal_vide'));
    }
  },
  a_propos: {
    faire: () => boite('Catulla', [
      h('p', {}, t('a_propos_texte', { v: version }))
    ], [{ cle: 'fermer', valeur: () => null, fort: true }]),
    hors: true
  },
};
/** Entrées d'un menu, sous-menus compris ; les styles du projet suivent ceux de Catulla. */
export const entreesMenu = (l: Ligne[]): (Entree | '-')[] => l.flatMap((x): (Entree | '-')[] => {
  if (x === '-') return [x];
  if (typeof x !== 'string') {
    if (C[x.nom]) return [entreeDe(x.nom)];
    // Rien à y faire ici : le sous-menu se voit, mais ne s'ouvre pas.
    return entreesMenu(x.l).some(e => e !== '-' && !e.off)
      ? [{ nom: t(x.nom), faire() { }, sous: () => entreesMenu(x.l) }]
      : [{ nom: t(x.nom), faire() { }, off: true }];
  }
  return x === 'code' && S.P ? [
    entreeDe(x),
    ...entreesStyles(ed(), poste.actif.vue !== 'texte' || lecture()).map(e => e === '-' ? e : {
      ...e,
      coche: undefined
    })
  ] : [entreeDe(x)];
});
/** Toutes les commandes, avec le menu où chacune se range. Celle qui ouvre un sous-menu y figure aussi. */
export const commandesRangees = (): [Cle, string][] => [
  ...MENUS.flatMap(([m, l]) => rangees(l).map(([c, sous]): [Cle, string] => [
    c,
    [m, ...sous].map(x => t(x)).join(' › ')
  ])),
  ['espaces', t('m_affichage')],
  ...DIRECTES.map((c): [Cle, string] => [c, t('m_general')])
];
/** Mène à un passage et le choisit. Celui d'une note de travail s'ouvre dans l'inspecteur. */
async function allerPassage(i: string, pos: number, fin: number, notes: boolean) {
  await allerDoc(i, false, '');
  if (notes) { montrerOnglet('fiche'); return; }
  if (poste.actif.vue !== 'texte') { await poste.actif.regarder('texte'); }
  const e = ed();
  e.aller({ doc: i, pos });
  const v = e.vue, d = v.state.selection.from;
  v.dispatch(v.state.tr.setSelection(TextSelection.create(
    v.state.doc,
    d,
    Math.min(d + fin - pos, v.state.doc.content.size)
  )).scrollIntoView());
  v.focus();
}
let version = '';
export const poserVersion = (v: string) => { version = v; };
async function raccourcis() {
  await boite(t('raccourcis'), ([
    ...MENUS.map(([m, l]) => [m, rangees(l).map(x => x[0])]),
    ['m_general', DIRECTES]
  ] as [Cle, Cle[]][]).map(([m, l]) => h(
    'fieldset',
    {},
    h('legend', {}, t(m)),
    ...l.filter(c => !!C[c]?.touche).map(c => h('div', {
      class: 'champ'
    }, h('span', {}, t(c).replace('…', '')), h('kbd', {}, C[c]!.touche!)))
  )), [
    { cle: 'fermer', valeur: () => null, fort: true }
  ], 'large');
}
const presse = (commande: string) => {
  if (S.contexte === 'texte') ed().vue.focus();
  void invoke('edition', { commande });
};
export const permis = (x: Cmd) => (S.P || x.hors) && !(x.ecrit && lecture()) && !(S.P && x.off?.());
/** Commandes qui montrent le classeur, l'inspecteur ou un autre volet : depuis le plan, elles ouvrent d'abord la scène choisie. */
const HORS_PLAN = new Set<Cle>([
  'inspecteur', 'i_fiche', 'i_notes', 'instantanes', 'i_signets', 'diviser_cote', 'diviser_dessous', 'un_volet', 'autre_volet',
  'ouvrir_autre', 'garder_cote', 'focus', 'espaces', 'espace_ecrire', 'espace_construire', 'espace_relire', 'espace_vous',
  'garder_espace', 'reveler', 'chercher_projet', 'isoler_branche', 'classeur_entier', 'seuls_compiles', 'deplier', 'replier',
  'replier_niveau', 'collection_nouvelle', 'nouveau_dossier', 'nouveau_haut', 'nouveau_trait', 'nouveau_modele', 'grouper',
  'degrouper', 'reinitialiser'
]);
export const lancer = (c: string) => {
  const x = C[c as Cle];
  validerCommentaire();
  if (!x || !permis(x)) return;
  temoigner(c);
  void commande(async () => {
    if (HORS_PLAN.has(c as Cle) && planMontre()) await quitterPlan(true);
    return x.faire();
  }).catch(e => avis(erreur(e), 8000));
};
export const entreeDe = (c: string): Entree => {
  const x = C[c as Cle]!;
  return {
    nom: t(c as Cle),
    touche: x.touche,
    faire: () => lancer(c),
    off: !permis(x),
    ...(x.coche && S.P ? { coche: x.coche() } : {}),
    ...(x.sous && permis(x) ? { sous: x.sous } : {})
  };
};
const FLECHES: Record<string, string> = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  PageUp: 'PgPréc',
  PageDown: 'PgSuiv',
  Delete: 'Suppr',
  '=': '+'
};
export const nomTouche = (e: KeyboardEvent) => {
  let k = FLECHES[e.key] ?? e.key;
  if (/^Digit\d$/.test(e.code) && (k !== '-' || e.altKey)) k = e.code[5]; else if (k.length === 1) k = k.toUpperCase();
  return (e.ctrlKey || e.metaKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey && ![
    '+', '-'
  ].includes(k) ? 'Maj+' : '') + k;
};
const clavier = new Map(Object.entries(C).filter(([c, x]) => x!.touche && ![
  'annuler', 'retablir', 'couper', 'copier', 'coller', 'coller_simple', 'tout', 'jeter', 'gras',
  'italique', 'souligne', 'para_haut', 'para_bas'
].includes(c)).map(([c, x]) => [
  x!.touche!,
  c
]));
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return;
  const altgr = e.getModifierState?.('AltGraph');
  const c = altgr ? undefined : clavier.get(nomTouche(e));
  if (c) {
    e.preventDefault();
    e.stopPropagation();
    lancer(c);
  } else if (nomTouche(e) === 'Ctrl+H') {
    e.preventDefault();
    if (S.P && poste.actif?.vue === 'texte') ouvrirTrouver(true);
  } else if (e.key === 'F10' && !e.shiftKey) {
    e.preventDefault();
    e.stopPropagation();
    ouvrirMenu();
  } else if (e.key === 'Escape'
    && !document.querySelector('.menu')
    && renvoyer()) e.stopPropagation(); else if (e.key === 'Escape'
      && !trouver.hidden
      && ed().vue.hasFocus()
      && !document.querySelector('.menu')) fermerTrouver(); else if (e.key === 'Escape'
        && enFocus
        && !document.querySelector('.menu,#bulle')) focus(false); else if (e.key === 'ContextMenu'
          || (e.key === 'F10' && e.shiftKey)) {
    e.preventDefault();
    menuClavier();
  } else if (e.ctrlKey && ['r', 'j'].includes(e.key.toLowerCase())) e.preventDefault();
}, true);
