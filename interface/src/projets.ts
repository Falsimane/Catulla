// Versions prises à la main, puis le projet entier : ouvrir, créer, reprendre, fermer, sauvegarder.
import { reprendreCollections } from './collections.ts';
import { choisis, courant, poste, volets } from './poste.ts';
import {
  aEcrire, assurer, attendreFile, depuisCtrlS, dire, enfantsDe, enFile, enregistrer, estTrait, fiches, lecture, nonEcrits,
  nomDe, oublierTout, racines, relireExternes, S
} from './etat.ts';
import { invoke, type Projet } from './api.ts';
import { attendreBoite, avis, boite, confirmer, h } from './dom.ts';
import { erreur, t } from './textes.ts';
import { fermerCommentaire, validerCommentaire } from './commentaires.ts';
import { ecrirePrefs, garderPrefs, prefs } from './preferences.ts';
import { accueil, atelier } from './atelier.ts';
import { choisirModele } from './modeles.ts';
import { type Bilan, lancerReprise, montrerBilan, rangerJournal } from './reprise.ts';
import { ouvrir } from './structurer.ts';
import { choisir, oublierBranche, reveler } from './classeur.ts';
import { appliquerStyles } from './feuille.ts';
import { reprendreRevision } from './revision.ts';
import { allerPlan, oublierCourant, deux, hoteVolet, retenirProjet } from './cloisons.ts';
import { date, editeurNotes } from './inspecteur.ts';
import { viderAcote } from './acote.ts';
import { oublierImages } from './images.ts';
import { Volet } from './volet.ts';
import * as A from './arbre.ts';
import { fermerBulle } from './notes.ts';
import { oublierHistorique, viderHistorique } from './historique.ts';
import { importer } from './dialogues.ts';
import { oublierMots } from './greffons.ts';
import { imprevu } from './incidents.ts';
import { cesser } from './ecouter.ts';

export async function prendre(nom = '', ids = [courant()]) {
  ids = ids.filter(i => fiches.has(i));
  if (!ids.length || lecture() || !await assurer()) return;
  try {
    await enFile(() => invoke('prendre_instantanes', { ids, titre: nom }));
    ids.forEach(i => S.avecInst.add(i));
    avis(t('instantanes_pris', { n: ids.length }), 2500);
    dire('arbre', 'inst');
  } catch (e) { avis(erreur(e)); }
}
export async function sauver() {
  validerCommentaire();
  const l = [...depuisCtrlS].filter(i => fiches.has(i));
  if (await assurer()) { depuisCtrlS.clear(); if (prefs.instSauve && l.length) await prendre(t('inst_sauve'), l); }
}

// ——— Projets ———
export const base = (c: string) => c.replace(/\/+$/, '').split('/').pop()!.replace(/\.catulla$/, '');
/** Projets connus dont le dossier n'est plus là : ils ne se montrent nulle part. */
let absents = new Set<string>();
/** Les favoris d'abord, puis les derniers ouverts. */
export const projetsConnus = () => [...new Set([...prefs.favoris, ...prefs.recents])].filter(c => !absents.has(c));
/** Regarde quels projets connus sont encore à leur place ; rend la date de chacun de ceux-là. */
export async function revoirProjets(): Promise<Map<string, number>> {
  const l = [...new Set([...prefs.favoris, ...prefs.recents])],
    d = await invoke<(number | null)[]>('dates', { chemins: l });
  absents = new Set(l.filter((_, i) => d[i] == null));
  return new Map(l.flatMap((c, i): [string, number][] => d[i] == null ? [] : [[c, d[i]]]));
}
/** Un projet connu dont le dossier est parti quitte la liste : à l'utilisateur de le rouvrir là où il l'a rangé. */
async function disparu(chemin: string): Promise<boolean> {
  if (![...prefs.favoris, ...prefs.recents].includes(chemin)) return false;
  await revoirProjets();
  if (!absents.has(chemin)) return false;
  prefs.recents = prefs.recents.filter(x => x !== chemin);
  prefs.favoris = prefs.favoris.filter(x => x !== chemin);
  garderPrefs();
  avis(t('projet_parti', { n: base(chemin) }), 9000);
  return true;
}
export async function ouvrirProjet(chemin: string, lec = false): Promise<boolean> {
  // Avant de fermer celui qui est ouvert : on ne le quitte pas pour rien.
  if (await disparu(chemin)) { if (!S.P) await accueil(); return false; }
  if (S.P && !await fermerProjet()) return false;
  try { await installer(await invoke<Projet>('ouvrir_projet', { chemin, lecture: lec })); return true; }
  catch (e) {
    if ((e as { code: string }).code === 'deja_ouvert') {
      if (await confirmer(t('deja_ouvert'), 'ouvrir_lecture')) return ouvrirProjet(chemin, true);
    } else avis(`${base(chemin)} : ${erreur(e)}`, 9000);
    await accueil();
    return false;
  }
}
/** Le projet d'exercice du didacticiel n'est pas un livre : ni dans les projets récents, ni sur l'autre disque. */
export const estExercice = () => !!S.P?.manifeste.reglages.exercice;
const ailleurs = () => !estExercice() && prefs.ailleurs || null;
export const nouveauProjet = async () => { const m = await choisirModele(); if (m) await creerProjet(m); };
/** Le projet d'exemple : une nouvelle terminée, où presque tout a servi. */
export const projetExemple = () => creerProjet({ id: 'exemple', fourni: true });
async function creerProjet(mod: { id: string; fourni: boolean }) {
  const c = await invoke<string | null>('dialogue', {
    genre: 'nouveau',
    titre: t('nouveau_projet'),
    nom: mod.fourni && mod.id === 'exemple' ? t('exemple_nom') : 'Roman'
  });
  if (!c || (S.P && !await fermerProjet())) return;
  const chemin = c.endsWith('.catulla') ? c : c + '.catulla';
  try {
    await installer(await invoke<Projet>(mod.id ? 'creer_depuis' : 'creer_projet', {
      chemin,
      titre: base(chemin),
      ...(mod.id ? { modele: mod.id, fourni: mod.fourni } : {})
    }));
  } catch (e) {
    avis(erreur(e));
    await accueil();
  }
}
/** L'original n'est que lu ; la copie s'ouvre avec son bilan et son journal. */
export async function reprendreScriv() {
  const source = await invoke<string | null>('dialogue', { genre: 'dossier', titre: t('importer_scriv'), nom: '' });
  if (!source) return;
  const nom = base(source).replace(/\.scriv$/i, ''),
    c = await invoke<string | null>('dialogue', { genre: 'nouveau', titre: t('j_ou'), nom });
  if (!c) return;
  const cible = c.endsWith('.catulla') ? c : c + '.catulla';
  const fin = attendreBoite(t('j_encours', { n: nom }));
  let b: Bilan;
  try { b = await lancerReprise(source, cible); } catch (e) { fin(); avis(erreur(e), 12000); return; }
  fin();
  if (!await ouvrirProjet(cible)) return;
  const j = await rangerJournal(b, nom);
  if (await montrerBilan(b) && j) { await ouvrir(j); poste.actif.focus(); }
}
export async function choisirProjet() {
  const c = await invoke<string | null>('dialogue', { genre: 'dossier', titre: t('ouvrir_projet'), nom: '' });
  if (c) await ouvrirProjet(c);
}
export async function installer(p: Projet) {
  oublierTout();
  oublierBranche();
  S.P = p;
  appliquerStyles();
  reprendreRevision();
  S.arbre = p.manifeste.arbre;
  fiches.clear();
  p.docs.forEach(d => fiches.set(d.id, d));
  S.avecInst = new Set(p.instantanes);
  S.choix = new Set();
  S.ancre = '';
  oublierCourant();
  for (const v of volets) { v.verrou = false; v.sel = []; v.passe = []; v.futur = []; v.isole = null; v.ed.vider(); }
  oublierTout();
  editeurNotes().vider();
  viderAcote();
  oublierImages();
  oublierMots();
  const m = prefs.projets[p.chemin];
  S.ouverts = new Set(m?.ouverts?.filter(i => fiches.has(i)) ?? [racines().manuscrit, racines().recherche]);
  if (!estExercice()) prefs.recents = [p.chemin, ...prefs.recents.filter(x => x !== p.chemin)].slice(0, 12);
  garderPrefs();
  void invoke('titre', { texte: `${p.manifeste.titre} — Catulla` });
  poste.actif = volets[0];
  derniere = Date.now();
  const defaut = enfantsDe(racines().manuscrit).find(i => !estTrait(i)) ?? racines().manuscrit,
    vs = m?.volets ?? (m?.doc ? [{ sel: [m.doc], doc: m.doc, pos: m.curseur }] : []),
    remettre = async (v: Volet, i: number) => {
      const x = vs[i], sel = x?.sel?.filter(j => fiches.has(j)) ?? [], is = x?.isole?.filter(j => fiches.has(j));
      await v.ouvrir(sel.length ? sel : [defaut], {
        histoire: false,
        ...(x?.doc && fiches.has(x.doc) ? { curseur: { doc: x.doc, pos: x.pos ?? 1 } } : {}),
        ...(is?.length ? { isole: is } : {})
      });
    };
  const d = vs[0]?.sel?.filter(i => fiches.has(i))[0] ?? defaut;
  A.ancetres(S.arbre, d).forEach(i => S.ouverts.add(i));
  await remettre(volets[0], 0);
  atelier();
  if (volets[1] && prefs.division !== 'non') await remettre(volets[1], 1);
  if (deux()) volets.forEach((v, i) => { v.verrou = !!vs[i]?.verrou; });
  if (m?.actif === 1 && volets[1] && prefs.division !== 'non') hoteVolet.activer(volets[1]);
  const s = poste.actif.sel;
  choisir(s[0]);
  S.choix = new Set(s);
  reprendreCollections();
  dire('choix', 'courant', 'pied');
  volets[0].ed.versCurseur();
  poste.actif.focus();
  if (m?.plan === 'graphe' || m?.plan === 'recit') await allerPlan(m.plan);
  const r = p.rapport;
  if (r.migre) avis(t('r_migre'), 9000);
  if (r.secours) avis(t('r_secours'), 15000);
  if (r.recuperes.length)
    avis(t('r_recuperes', { n: r.recuperes.length, r: nomDe(S.P!.manifeste.racines.recherche)[0] }), 12000);
  if (r.illisibles.length) avis(t('r_illisibles', { n: r.illisibles.length }), 15000);
  if (r.manquants.length) avis(t('r_manquants', { n: r.manquants.length }), 15000);
  if (r.liens) avis(t('r_liens', { n: r.liens }), 15000);
  void invoke<boolean>('correcteur_present').then(x => { if (!x && prefs.ortho) avis(t('correcteur_absent'), 9000); });
}
/** Une sauvegarde à chaque heure de travail, sans attendre la fermeture : un ordinateur mis en veille ne ferme jamais rien. */
const HEURE = 36e5;
let derniere = Date.now(), ailleursDit = '', partielle = false;
/** La copie sur un autre disque a échoué : dit une fois, jusqu'à ce qu'elle réussisse. */
function direAilleurs(code: string | null) {
  if (code && code !== ailleursDit)
    avis(t('ailleurs_echec', { e: erreur({ code, detail: '' }) }).split('\n')[0], 12000);
  ailleursDit = code ?? '';
}
export async function sauvegarderEnMarche(force = false): Promise<void> {
  // Rien n'a changé depuis la dernière : le noyau le voit et n'écrit rien.
  if (!S.P || lecture() || !prefs.garder || (!force && Date.now() - derniere < HEURE)) return;
  derniere = Date.now();
  const { chemin } = S.P;
  try {
    const entier = !aEcrire() || await enregistrer();
    const r = await invoke<string | null>('sauvegarder', { garder: prefs.garder, vers: ailleurs() });
    if (S.P?.chemin !== chemin) return;
    direAilleurs(r);
    if (!entier && (force || !partielle)) avis(t('sauvegarde_partielle', { e: S.echec }), 12000);
    partielle = !entier;
  } catch (e) {
    // Le classeur bougeait sans cesse, ou le disque refuse : on réessaie dans dix minutes, et l'enregistrement dira le reste.
    derniere -= HEURE * 5 / 6;
    if (force) avis(erreur(e));
  }
}
setInterval(() => void sauvegarderEnMarche(), 6e4);
export async function fermerProjet(): Promise<boolean> {
  if (!S.P) return true;
  await cesser();
  fermerBulle(false);
  fermerCommentaire();
  (document.activeElement as HTMLElement | null)?.blur?.();
  retenirProjet();
  if (!await enregistrer()) {
    const c = await invoke<string>('secourir', { titre: S.P.manifeste.titre, texte: nonEcrits() }).catch(() => '');
    if (!await confirmer(t(c ? 'perte_gardee' : 'perte', { e: S.echec, c }), 'fermer_quand_meme')) return false;
  }
  await viderHistorique();
  oublierHistorique();
  await attendreFile();
  await ecrirePrefs();
  try {
    direAilleurs(await invoke<string | null>('fermer_projet', { garder: prefs.garder, vers: ailleurs() }));
  } catch (e) { avis(t('sauvegarde_echec', { e: erreur(e) }).split('\n')[0], 9000); }
  viderAcote();
  oublierImages();
  oublierTout();
  S.P = null;
  reprendreRevision();
  for (const v of volets) v.relire.montrer(null);
  return true;
}
let demande = false, dit = false;
/** Au retour dans la fenêtre : reprend ce qui a changé sur le disque. Les textes se rechargent seuls ; pour le classeur, il faut choisir. */
export async function reprendreAilleurs() {
  if (!S.P || lecture() || S.occupe || demande) return;
  const { chemin } = S.P, etat = await relireExternes();
  if (etat === 'ecarte' && !dit) avis(t('classeur_ecarte'), 15000);
  if (etat === 'ecarte') dit = false;
  if (etat !== 'attend' || S.P?.chemin !== chemin) return;
  demande = true;
  try {
    const prendre = await boite(t('classeur_ailleurs'), [h('p', {}, t('classeur_ailleurs_texte'))], [
      { cle: 'classeur_prendre', valeur: () => true },
      { cle: 'classeur_garder', valeur: () => false, fort: true }
    ], 'question');
    if (prendre == null || S.P?.chemin !== chemin || !await assurer()) return;
    if (!prendre) {
      // Le nôtre remplace l'autre tout de suite, et non au prochain changement : la question ne se repose pas.
      dit = true;
      await enFile(() => invoke('regler', { reglages: {} }));
      return;
    }
    await enFile(() => invoke('garder_classeur'));
    await ouvrirProjet(chemin);
  } catch (e) { avis(erreur(e), 9000); } finally { demande = false; }
}
export async function quitter() {
  let ok = true;
  try { ok = await fermerProjet(); } catch (e) {
    // Une vue qui échoue ne doit ni retenir la fenêtre ni perdre du texte.
    imprevu(e);
    ok = await enregistrer();
  }
  if (!ok) { await invoke('annuler_fermeture'); return; }
  await ecrirePrefs();
  await invoke('quitter');
}
export async function restaurerArchive(archive: string | null) {
  archive ??= await invoke<string | null>('dialogue', { genre: 'archive', titre: t('restaurer_sauvegarde'), nom: '' });
  if (!archive) return;
  const c = await invoke<string | null>('dialogue', {
    genre: 'nouveau',
    titre: t('restaure_vers'),
    nom: (S.P ? S.P.manifeste.titre : 'Projet') + ' restauré'
  });
  if (!c) return;
  const cible = c.endsWith('.catulla') ? c : c + '.catulla';
  try {
    await invoke('restaurer_sauvegarde', { archive, cible });
    await ouvrirProjet(cible);
  } catch (e) { avis(erreur(e)); }
}
export async function voirSauvegardes() {
  await sauvegarderEnMarche(true);
  const l = await invoke<{ chemin: string; date: number }[]>('sauvegardes');
  let choixS: string | null = null;
  const r = await boite<string | null>(
    t('afficher_sauvegardes').replace('…', ''),
    l.length ? l.map((x, i) => h('label', {
      class: 'champ'
    }, h('span', {}, date(x.date)), h('input', {
      type: 'radio', name: 's', checked: i === 0, onchange: () => {
        choixS = x.chemin;
      }
    }))) : [
      h('p', {}, t('aucune_sauvegarde'))
    ],
    l.length ? [
      { cle: 'fermer', valeur: () => null },
      { cle: 'restaurer_sauvegarde', valeur: () => choixS ?? l[0].chemin, fort: true }
    ] : [{ cle: 'fermer', valeur: () => null, fort: true }]
  );
  if (r) await restaurerArchive(r);
}
export async function copier(sous: boolean) {
  if (!S.P || !await assurer()) return;
  const nom = S.P.manifeste.titre + (sous ? ' copie.catulla' : '.zip'),
    c = await invoke<string | null>('dialogue', {
      genre: 'nouveau',
      titre: t(sous ? 'enregistrer_sous' : 'sauvegarder_vers'),
      nom
    });
  if (!c) return;
  const chemin = sous ? (c.endsWith('.catulla') ? c : c + '.catulla') : c.endsWith('.zip') ? c : c + '.zip';
  try {
    await enFile(() => invoke(sous ? 'enregistrer_sous' : 'sauvegarder_vers', { chemin }));
    if (sous) await ouvrirProjet(chemin); else avis(t('copie_faite'));
  } catch (e) { avis(erreur(e)); }
}
export async function lancerImport(media: boolean) {
  const l = await invoke<string[]>('choisir_fichiers', { titre: t(media ? 'importer_medias' : 'importer'), media });
  if (l.length) await apresImport(await importer(l, choisis()[0]));
}
async function apresImport(ids: string[]) {
  if (ids.length && fiches.has(ids[0])) {
    reveler(ids[0]);
    S.choix = new Set(ids);
    await ouvrir(ids.length > 1 ? ids.slice(0, 1) : ids);
  }
}
export async function exporter() {
  if (!await assurer()) return;
  const l = S.contexte === 'texte' ? [racines().manuscrit] : choisis(),
    c = await invoke<string | null>('dialogue', {
      genre: 'nouveau',
      titre: t('exporter'),
      nom: `${S.P!.manifeste.titre} (Markdown)`
    });
  if (!c) return;
  try {
    avis(t('exportes', {
      n: await enFile(() => invoke<number>('exporter', { ids: l.length ? l : [racines().manuscrit], chemin: c }))
    }));
  } catch (e) { avis(erreur(e)); }
}
