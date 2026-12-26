// L'atelier et l'accueil : le bandeau, les panneaux, les menus qui en partent.
import { lecture, quand, S } from './etat.ts';
import { app, ed, poste, volets } from './poste.ts';
import { cleOrtho, MOT, recontroler } from './greffons.ts';
import { elCompte, elEtat, elLivre, elNom, elObjectif, elSeance, elSobre, elStyle, elZoom, pied } from './pied.ts';
import { appliquer, garderPrefs, largeurCote, prefs } from './preferences.ts';
import { type Cle, erreur, SYNONYMES, t } from './textes.ts';
import {
  C, commandesRangees, entreeDe, entreesMenu, lancer, permis, sansSelection, sousCurseur
} from './commandes.ts';
import { DIRECTES, MENUS, menuTexte } from './menus.ts';
import { classer, plier } from './filtre.ts';
import { avis, type Entree, h, menu } from './dom.ts';
import { marque, pic, type Trace } from './icones.ts';
import { accorder, elPuces, elQ, elRes, finRecherche, q1, surligner, trouver } from './trouver.ts';
import { elColl, elListe, montrerCollection } from './collections.ts';
import { elArbre, elBranche, elCompiles, menuClasseur, reveler } from './classeur.ts';
import { boutonsFenetre, rond } from './fenetre.ts';
import { base, ouvrirProjet } from './projets.ts';
import {
  allerPlan, autre, centre, diviser, hoteVolet, planMontre, quitterPlan, retenirProjet, suivreLien
} from './cloisons.ts';
import { ouvrir } from './structurer.ts';
import { boutonEspace } from './espaces.ts';
import { cote } from './inspecteur.ts';
import { chip } from './revision.ts';
import { ETAPES } from './etapes.ts';
import { invoke } from './api.ts';
import { Volet } from './volet.ts';
import { plat } from './schema.ts';

export const reglagesChanges = () => {
  if (S.P) {
    for (const v of volets) { v.mesurer(); v.ed.rafraichir(); recontroler(v.ed.vue); }
    pied();
  }
};
export function montrerClasseur(v: boolean) {
  prefs.classeurVisible = v;
  elClasseur.hidden = poignee.hidden = !v;
  document.documentElement.style.setProperty('--l-classeur', v ? prefs.classeur + 'px' : '0px');
  garderPrefs();
  pied();
}

const aide = (c: Cle) => t(c).replace('…', '') + (C[c]?.touche ? ` (${C[c]!.touche})` : ''),
  poignee = h('div', { id: 'poignee' }),
  poignee2 = h('div', { id: 'poignee2' }),
  elClasseur = h('div', {
    id: 'classeur'
  }, h('div', {
    class: 'neuf'
  }, h('button', {
    class: 'fort',
    'data-aide': 'nouveau_texte',
    onclick: () => lancer('nouveau_texte')
  }, pic('plus', 16), h('span', {}, t('nouveau_texte'))), h('button', {
    class: 'bord',
    'data-aide': 'nouveau_dossier',
    'aria-label': t('nouveau_dossier'),
    onclick: () => lancer('nouveau_dossier')
  }, pic('dossier'))), elQ, elPuces, elColl, elBranche, elCompiles, elArbre, elListe, elRes);
const tirer = (p: HTMLElement, f: (m: PointerEvent) => void) => p.addEventListener('pointerdown', e => {
  e.preventDefault();
  addEventListener('pointermove', f);
  addEventListener('pointerup', () => {
    removeEventListener('pointermove', f);
    garderPrefs();
    volets.forEach(v => v.taille());
  }, { once: true });
});
tirer(poignee, m => { prefs.classeur = Math.min(600, Math.max(160, m.clientX)); montrerClasseur(true); });
tirer(poignee2, m => {
  prefs[largeurCote()] = Math.min(600, Math.max(220, innerWidth - m.clientX));
  void appliquer();
});
/** Bouton d'une commande. Son infobulle, qui cite le raccourci, vient à l'assemblage : la liste des commandes n'existe pas encore ici. */
export const rondDe = (c: Cle, i: Trace) => {
  const b = rond(t(c), i, () => lancer(c));
  b.dataset.aide = c;
  return b;
},
  bInspecteur = rondDe('inspecteur', 'inspecteur');
/** Écrire ou bâtir : le classeur et ses volets, ou le plan du livre, seul dans la fenêtre. */
const bVue = h('button', {
  id: 'vue', type: 'button', 'data-aide': 'plan_livre', 'aria-haspopup': 'true', onclick: () => {
    const r = bVue.getBoundingClientRect(), p = !!planMontre();
    menu(r.left, r.bottom + 4, [
      {
        nom: t('vue_classeur'), dessin: pic('classeur', 16), coche: !p && prefs.classeurVisible, faire: () => {
          montrerClasseur(true);
          void quitterPlan();
        }
      },
      {
        nom: t('vue_plan'),
        dessin: pic('graphe', 16),
        touche: C.plan_livre!.touche,
        coche: p,
        faire: () => void allerPlan()
      },
      '-',
      {
        nom: t('vue_sans'), touche: C.classeur!.touche, off: p || !prefs.classeurVisible,
        faire: () => montrerClasseur(false)
      }
    ]);
  }
});
export function accorderVue() {
  const p = !!planMontre(), etat = String(p);
  if (bVue.dataset.plan === etat) return;
  bVue.dataset.plan = etat;
  bVue.title = t('vue_aide');
  bVue.replaceChildren(
    pic(p ? 'graphe' : 'classeur', 18),
    h('span', {}, t(p ? 'vue_plan' : 'vue_classeur')),
    pic('bas', 14)
  );
}
/** Commandes dont le nom répond : celles que l'on peut lancer ici d'abord. */
function commandesTrouvees(q: string): Entree[] {
  const l = classer(
    commandesRangees().map(([c, ou]) => [[c, ou] as const, plier(`${t(c)} ${SYNONYMES[c] ?? ''}`)] as const),
    plier(q).split(/\s+/).filter(Boolean)
  ).map(([c, ou]): Entree => ({ ...entreeDe(c), sous: undefined, coche: undefined, ou }));
  return [...l.filter(e => !e.off), ...l.filter(e => e.off)].slice(0, 9);
}
/** Barre de menus, en option : les mêmes rubriques, à un clic. */
const elMenus = h('nav', { id: 'menus', 'aria-label': t('p_barre') }, ...MENUS.map(([m]) => h('button', {
  type: 'button', 'data-menu': m, 'aria-haspopup': 'true', 'aria-expanded': 'false',
  onclick: (e: Event) => ouvrirRubrique(e.currentTarget as HTMLElement),
  // Un menu de la barre est ouvert : passer sur un autre l'ouvre.
  onpointerenter: (e: Event) => {
    const b = e.currentTarget as HTMLElement;
    if (elMenus.querySelector('[aria-expanded=true]') && b.ariaExpanded !== 'true') ouvrirRubrique(b);
  }
}, t(m))));
function ouvrirRubrique(b: HTMLElement) {
  const r = b.getBoundingClientRect(), l = [...elMenus.children] as HTMLElement[], i = l.indexOf(b);
  if (menu(
    r.left, r.bottom + 2, entreesMenu(MENUS[i][1]), () => b.setAttribute('aria-expanded', 'false'), b,
    { voisin: sens => ouvrirRubrique(l[(i + sens + l.length) % l.length]) }
  )) b.setAttribute('aria-expanded', 'true');
}
/** Menu à deux niveaux : les rubriques, puis les préférences et la sortie. */
const bMenu = rond(`${t('menu')} (F10)`, 'menu', () => ouvrirMenu());
export function ouvrirMenu() {
  const r = bMenu.getBoundingClientRect(),
    l: (Entree | '-')[] = MENUS.map(([m, l]) => ({ nom: t(m), faire() { }, sous: () => entreesMenu(l) }));
  l.splice(l.length - 1, 0, '-');
  const ouvert = menu(
    Math.max(12, r.left),
    Math.max(4, r.bottom + 4),
    [...l, '-', ...DIRECTES.map(entreeDe)],
    () => bMenu.setAttribute('aria-expanded', 'false'),
    bMenu,
    { chercher: commandesTrouvees }
  );
  if (ouvert) bMenu.setAttribute('aria-expanded', 'true');
}
const nomProjet = h('span'), bProjet = h('button', {
  id: 'projet', title: t('projet_menu'), 'aria-haspopup': 'true', onclick: () => {
    const r = bProjet.getBoundingClientRect(),
      l = projetsConnus().filter(c => c !== S.P?.chemin).slice(0, Math.max(6, prefs.favoris.length));
    menu(r.left, r.bottom + 4, [
      ...l.map(c => ({
        nom: base(c),
        dessin: pic(prefs.favoris.includes(c) ? 'etoile' : 'livre', 16),
        faire: () => void ouvrirProjet(c)
      })),
      ...(l.length ? ['-' as const] : []),
      entreeDe('nouveau_projet'),
      entreeDe('ouvrir_projet'),
      '-',
      entreeDe('reglages_projet'),
      entreeDe('fermer_projet')
    ]);
  }
}, nomProjet, pic('bas', 14));
/** Les favoris d'abord, puis les derniers ouverts. */
const projetsConnus = () => [...new Set([...prefs.favoris, ...prefs.recents])];
/** Le nom du projet est au bandeau et dans la liste des fenêtres du bureau. */
const nommerProjet = () => { if (!S.P) return; nomProjet.textContent = S.P.manifeste.titre; };
quand('arbre', nommerProjet);
export const recents = () => [
  ...new Set([
    ...poste.actif.passe
  ].reverse().flatMap(e => e.sel.length === 1 ? e.sel : []).concat(volets.flatMap(v => v.passe.map(e => e.sel[0]))))
].filter(i => i !== poste.actif.sel[0]);
export const actionsPalette = () => commandesRangees().filter(([c]) => c !== 'aller_a' && !!permis(C[c]!)).map((
  [c, ou]
) => ({ ...entreeDe(c), sous: undefined, cle: c, menu: ou }));
export async function allerDoc(i: string, dansAutre: boolean, mot: string) {
  finRecherche();
  if (dansAutre) {
    if (prefs.division === 'non') diviser('cote');
    const v = autre();
    await v.ouvrir([i]);
    retenirProjet();
    v.focus();
  } else { reveler(i); await ouvrir(i); poste.actif.focus(); }
  // Le clavier passe à la barre : dans le texte, Entrée effacerait le mot trouvé, qui est sélectionné.
  if (mot && surligner(mot)) q1.focus();
}
export function atelier() {
  centre.replaceChildren(volets[0].el);
  app.replaceChildren(h('div', {
    id: 'bandeau',
    class: 'bandeau',
    role: 'toolbar'
  }, h('div', {}, bMenu, bVue, bProjet, elEtat), h('button', {
    id: 'agir',
    'data-c': 'aller_a',
    title: aide('aller_a'),
    onclick: () => lancer('aller_a')
  }, pic('chercher', 17), h('span', {}, t('agir')), h('kbd', {}, C.aller_a!.touche!)), h('div', {
    class: 'droite'
  }, boutonEspace, h('button', {
    id: 'compiler',
    title: aide('compiler'),
    onclick: () => lancer('compiler')
  }, pic('livre', 17), h('span', {}, t('compiler_court'))), rondDe('focus', 'focus'), bInspecteur, h('span', {
    class: 'sep'
  }), boutonsFenetre())),
    elMenus, elClasseur, poignee, centre, poignee2, cote, h('div', {
      id: 'pied'
    }, elStyle, chip, elNom, elCompte, h('span', { class: 'vide' }), elObjectif, elSeance, elLivre, elZoom), elSobre);
  for (const x of app.querySelectorAll<HTMLElement>('[data-aide]')) {
    x.title = aide(x.dataset.aide as Cle);
    if (x.ariaLabel) x.ariaLabel = x.title;
  }
  app.classList.add('projet');
  accorderVue();
  nommerProjet();
  montrerClasseur(prefs.classeurVisible);
  trouver.hidden = true;
  volets[0].tete.after(trouver);
  finRecherche();
  montrerCollection('');
  accorder();
  cote.hidden = !prefs.inspecteurVisible;
  volets.forEach(v => v.el.classList.toggle('actif', v === poste.actif));
  diviser(prefs.division);
  poste.actif = volets[0];
}
/** Dernière modification, dite comme on la dirait. */
function quandFut(ms: number): string {
  const a = new Date(ms),
    m = new Date(),
    j = Math.round((new Date(
      m.getFullYear(),
      m.getMonth(),
      m.getDate()
    ).getTime() - new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime()) / 864e5);
  if (j <= 0) return t('aujourdhui');
  if (j === 1) return t('hier');
  const s = a.toLocaleDateString('fr-FR', j < 7 ? {
    weekday: 'long'
  } : a.getFullYear() === m.getFullYear() ? {
    day: 'numeric',
    month: 'long'
  } : { day: 'numeric', month: 'long', year: 'numeric' });
  return s[0].toUpperCase() + s.slice(1);
}
/** Un favori reste en tête de l'accueil, même après beaucoup d'autres projets. */
function etoile(c: string): HTMLElement {
  const oui = prefs.favoris.includes(c), nom = t(oui ? 'favori_oter' : 'favori', { n: base(c) });
  return h('button', {
    type: 'button', class: 'rond favori', title: nom, 'aria-label': nom, 'aria-pressed': oui, onclick: async () => {
      prefs.favoris = oui ? prefs.favoris.filter(x => x !== c) : [...prefs.favoris, c];
      garderPrefs();
      await accueil();
      [...app.querySelectorAll<HTMLElement>('.rec')].find(x => x.title === c)?.parentElement
        ?.querySelector<HTMLElement>('.favori')?.focus();
    }
  }, pic('etoile', 18));
}
/** Apprendre, regarder, lire : en grand tant qu'aucun projet n'existe, en petit ensuite. */
const decouvrir = (grand: boolean) => h('div', { class: 'decouvrir' + (grand ? ' grand' : '') },
  h('h2', {}, t('decouvrir')), h('div', {}, ...([
    ['didacticiel', 'coche', 'didacticiel_court', 'didacticiel_aide'],
    ['projet_exemple', 'livre', 'exemple_court', 'exemple_aide'],
    ['manuel', 'page', 'manuel', 'manuel_aide']
  ] as [Cle, Trace, Cle, Cle][]).map(([c, i, n, a]) => h('button', {
    type: 'button', 'data-c': c, title: grand ? '' : t(a, { n: ETAPES.length }), onclick: () => lancer(c)
  }, pic(i, grand ? 22 : 17), h('span', {}, h('b', {}, t(n)), grand
    ? h('small', {}, t(a, { n: ETAPES.length }))
    : null)))));
export async function accueil() {
  app.classList.remove('projet');
  void invoke('titre', { texte: 'Catulla' });
  const l = projetsConnus(), d = await invoke<(number | null)[]>('dates', { chemins: l }),
    dossier = (c: string) => c.replace(/\/+$/, '').split('/').slice(0, -1).join('/').replace(
      /^\/home\/[^/]+\/?/,
      ''
    ).split('/').filter(Boolean).join(' / ') || '/';
  const geste = (c: Cle, i: Trace, n: Cle, fort = false) => h('button', {
    class: fort ? 'fort' : 'bord',
    'data-c': c,
    onclick: () => lancer(c)
  }, pic(i, 19), h('span', {}, t(n)), h('kbd', {}, C[c]!.touche ?? ''));
  app.replaceChildren(h('div', {
    id: 'bandeau',
    class: 'bandeau'
  }, h('div', {}, bMenu), h('div', { class: 'droite' }, boutonsFenetre())), h('div', {
    id: 'accueil'
  }, h('div', {
    class: 'gauche'
  }, h('div', {}, marque(), h('h1', {}, 'Catulla'), h('p', {}, t('accroche'))), h('div', {
    class: 'gestes'
  }, geste(
    'nouveau_projet',
    'plus',
    'nouveau_court',
    true
  ), geste(
    'ouvrir_projet',
    'dossier',
    'ouvrir_court'
  ), geste(
    'importer_scriv',
    'importer',
    'importer_scriv_court'
  ), geste('restaurer_sauvegarde', 'horloge', 'restaurer_court')), l.length ? decouvrir(false) : null),
    !l.length ? decouvrir(true) : h('div', {
      class: 'recents'
    }, h('h2', {}, t('recents')), h('div', {}, ...l.map((c, i) => h('div', { class: 'connu' }, h('button', {
      class: 'rec',
      title: c,
      disabled: d[i] == null,
      onclick: () => void ouvrirProjet(c)
    }, h('span', {}, h('b', {}, base(c)), h('small', {}, d[i] == null ? t('projet_absent') : dossier(c))), h('span', {
      class: 'quand'
    }, d[i] == null ? '' : quandFut(d[i]!))), etoile(c)))))));
  (app.querySelector<HTMLElement>('.rec:not(:disabled)') ?? app.querySelector<HTMLElement>('.gestes .fort'))?.focus();
}
export function menuClavier() {
  if (!S.P) return;
  if (elArbre.contains(document.activeElement)) menuClasseur(); else if (poste.actif.vue !== 'texte') {
    const c = poste.actif.surface.querySelector(`[data-id="${S.ancre}"]`), r = c?.getBoundingClientRect();
    if (r)
      c!.dispatchEvent(new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: r.left + 40,
        clientY: r.top + 30
      }));
  } else if (ed().vue.hasFocus()) {
    const p = ed().vue.state.selection.head, c = ed().vue.coordsAtPos(p);
    void menuEditeur(poste.actif, c.left, c.bottom, p);
  }
}
export async function menuEditeur(v: Volet, x: number, y: number, p?: number) {
  const l: (Entree | '-')[] = [], vue = v.ed.vue; hoteVolet.activer(v); S.contexte = 'texte';
  if (p != null && !lecture() && cleOrtho.getState(vue.state)!.deco.find(p, p).length) {
    const $p = vue.state.doc.resolve(p),
      m = [
        ...plat($p.parent).matchAll(MOT)
      ].find(x => x.index <= $p.parentOffset && x.index + x[0].length >= $p.parentOffset);
    if (m) {
      const de = $p.start() + m.index, s = await invoke<string[]>('suggerer', { mot: m[0] });
      l.push(...(s.length ? s.map(x => ({
        nom: x,
        faire: () => vue.dispatch(vue.state.tr.insertText(x, de, de + m[0].length))
      })) : [
        { nom: t('suggestions_aucune'), off: true, faire() { } }
      ]), '-', {
        nom: t('apprendre'), faire: async () => {
          try {
            await invoke('apprendre', { mot: m[0] });
            volets.forEach(x => recontroler(x.ed.vue));
          } catch (x) { avis(erreur(x)); }
        }
      }, '-');
    }
  }
  menu(x, y, [...l, ...entreesMenu(menuTexte(!!sousCurseur(), !sansSelection()))]);
}
addEventListener('click', e => {
  const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href]');
  if (!a) return;
  e.preventDefault();
  if (e.ctrlKey) void suivreLien(a.getAttribute('href')!, e.shiftKey);
}, true);
