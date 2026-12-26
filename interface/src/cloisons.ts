// Un ou deux volets, leurs verrous, leur mémoire, et les dispositions de l'espace de travail.
import { type Division, garderPrefs, prefs } from './preferences.ts';
import { type Etape, type HoteVolet, Volet } from './volet.ts';
import { courant, poste, volets } from './poste.ts';
import { avis, h } from './dom.ts';
import { erreur, t } from './textes.ts';
import {
  aEcrire, attendreOperations,
  annulerOp, change, dansCorbeille, dire, enregistrer, estTrait, fiches, fixes, groupe, lecture, nomDe, noter,
  opApres, opAvant, poser, quand, racines, retablirOp, S, sales, valeur
} from './etat.ts';
import { ouvrir } from './structurer.ts';
import type { Hote } from './editeur.ts';
import { passeActive } from './revision.ts';
import { enFocus, entreeDe, lancer } from './commandes.ts';
import { type Complet, invoke } from './api.ts';
import { type Bloc, docDuLien } from './schema.ts';
import { ecrit, pied } from './pied.ts';
import { cote, fermerInsp, montrerOnglet, suivreInsp } from './inspecteur.ts';
import { suivreSelection } from './flottante.ts';
import * as A from './arbre.ts';
import { accorderVue, allerDoc, menuEditeur, montrerClasseur } from './atelier.ts';
import { fermerTrouver, finRecherche } from './trouver.ts';
import { fermerBulle } from './notes.ts';
import { dessinerArbre } from './classeur.ts';
import { veiller } from './ecouter.ts';
import { nomsDuLivre } from './repertoire.ts';
import type { Disposition, Regard } from './dispositions.ts';

// ——— Volets ———
export const deux = () => prefs.division !== 'non';
/** Volet où ouvrir : celui demandé, l'autre s'il est verrouillé, aucun si les deux le sont. */
export function accueillant(v: Volet): Volet | null {
  if (!deux() || !v.verrou) return v;
  const x = volets[1 - v.rang];
  if (!x.verrou) return x;
  avis(t('verrou_rien'), 6000, { nom: t('deverrouiller'), faire: () => verrouiller(v) });
  return null;
}
export function verrouiller(v: Volet) { v.verrou = !v.verrou; v.dessiner(); retenirProjet(); }
/** Où mène le classeur. `expres` : on a demandé d'ouvrir, pas seulement choisi. */
const viseClasseur = (expres: boolean): Volet | null => {
  const c = prefs.cible;
  if (c === 'aucun' && !expres) return null;
  return accueillant(!deux() || c === 'actif' || c === 'aucun'
    ? poste.actif
    : c === 'autre' ? volets[1 - poste.actif.rang] : volets[c === 'premier' ? 0 : 1]);
};
export async function ouvrirDuClasseur(ids: string[], expres = false) {
  const v = viseClasseur(expres);
  if (!v) { dire('courant', 'pied'); return; }
  if (expres) hoteVolet.activer(v);
  await ouvrir(ids, { volet: v, garder: true });
}
/** Fiche du liège ou ligne du plan : l'autre volet la montre, sans perdre la main. */
let attenteSuivi = 0;
export const suivreFiche = () => {
  if (!deux()
    || S.contexte !== 'vue'
    || !poste.actif.prefs.suivi
    || (poste.actif.vue !== 'liege' && poste.actif.vue !== 'plan')
    || S.choix.size !== 1)
    return;
  clearTimeout(attenteSuivi);
  const v = poste.actif, x = volets[1 - v.rang], i = S.ancre;
  attenteSuivi = window.setTimeout(() => {
    if (poste.actif === v && !x.verrou && fiches.has(i) && x.sel.join() !== i)
      void ouvrir(i, { volet: x, garder: true });
  }, 120);
};
export const centre = h('div', { id: 'centre' }), cloison = h('div', { class: 'cloison' });
export const hoteEditeur = (cle: string, annexeE = cle === 'notes' || cle.startsWith('acote:')): Omit<Hote, 'cle'> => ({
  passe: () => cle === 'notes' ? null : passeActive(),
  regles: () => prefs.typo,
  abrev: () => prefs.abreger ? prefs.abrev : [],
  ortho: () => prefs.ortho,
  invisibles: () => prefs.invisibles && !annexeE,
  pale: () => enFocus && prefs.focus.pale && !annexeE,
  machine: () => (prefs.machine || (enFocus && prefs.focus.machine)) && !annexeE,
  lecture,
  occupe: () => S.occupe > 0,
  verifier: mots => invoke('verifier', { mots }),
  sale: i => sales.has(i),
  charger: async ids => {
    const m = new Map<string, Bloc[]>(), l = [...new Set(ids.map(i => i.replace('notes:', '')))];
    try {
      if (ids.length === 1 && l[0] === ids[0]) return m.set(ids[0], await invoke<Bloc[]>('lire', { id: ids[0] }));
      for (const d of await invoke<Complet[]>('lire_plusieurs', { ids: l })) {
        m.set(d.id, d.contenu);
        m.set('notes:' + d.id, d.notes);
      }
      return m;
    } catch (e) {
      if ((e as { code?: string }).code !== 'introuvable') throw e;
      // Une opération a pu retirer ce document entre la demande et la lecture. S'il est toujours là, l'erreur est vraie.
      await attendreOperations();
      if (l.every(i => fiches.has(i))) throw e;
      return null;
    }
  },
  soigne: i => {
    const id = i.replace('notes:', '');
    avis(t('soigne', { n: nomDe(id)[0] }), 12_000);
  },
  change: i => { change(i); S.retablir = null; pied(); if (prefs.onglet === 'notes') suivreInsp(); },
  ecrit,
  bouge: () => { pied(); suivreCourant(); if (!annexeE) suivreSelection(); },
  titre: i => {
    const f = fiches.get(i);
    return {
      titre: f?.titre ?? '',
      repli: nomDe(i)[0],
      couleur: valeur('etiquettes', f?.etiquette)?.couleur ?? '',
      statut: valeur('statuts', f?.statut)?.nom ?? ''
    };
  },
  titrer: (id, titre) => { if (fiches.get(id)?.titre !== titre) noter(id, { titre }); },
  viser: x => trouverTitre(x),
  noms: () => prefs.noms ? nomsDuLivre() : [],
  annulerAvant: (v, prof, sens) => sens === 'annuler'
    ? opAvant(v, prof) && (void annulerOp(), true)
    : opApres(v, prof) && (void retablirOp(), true)
});
const plier = (x: string) => x.normalize('NFD').replace(/\p{M}/gu, '').replace(/’/g, "'").replace(
  /\s+/g,
  ' '
).trim().toLocaleLowerCase('fr');
/** Document de ce titre : exact d'abord, puis sans tenir compte des accents et majuscules ; hors corbeille. */
function trouverTitre(x: string): string | null {
  const vifs = [...fiches.values()].filter(f => !estTrait(f.id) && !dansCorbeille(f.id) && A.place(S.arbre, f.id)),
    l = vifs.filter(f => f.titre && plier(f.titre) === plier(x));
  return (l.find(f => f.titre === x)
    ?? l[0]
    ?? vifs.find(f => f.autresNoms?.split(/[,;\n]/).some(n => n.trim() && plier(n) === plier(x))))?.id
    ?? null;
}
/** Suit un lien : document du projet dans un volet, adresse dans le navigateur. */
export async function suivreLien(href: string, dansAutre = false) {
  const d = docDuLien(href);
  if (!d) { await invoke('ouvrir_lien', { adresse: href }).catch(e => avis(erreur(e))); return; }
  if (!fiches.has(d)) { avis(t('lien_mort')); return; }
  await allerDoc(d, dansAutre, '');
}
/** Un dossier rouvre dans la vue où on l'a regardé en dernier ; les autres suivent la vue en cours. */
function regardDe(id: string, m?: Regard): Regard | undefined {
  const e = prefs.projets[S.P!.chemin] ??= {};
  if (m && e.vues?.[id] !== m) {
    e.vues = Object.fromEntries(Object.entries({ ...e.vues, [id]: m }).filter(([i]) => fiches.has(i)));
    garderPrefs();
  }
  return e.vues?.[id];
}
let dernier = '';
export const oublierCourant = () => { dernier = ''; };
const suivreCourant = () => { const c = courant(); if (c !== dernier) { dernier = c; dire('courant'); } };
export const hoteVolet: HoteVolet = {
  activer(v) {
    if (poste.actif === v) return;
    poste.actif = v;
    volets.forEach(x => x.el.classList.toggle('actif', x === v));
    fermerTrouver(false);
    dire('courant', 'pied');
  },
  lancer: c => lancer(c),
  entree: c => entreeDe(c),
  ouvrir: (ids, dans) => ouvrir(ids, dans ? { volet: dans } : {}),
  aller: i => allerDoc(i, false, ''),
  cadrer: () => {
    const l = document.body.classList, avant = l.contains('en-plan');
    if (avant && !l.toggle('en-plan', !!planMontre())) dessinerArbre(); else l.toggle('en-plan', !!planMontre());
    accorderVue();
  },
  verrouiller,
  regardDe,
  pousser: s => { const l = [...S.choix]; void poser(() => A.pousser(S.arbre, l, s, fixes())); },
  redessiner: () => redessiner(),
  change: () => { suivreCourant(); pied(); veiller(); },
  diviser: v => void (prefs.division === 'non' ? diviser('cote') : fermerVolet(v)),
  menuTexte: (v, x, y, p) => void menuEditeur(v, x, y, p),
  editeur: hoteEditeur
};
export function redessiner() { for (const v of volets) v.dessiner(); dessinerArbre(); suivreInsp(); pied(); }
quand('arbre', () => {
  void Promise.all(volets.map(v => v.suivre())).then(() => {
    if (S.P && !S.choix.size && poste.actif.sel.length) {
      S.choix = new Set(poste.actif.sel);
      S.ancre = poste.actif.sel[0];
      dire('choix');
    }
    suivreCourant();
  });
  suivreCourant();
  pied();
});
quand('choix', () => { for (const v of volets) v.dessiner(); suivreCourant(); pied(); suivreFiche(); });
quand('mots', () => { for (const v of volets) if (v.vue === 'liege' || v.vue === 'plan') v.dessiner(); });
export function diviser(d: Division) {
  prefs.division = d;
  garderPrefs();
  centre.className = d;
  centre.style.setProperty('--ratio', String(prefs.ratio));
  if (d === 'non') {
    for (const v of volets) v.verrou = false;
    if (volets[1]) { volets[1].media.fermer(); volets[1].el.remove(); }
    cloison.remove();
    veiller();
    hoteVolet.activer(volets[0]);
    volets[0].taille();
    volets[0].dessiner();
    return;
  }
  if (!volets[1]) volets[1] = new Volet(1, hoteVolet);
  centre.append(cloison, volets[1].el);
  if (S.P
    && (!volets[1].sel.length || !volets[1].sel.some(i => fiches.has(i)))
    && volets[0].sel.length) void volets[1].ouvrir(volets[0].sel, {
      histoire: false
    }).then(() => retenirProjet()); else if (volets[1].vue === 'media')
    void volets[1].montrer();
  volets.forEach(v => { v.taille(); v.dessiner(); });
}
/** Ferme ce volet : l'autre garde sa place, ce qu'il montre et son historique. */
async function fermerVolet(v: Volet) {
  if (v.rang === 0 && volets[1]) {
    const [a, b] = volets, { mode, ...e } = b.ici();
    a.passe = [...b.passe];
    a.futur = [...b.futur];
    await a.ouvrir(e.sel, { ...e, mode, histoire: false });
  }
  diviser('non');
  dire('courant', 'pied');
  poste.actif.focus();
  retenirProjet();
}
cloison.addEventListener('pointerdown', e => {
  e.preventDefault();
  const f = (m: PointerEvent) => {
    const r = centre.getBoundingClientRect();
    prefs.ratio = Math.min(
      .85,
      Math.max(.15, prefs.division === 'cote' ? (m.clientX - r.left) / r.width : (m.clientY - r.top) / r.height)
    );
    centre.style.setProperty('--ratio', String(prefs.ratio));
  };
  addEventListener('pointermove', f);
  addEventListener('pointerup', () => {
    removeEventListener('pointermove', f);
    garderPrefs();
    volets.forEach(v => v.taille());
  }, { once: true });
});
// ——— Espaces de travail ———
const regard = (v?: Volet): Regard => v?.vue === 'liege' || v?.vue === 'plan' ? v.vue : 'texte';
/** Se lit aussi sur l'accueil, avant tout projet : les volets n'existent pas encore, seul leur réglage est connu. */
export const disposition = (): Disposition => ({
  classeur: prefs.classeurVisible,
  cote: cote.hidden ? '' : prefs.onglet,
  division: prefs.division,
  ratio: prefs.ratio,
  modes: [regard(volets[0]), prefs.division === 'non' ? 'texte' : regard(volets[1])],
  suivi: prefs.division !== 'non' && (volets[0]?.prefs ?? prefs.volets[0]).suivi
});
/** Range la fenêtre autour du document courant : il reste sous les yeux, en texte ou parmi les fiches de son dossier. */
export async function disposer(d: Disposition) {
  if (!S.P) return;
  const doc = courant() || poste.actif.sel[0],
    dossier = groupe(doc) ? doc : A.place(S.arbre, doc)?.parent ?? S.P.manifeste.racines.manuscrit,
    texte = groupe(doc) && d.modes.includes('texte')
      ? A.descendants(A.trouver(S.arbre, doc)!).find(i => i !== doc && fiches.get(i)?.genre === 'texte') ?? doc
      : doc;
  montrerClasseur(d.classeur);
  if (d.cote) montrerOnglet(d.cote, false, false); else fermerInsp();
  prefs.ratio = d.ratio;
  if (d.division !== prefs.division) diviser(d.division); else centre.style.setProperty('--ratio', String(d.ratio));
  const montres = d.division === 'non' ? [volets[0]] : volets;
  for (const [i, v] of montres.entries()) {
    v.prefs.suivi = i === 0 && d.suivi;
    v.prefs.mode = d.modes[i];
    const m = d.modes[i];
    if (m === 'texte') {
      const bon = montres.length > 1 ? texte : doc;
      if (v.vue !== 'texte' && !(v.vue === 'media' && v.sel[0] === doc) || !v.sel.includes(bon))
        await v.ouvrir([bon], { mode: 'texte' });
    } else if (v.vue !== m || !v.ordre().includes(doc)) await v.ouvrir([dossier], { mode: m });
  }
  const v = montres.find(x => x.vue === 'texte') ?? montres[0];
  hoteVolet.activer(v);
  v.focus();
  redessiner();
  retenirProjet();
}
// ——— Le plan du livre ———
/** Il occupe toute la fenêtre : un seul volet le montre à la fois. */
export const planMontre = () => volets.find(v => v.vue === 'graphe');
export async function allerPlan(mode?: 'graphe' | 'recit') {
  if (!S.P) return;
  const v = planMontre() ?? accueillant(poste.actif), c = courant();
  if (!v) return;
  if (aEcrire()) void enregistrer();
  fermerBulle(false);
  finRecherche();
  fermerTrouver(false);
  hoteVolet.activer(v);
  if (mode) v.graphe.mode = mode;
  await v.graphe.ouvrir();
  if (!S.P) return;
  await v.ouvrir([racines().manuscrit], { mode: 'graphe' });
  // La scène que l'on écrivait est celle que le plan montre d'abord.
  const la = v.ordre().includes(c);
  S.choix = new Set(la ? [c] : []);
  S.ancre = la ? c : '';
  S.contexte = 'vue';
  dire('choix', 'courant', 'pied');
  v.focus();
  v.graphe.suivre();
  retenirProjet();
}
const horsPlan = (e: Etape) => e.mode !== 'graphe' && e.sel.some(i => fiches.has(i) && !dansCorbeille(i));
/** Revient où l'on était ; `scene` : ouvre plutôt la scène choisie, pour une commande qui la concerne. */
export async function quitterPlan(scene = false) {
  const v = planMontre();
  if (!v) return;
  if (scene && S.choix.has(S.ancre) && v.ordre().includes(S.ancre)) { await allerDoc(S.ancre, false, ''); return; }
  const e = v.passe.findLast(horsPlan), d = racines().manuscrit;
  if (e) v.passe.splice(v.passe.lastIndexOf(e)); else v.passe = [];
  await v.ouvrir(e?.sel ?? [A.fils(S.arbre, d).find(n => !estTrait(n.id))?.id ?? d], {
    histoire: false, ...(e ? { mode: e.mode, curseur: e.curseur, isole: e.isole } : {})
  });
  S.choix = new Set(v.sel);
  S.ancre = v.sel[0];
  dire('choix', 'courant', 'pied');
  v.focus();
  retenirProjet();
}
export const autre = () => volets[prefs.division === 'non' ? 0 : 1 - poste.actif.rang];
export function retenirProjet() {
  if (!S.P || !poste.actif) return;
  const c = S.P.chemin;
  prefs.projets[c] = {
    ...prefs.projets[c], actif: poste.actif.rang, ouverts: [...S.ouverts], volets: volets.map(v => {
      // Derrière le plan, chaque volet garde sa place.
      const { sel, curseur: u, isole } = v.vue === 'graphe' ? v.passe.findLast(horsPlan) ?? {
        ...v.ici(),
        sel: []
      } : v.ici();
      return {
        sel,
        ...(u ? { doc: u.doc, pos: u.pos } : {}),
        ...(isole ? { isole } : {}),
        ...(v.verrou ? { verrou: true } : {})
      };
    }), plan: planMontre()?.graphe.mode
  };
  garderPrefs();
}
