// Point d'entrée : écoute la fenêtre, branche les vues les unes aux autres, ouvre le projet.
import { docDuLien } from './schema.ts';
import { erreur, t } from './textes.ts';
import {
  aEcrire, annulerOp, dire, enFile, enregistrer, fiches, lecture, modifier, nomDe, noter, operer,
  poser, S, sales
} from './etat.ts';
import { type Complet, type Fiche, invoke } from './api.ts';
import { imposer, vivants } from './etats.ts';
import { avis } from './dom.ts';
import { validerCommentaire } from './commentaires.ts';
import { viderHistorique } from './historique.ts';
import { courant, ed, poste, volets } from './poste.ts';
import { appliquer, chargerPrefs, garderPrefs, prefs, suivreBureau } from './preferences.ts';
import { brancherListes } from './plan.ts';
import { importer, nettoyerTypo, objectifDoc, reglagesProjet } from './dialogues.ts';
import { C, entreeDe, lancer, nomTouche, poserVersion } from './commandes.ts';
import { DIRECTES, MENUS, rangees } from './menus.ts';
import { brancherEspaces } from './espaces.ts';
import {
  autre, disposer, disposition, diviser, hoteEditeur, hoteVolet, ouvrirDuClasseur, retenirProjet,
  suivreLien
} from './cloisons.ts';
import { brancherVersions } from './versions.ts';
import { brancherClasseur, choisir, reveler } from './classeur.ts';
import { brancherCollections, entreesDocs } from './collections.ts';
import { voirMotCle, accorder, chercher, poserRecherche, q1, q2, qProjet } from './trouver.ts';
import { brancherInspecteur, cote, montrerOnglet, reglerProjet } from './inspecteur.ts';
import { accueil, allerDoc } from './atelier.ts';
import { brancherAcote } from './acote.ts';
import { brancherRevision } from './revision.ts';
import { brancherBarre } from './flottante.ts';
import { Volet } from './volet.ts';
import { ouvrirProjet, prendre, quitter, sauvegarderEnMarche } from './projets.ts';
import * as A from './arbre.ts';
import { ouvrir } from './structurer.ts';
import { compiler } from './compiler.ts';
import { seance } from './pied.ts';
import { imprevu, imprevus, surveiller } from './incidents.ts';

// Infobulle d'un lien interne : le nom actuel du document. Posée sur la zone, hors du texte que ProseMirror surveille.
addEventListener('mouseover', e => {
  const x = e.target as Element, z = x.closest?.<HTMLElement>('.zone');
  if (!z) return;
  const d = docDuLien(x.closest('a[href]')?.getAttribute('href')),
    n = d ? t('lien_vers', { n: fiches.has(d) ? nomDe(d)[0] : '' }) : '';
  if (z.title !== n) z.title = d && !fiches.has(d) ? t('lien_mort') : n;
});
addEventListener('contextmenu', e => { if (!(e.target as Element).closest('input,textarea')) e.preventDefault(); });
// Au retour dans la fenêtre : reprendre ce qui a changé sur le disque.
async function relire() {
  if (!S.P || lecture() || S.occupe) return;
  await enregistrer();
  try {
    const l = await enFile(() => invoke<Fiche[]>('relire_externes'));
    if (!l.length) return;
    for (const f of l) fiches.set(f.id, f);
    for (const d of await invoke<Complet[]>('lire_plusieurs', { ids: l.map(f => f.id) })) {
      imposer(d.id, d.contenu);
      imposer('notes:' + d.id, d.notes);
    }
    dire('arbre');
    avis(t('recharge', { n: l.length }));
  } catch (e) { avis(erreur(e)); }
}
addEventListener('focus', () => void relire());
addEventListener('blur', () => { validerCommentaire(); if (aEcrire()) void enregistrer(); void viderHistorique(); });
addEventListener('resize', () => volets.forEach(v => v.taille()));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => void appliquer());
surveiller();
/** Posé quand un démarrage a échoué : le suivant se fait avec une fenêtre rangée comme au premier jour. */
const SECOURS = 'demarrage-secours';
async function demarrer() {
  const secours = !!sessionStorage.getItem(SECOURS);
  await chargerPrefs(secours);
  await Promise.race([suivreBureau(), new Promise(r => setTimeout(r, 150))]);
  await appliquer();
  await window.__TAURI__.event.listen('bureau', () => void suivreBureau());
  brancherListes(k => void reglagesProjet(k as 'etiquettes', voirMotCle));
  brancherEspaces({ poser: disposer, lire: disposition });
  brancherVersions({
    courant, remplacer: (id, c) => volets.some(v => v?.ed.remplacer(id, c)), lire: async (v, c) => {
      if (prefs.division === 'non') diviser('cote');
      await autre().lireVersion(v, c);
      retenirProjet();
    }
  });
  brancherClasseur({
    ouvrir: ouvrirDuClasseur,
    ecrire: () => poste.actif.focus(),
    courant,
    entree: entreeDe,
    lancer,
    retenir: retenirProjet,
    collections: entreesDocs
  });
  brancherCollections({
    ouvrir: ids => ouvrirDuClasseur(ids), ensemble: async ids => {
      await poste.actif.ouvrir(ids, ids.length > 1 ? { isole: ids } : {});
      dire('courant', 'pied');
      retenirProjet();
      poste.actif.focus();
    }, courant, ecrire: () => poste.actif.focus(), chercher: poserRecherche, accorder
  });
  brancherInspecteur({
    courant,
    volet: () => poste.actif,
    lancer,
    editeur: hoteEditeur,
    objectif: i => void objectifDoc(i),
    aller: (i, mot) => void allerDoc(i, false, mot),
    reglagesProjet: l => void reglagesProjet(l as 'etiquettes', voirMotCle)
  });
  brancherAcote({
    suivre: suivreLien, editeur: hoteEditeur, montrer: () => {
      if (cote.hidden || prefs.onglet !== 'signets') montrerOnglet('signets', false, false);
    }, enregistrer: () => lancer('enregistrer')
  });
  brancherRevision({
    ed,
    texte: () => !!S.P && poste.actif.vue === 'texte',
    courant,
    ouvrir: i => allerDoc(i, false, ''),
    lancer
  });
  brancherBarre({ ed, texte: () => !!S.P && poste.actif.vue === 'texte', lancer, entree: entreeDe });
  volets.push(new Volet(0, hoteVolet));
  poste.actif = volets[0];
  await window.__TAURI__.event.listen('fermeture', () => void quitter());
  const d = await invoke<{
    argument: string | null;
    essais: boolean;
    version: string;
    repris: string | null
  }>('demarrage');
  poserVersion(d.version);
  const c = d.repris ?? d.argument ?? (prefs.rouvrir ? prefs.recents[0] : null);
  if (d.essais) {
    window.catulla = {
      A,
      S,
      C,
      vivants,
      MENUS,
      rangees,
      DIRECTES,
      invoke,
      volets,
      ed: volets[0].ed,
      prefs,
      lancer,
      ouvrir,
      enregistrer,
      chercher,
      sales,
      fiches,
      noter,
      modifier,
      operer,
      annulerOp,
      importer,
      compiler,
      nettoyerTypo,
      nomTouche,
      seance,
      actif: () => poste.actif,
      etat: () => ({ P: S.P, courant: courant(), arbre: S.arbre, choix: S.choix, ouverts: S.ouverts, echec: S.echec }),
      choisir,
      reveler,
      reglerProjet,
      prendre,
      poser,
      sauvegarderEnMarche,
      imprevus,
      qProjet,
      q1,
      q2
    };
    await invoke('essai_script');
  }
  if (c && await invoke<boolean>('existe', { chemin: c })) await ouvrirProjet(c); else await accueil();
  if (secours) { sessionStorage.removeItem(SECOURS); garderPrefs(); avis(t('demarrage_secours'), 12_000); }
  if (d.repris) avis(t('repris'), 9000);
}
// Une erreur ici laisserait une fenêtre vide, à chaque lancement : on recommence une fois, sans les réglages en cause.
void demarrer().catch(async e => {
  imprevu(e);
  if (sessionStorage.getItem(SECOURS)) return;
  sessionStorage.setItem(SECOURS, '1');
  await new Promise(r => setTimeout(r, 200));
  location.reload();
});
