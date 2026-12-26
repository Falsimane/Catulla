// Didacticiel : une carte dit quoi faire, un halo montre où, et l'étape ne se valide que lorsque le geste est vraiment fait.
// Il se déroule dans un projet d'exercice à part. Rien ne s'accroche à la frappe : un regard quatre fois par seconde sur ce petit projet.
import type { Node } from 'prosemirror-model';
import * as A from './arbre.ts';
import { invoke, type Projet } from './api.ts';
import { commandeEcrite, lieuDe, ouvrirManuel, rendre } from './aide.ts';
import { estGarde } from './acote.ts';
import { accueil, montrerClasseur } from './atelier.ts';
import { elArbre } from './classeur.ts';
import { enFocus, lancer } from './commandes.ts';
import { avis, cadre, confirmer, h } from './dom.ts';
import { dansCorbeille, dire, enfantsDe, fiches, racines, S, temoins } from './etat.ts';
import { CHAPITRES, entree, ETAPES, rangDe } from './etapes.ts';
import { pic } from './icones.ts';
import { cote } from './inspecteur.ts';
import { bouts, francais } from './manuel.ts';
import { planMontre, quitterPlan } from './cloisons.ts';
import { choisis, courant, ed, poste } from './poste.ts';
import { garderPrefs, prefs } from './preferences.ts';
import { estExercice, fermerProjet, installer } from './projets.ts';
import { passes } from './revision.ts';
import { trame } from './scenes.ts';
import { erreur, t, type Cle } from './textes.ts';
import { elRes, qProjet } from './trouver.ts';
const T = (c: string) => t(c as Cle), dites = (c: string) => rendre(bouts(francais(T(c))));

// ——— Ce que l'on vérifie ———
const doc = (cle: string) => S.P?.manifeste.reglages.exercice?.[cle] ?? '';
const enTexte = () => poste.actif?.vue === 'texte';
/** Section d'un document, dans le texte affiché. */
function section(cle: string): Node | null {
  let n: Node | null = null;
  if (enTexte()) ed().vue.state.doc.forEach(s => { if (s.attrs.id === doc(cle)) n = s; });
  return n;
}
const texte = (cle: string) => section(cle)?.textBetween(0, section(cle)!.content.size, '\n') ?? '';
function marques(cle: string, nom: string): number {
  let n = 0;
  section(cle)?.descendants(x => { if (x.marks.some(m => m.type.name === nom && m.attrs.texte !== '')) n++; });
  return n;
}
const combien = (s: string, quoi: RegExp) => s.match(quoi)?.length ?? 0;
const apparence = () => JSON.stringify([
  prefs.taille, prefs.theme, prefs.police, prefs.largeur, prefs.interligne, prefs.zoom
]);
const panneau = (x: string) => !cote.hidden && prefs.onglet === x;
/** L'état au début de l'étape : ce qui existait déjà ne compte pas pour un geste. */
const relever = () => ({
  docs: new Set(fiches.keys()),
  synopsis: new Map([...fiches].map(([i, f]) => [i, f.synopsis])),
  etiquettes: new Map([...fiches].map(([i, f]) => [i, f.etiquette])),
  page: texte('page'),
  italiques: marques('page', 'italique'),
  commentaires: marques('quai', 'commentaire'),
  passes: passes().length,
  liens: S.P ? trame().liens.length : 0,
  but: S.P?.manifeste.reglages.but?.mots ?? 0,
  apparence: apparence(),
  fait: new Set<string>(),
  vu: false
});
let depart: ReturnType<typeof relever>;
const neuf = (bon: (i: string) => boolean) => [...fiches].some(([i, f]) => !depart.docs.has(i)
  && f.genre === 'texte'
  && !!f.titre
  && !dansCorbeille(i)
  && bon(i));
const FAIT: Record<string, () => boolean> = {
  ouvrir: () => enTexte() && courant() === doc('page'),
  taper: () => combien(texte('page'), /[\p{L}\p{N}]+/gu) >= 12,
  dialogue: () => combien(texte('page'), /«[^»]+»/g) > combien(depart.page, /«[^»]+»/g),
  italique: () => marques('page', 'italique') > depart.italiques,
  annuler: () => !!section('page')
    && (marques('page', 'italique') < depart.italiques || texte('page').length < depart.page.length),
  focus: () => { depart.vu ||= enFocus; return depart.vu && !enFocus; },
  creer: () => neuf(() => true),
  deplacer: () => A.ancetres(S.arbre, doc('perdue')).includes(doc('depart')),
  ensemble: () => enTexte() && poste.actif.sel[0] === doc('depart') && ed().ids.length > 1,
  scinder: () => depart.fait.has('scinder') && [...fiches.keys()].some(i => !depart.docs.has(i)),
  jeter: () => { depart.vu ||= dansCorbeille(doc('trop')); return depart.vu && !dansCorbeille(doc('trop')); },
  liege: () => poste.actif.vue === 'liege',
  synopsis: () => [...fiches].some(([i, f]) => !!f.synopsis && f.synopsis !== (depart.synopsis.get(i) ?? '')),
  etiquette: () => [...fiches].some(([i, f]) => !!f.etiquette && f.etiquette !== depart.etiquettes.get(i)),
  plan: () => poste.actif.vue === 'plan',
  texte: () => enTexte(),
  schema: () => !!planMontre(),
  suite: () => !!planMontre() && neuf(() => true),
  fleche: () => !!planMontre() && trame().liens.length > depart.liens,
  retour: () => enTexte(),
  alma: () => courant() === doc('alma') && panneau('fiche'),
  modele: () => neuf(i => enfantsDe(doc('personnages')).includes(i)),
  noms: () => combien(texte('page'), /\bAlma\b/g) > combien(depart.page, /\bAlma\b/g),
  cote: () => estGarde(doc('alma')),
  commenter: () => marques('quai', 'commentaire') > depart.commentaires,
  prendre: () => depart.fait.has('prendre') && S.avecInst.has(doc('quai')),
  comparer: () => !!document.querySelector('.comparaison'),
  relire: () => poste.actif.relire.aspect === 'repetitions',
  passe: () => passes().length > depart.passes && marques('quai', 'revision') > 0,
  palette: () => depart.fait.has('aller_a') && courant() === doc('bureau'),
  partout: () => qProjet.value.trim().length > 2 && !elRes.hidden,
  remplacer: () => depart.fait.has('remplacer_partout') && S.annuler === 'remplacer',
  objectif: () => {
    const n = S.P?.manifeste.reglages.but?.mots ?? 0;
    return n > 0 && (n !== depart.but || depart.fait.has('objectifs'));
  },
  compiler: () => !!document.querySelector('dialog.compiler'),
  produire: () => depart.fait.has('livre_produit'),
  sauvegardes: () => depart.fait.has('afficher_sauvegardes'),
  confort: () => apparence() !== depart.apparence,
  manuel: () => !!document.querySelector('dialog.manuel')
};
/** Dans une boîte ouverte, seul ce qui s'y trouve peut s'éclairer. */
const DANS_BOITE: Record<string, string> = {
  objectif: 'dialog input',
  etiquette: 'dialog select', compiler: '.compiler .sorties', produire: '.compiler button.fort',
  remplacer: 'dialog .bas .fort', confort: 'dialog.prefs input[type=range]', passe: 'dialog .fort'
};

// ——— Le halo ———
const visible = (e: Element | null | undefined): Element | null => {
  const r = e?.getBoundingClientRect();
  return r && r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight ? e! : null;
};
/** Ligne d'un document, ou le dossier replié qui le cache. */
const ligne = (i: string) => [i, ...A.ancetres(S.arbre, i).reverse()].map(x => visible(
  elArbre.querySelector(`[data-id="${x}"]`)
)).find(Boolean) ?? null;
/** Le chemin d'une commande : dans un menu ouvert, sa ligne ou celle du sous-menu qui y mène ; sinon son bouton, sinon le bouton du menu. */
function commande(c: string): Element | null {
  const noms = [...lieuDe(c).split(' › '), t(c as Cle), ...(c === 'plan_livre' ? [t('vue_plan')] : [])].reverse(),
    l = [...document.querySelectorAll('.menu button')],
    nom = (b: Element) => b.querySelector('span')?.firstChild?.textContent;
  if (l.length) return noms.map(n => l.find(b => nom(b) === n)).find(Boolean) ?? null;
  return [...document.querySelectorAll(`#app :is([data-aide=${c}],[data-c=${c}],#${c})`)].map(visible).find(Boolean)
    ?? visible([...document.querySelectorAll('#menus button')].find(b => b.textContent === noms.at(-1)))
    ?? visible(document.querySelector('#bandeau button'));
}
function cible(): Element | null {
  const e = ETAPES[rang], boite = [...document.querySelectorAll('dialog[open]')].at(-1);
  if (boite) return DANS_BOITE[e.id] ? visible(document.querySelector(DANS_BOITE[e.id])) : null;
  // Tant que le plan est à l'écran, le reste est derrière lui.
  if (planMontre() && !['suite', 'fleche'].includes(e.id))
    return visible(document.querySelector('.menu') ?? document.querySelector('#vue'));
  if (e.doc && courant() !== doc(e.doc)) return ligne(doc(e.doc));
  if (e.id === 'jeter' && depart.vu) return choisis()[0] === doc('trop') ? commande('restaurer') : ligne(doc('trop'));
  if (e.sel && doc(e.sel)) { if (!e.cmd || choisis()[0] !== doc(e.sel)) return ligne(doc(e.sel)); }
  else if (e.sel) return visible(document.querySelector(e.sel));
  return e.cmd ? commande(e.cmd) : null;
}
type Coin = 'bd' | 'bg' | 'hd' | 'hg';
const MARGE = 6;
let coin: Coin = 'bd';
/** La carte prend le coin où elle gêne le moins : jamais sur ce qu'elle désigne, ni sur la ligne tapée ou un bouton de boîte. */
function placer(vise: DOMRect | null) {
  const c = carte.getBoundingClientRect(),
    g = 18, d = innerWidth - c.width - 18, b = innerHeight - c.height - 52, o = 66,
    lieux: Record<Coin, [number, number]> = { bd: [d, b], bg: [g, b], hd: [d, o], hg: [g, o] },
    genes: [DOMRect, number][] = vise ? [[vise, 100]] : [], boite = el.parentElement!.closest('dialog');
  const ajouter = (s: string, poids: number, r: ParentNode = document) => {
    for (const e of r.querySelectorAll(s))
      if (!el.contains(e) && visible(e)) genes.push([e.getBoundingClientRect(), poids]);
  };
  if (boite) {
    ajouter('.fort,.bas button', 20, boite);
    ajouter('input,select,button,textarea', 1, boite);
  } else {
    if (enTexte() && ed().vue.hasFocus()) {
      const p = ed().vue.coordsAtPos(ed().vue.state.selection.head);
      genes.push([new DOMRect(p.left - 40, p.top - 20, 80, p.bottom - p.top + 40), 40]);
    }
    ajouter('#bulle', 60);
    ajouter('.gr-bas button,.gr-zoom', 20);
    if (!cote.hidden) genes.push([cote.getBoundingClientRect(), 5]);
  }
  ajouter('.menu', 60);
  const gene = (k: Coin) => {
    const [x, y] = lieux[k];
    return genes.reduce((s, [r, p]) =>
      r.right < x || r.left > x + c.width || r.bottom < y || r.top > y + c.height ? s : s + p, 0);
  };
  for (const k of ['bd', 'bg', 'hd', 'hg'] as Coin[]) if (gene(k) < gene(coin)) coin = k;
  carte.style.left = lieux[coin][0] + 'px';
  carte.style.top = lieux[coin][1] + 'px';
}
function eclairer() {
  // Une boîte rend tout le reste inerte : la carte et le halo s'y installent le temps qu'elle dure.
  const hote = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body;
  if (el.parentElement !== hote) hote.append(el);
  const r = reussie || prefs.didacticiel.reduite ? null : cible()?.getBoundingClientRect() ?? null;
  halo.hidden = !r;
  if (r) Object.assign(halo.style, {
    left: r.left - MARGE + 'px', top: r.top - MARGE + 'px',
    width: r.width + 2 * MARGE + 'px', height: r.height + 2 * MARGE + 'px'
  });
  placer(r);
}

// ——— La carte ———
const halo = h('div', { class: 'halo', hidden: true, 'aria-hidden': 'true' }), carte = h('section', {
  class: 'guide', 'aria-label': t('didacticiel').replace('…', '')
}), el = h('div', { id: 'didac' }, halo, carte);
let rang = 0, reussie = false, minuterie = 0;
const temoin = (c: string) => { depart.fait.add(c); };
/** Un bouton de la carte ne prend pas le clavier au texte. */
const bouton = (classe: string, nom: string, faire: () => void, ...e: (globalThis.Node | string)[]) => h('button', {
  type: 'button',
  class: classe,
  title: nom,
  'aria-label': nom,
  onmousedown: (x: Event) => x.preventDefault(),
  onclick: faire
}, ...e);
function dessiner() {
  const e = ETAPES[rang], P = prefs.didacticiel, l = CHAPITRES.find(c => c.id === e.chapitre)!.etapes,
    n = l.findIndex(x => x.id === e.id);
  carte.classList.toggle('reussie', reussie);
  carte.classList.toggle('reduite', P.reduite);
  const reduire = bouton('rond', t(P.reduite ? 'di_montrer' : 'di_reduire'), () => {
    P.reduite = !P.reduite;
    garderPrefs();
    dessiner();
  }, pic(P.reduite ? 'haut' : 'bas', 16));
  carte.replaceChildren(h('header', {}, h('span', {}, t('di_etape', {
    c: T('di_c_' + e.chapitre), n: n + 1, m: l.length
  })), reduire, bouton('rond', t('di_quitter'), () => { arreter(); avis(t('di_quitte'), 7000); }, pic('fermer', 15))),
    ...(P.reduite ? [] : [
      h('div', { class: 'avance', 'aria-hidden': 'true' }, ...l.map((x, i) => h('i', {
        class: P.faites.includes(x.id) ? 'faite' : i === n ? 'ici' : ''
      }))),
      h('div', { 'aria-live': 'polite' }, h('h3', {}, T('di_' + e.id)), reussie
        ? h('p', {
          class: 'bravo'
        }, h('b', {}, pic('coche', 16), t('di_fait')), h('span', {}, ...dites(`di_${e.id}_b`)))
        : h('p', {}, ...dites(`di_${e.id}_t`)),
        !reussie && e.cmd ? h('p', { class: 'ou' }, commandeEcrite(e.cmd, ''),
          h('small', {}, t('di_menu', { m: lieuDe(e.cmd) }))) : null),
      h('footer', {}, rang ? bouton('rond', t('di_precedent'), () => aller(rang - 1), pic('gauche', 16)) : null,
        h('span', {
          class: 'vide'
        }), bouton(reussie ? 'suivre' : 'passer', t(reussie ? 'di_continuer' : 'di_passer'), () => {
          aller(rang + 1);
        }, t(reussie ? 'di_continuer' : 'di_passer')))
    ]));
  eclairer();
}
function regarder() {
  if (!estExercice()) { arreter(); return; }
  if (!reussie && FAIT[ETAPES[rang].id]()) {
    const P = prefs.didacticiel, i = ETAPES[rang].id;
    reussie = true;
    if (!P.faites.includes(i)) P.faites.push(i);
    P.etape = ETAPES[rang + 1]?.id ?? '';
    P.reduite = false;
    garderPrefs();
    dessiner();
  } else eclairer();
}
function aller(n: number) {
  if (n >= ETAPES.length) { void finir(); return; }
  rang = Math.max(0, n);
  reussie = false;
  // Le mode focus cache le classeur, que les étapes suivantes montrent.
  if (enFocus && ETAPES[rang].id !== 'focus') lancer('focus');
  depart = relever();
  prefs.didacticiel.etape = ETAPES[rang].id;
  garderPrefs();
  dessiner();
}
export function arreter() {
  clearInterval(minuterie);
  minuterie = 0;
  temoins.delete(temoin);
  el.remove();
}
async function finir() {
  arreter();
  for (const d of document.querySelectorAll('dialog[open]')) d.dispatchEvent(new Event('fermer'));
  prefs.didacticiel.etape = '';
  garderPrefs();
  const c = await cadre<string>(t('di_fin'), 'question depart', fin => h('form', {
    onsubmit: (e: Event) => e.preventDefault()
  },
    h('h2', {}, t('di_fin')), h('div', { class: 'dedans' }, h('p', {}, t('di_fin_t')), h('div', { class: 'gestes' },
      ...([['nouveau_projet', 'plus', 'di_fin_projet'], ['projet_exemple', 'livre', 'exemple_court'], [
        'fermer_projet', 'gauche', 'di_fin_accueil'
      ]] as const).map(([k, i, n], j) => h('button', {
        type: 'button', class: j ? 'bord' : 'fort', 'data-c': k, onclick: () => fin(k)
      }, pic(i, 18), h('span', {}, t(n))))))));
  if (c) lancer(c);
}
async function commencer(etape: string, aNeuf: boolean) {
  if (!estExercice() || aNeuf) {
    if (!await fermerProjet()) return;
    try { await installer(await invoke<Projet>('ouvrir_exercice', { titre: t('di_projet'), neuf: aNeuf })); }
    catch (e) { avis(erreur(e), 9000); await accueil(); return; }
  }
  if (aNeuf) prefs.didacticiel.faites = [];
  prefs.didacticiel.reduite = false;
  montrerClasseur(true);
  if (planMontre()) await quitterPlan();
  if (enTexte() || poste.actif.vue === 'liege' || poste.actif.vue === 'plan') await poste.actif.regarder('texte');
  // Tout est déplié : ce petit projet tient à l'écran, et chaque étape montre une ligne précise.
  for (const [i, f] of fiches) if (f.genre === 'dossier' && !dansCorbeille(i)) S.ouverts.add(i);
  S.ouverts.add(racines().manuscrit).add(racines().recherche);
  dire('arbre');
  arreter();
  temoins.add(temoin);
  minuterie = window.setInterval(regarder, 250);
  aller(rangDe(etape));
}
export const lancerChapitre = (id: string) => commencer(entree(id, prefs.didacticiel.faites), false);
/** Écran d'entrée : reprendre, choisir un chapitre, ou tout refaire. */
export async function presenterDidacticiel() {
  const P = prefs.didacticiel, entame = P.faites.length > 0;
  const r = await cadre<[string, boolean]>(t('didacticiel').replace('…', ''), 'depart', fin => h('form', {
    onsubmit: (e: Event) => { e.preventDefault(); fin([P.etape || ETAPES[0].id, !entame]); }
  }, h('h2', {}, t('didacticiel_court')), h('div', {
    class: 'dedans'
  }, h('p', {}, t('di_presente')), S.P && !estExercice()
    ? h('p', { class: 'note' }, t('di_ferme'))
    : null, h('h3', {}, t('di_ou')), h('div', { class: 'chapitres' }, ...CHAPITRES.map(c => {
      const n = c.etapes.filter(e => P.faites.includes(e.id)).length;
      return h('button', {
        type: 'button', class: n === c.etapes.length ? 'faite' : '', 'data-chap': c.id,
        onclick: () => fin([entree(c.id, P.faites), !entame])
      }, h('i', {}, n === c.etapes.length ? pic('coche', 14) : null), h('span', {}, T('di_c_' + c.id)),
        h('small', {}, `${n} / ${c.etapes.length}`));
    }))), h('div', { class: 'bas' }, entame ? h('button', {
      type: 'button', class: 'bord', 'data-cle': 'zero', onclick: async () => {
        if (await confirmer(t('di_zero_sur'), 'di_zero')) fin([ETAPES[0].id, true]);
      }
    }, t('di_zero')) : null, h('button', {
      type: 'button', class: 'bord', 'data-cle': 'manuel', onclick: () => {
        fin(null);
        void ouvrirManuel();
      }
    }, t('manuel')), h('button', {
      type: 'submit', class: 'fort', 'data-cle': 'commencer', autofocus: true
    }, t(P.etape && entame ? 'di_reprendre' : 'di_commencer')))));
  if (r) await commencer(...r);
}
