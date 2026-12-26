// Chercher dans le projet, chercher et remplacer dans le texte.
import type { Filtre, Recherche, Trouvaille } from './api.ts';
import { avis, h, menu } from './dom.ts';
import { type Cle, erreur, t } from './textes.ts';
import {
  creerCollection, elColl, elListe, executer, menuFiltres, montrees, montrerCollection,
  pucesFiltres, reprendreRecherche
} from './collections.ts';
import { pic } from './icones.ts';
import { brancheMontree, choisir, compilesMontres, elArbre, elBranche, elCompiles } from './classeur.ts';
import { aEcrire, dansCorbeille, enregistrer, estTrait, fiches, lecture, nomDe, S } from './etat.ts';
import { ouvrir } from './structurer.ts';
import * as A from './arbre.ts';
import { ed, poste, volets } from './poste.ts';
import { rond } from './fenetre.ts';
import {
  findNext, findPrev, getMatchHighlights, replaceAll, replaceNext, SearchQuery, setSearchState
} from 'prosemirror-search';
import { schema } from './schema.ts';
import { montrerClasseur } from './atelier.ts';

// ——— Recherche ———
export let filtres: Filtre[] = [], reprise = '';
export const elPuces = h('div', { class: 'puces filtres', hidden: true }), filtrer = (l: Filtre[]) => {
  filtres = l;
  void chercher();
};
export const elRes = h('div', { id: 'resultats', hidden: true }),
  qProjet = h('input', { type: 'search', placeholder: t('chercher_projet'), 'aria-label': t('chercher_projet') }),
  PORTEES = ['titre', 'texte', 'synopsis', 'notes', 'motsCles'] as const;
const portee = { l: new Set<string>(PORTEES), manuscrit: false, accents: false };
let nRecherche = 0;
export const elQ = h('div', { class: 'q', hidden: true }), bPortee = h('button', {
  class: 'bord', title: t('portee'), 'aria-label': t('portee'), onclick: (e: Event) => {
    const r = (e.currentTarget as Element).getBoundingClientRect(), maj = () => {
      bPortee.classList.toggle('actif', portee.l.size < PORTEES.length || portee.manuscrit || portee.accents);
      void chercher();
    }, restes = menuFiltres(filtres, filtrer);
    menu(r.left, r.bottom + 2, [...PORTEES.map(p => ({
      nom: t(`p_${p}` as Cle), coche: portee.l.has(p), faire: () => {
        if (portee.l.size === PORTEES.length) portee.l = new Set([
          p
        ]); else if (portee.l.has(p)) portee.l.delete(p); else portee.l.add(p);
        if (!portee.l.size) portee.l = new Set(PORTEES);
        maj();
      }
    })), {
      nom: t('p_partout'), coche: portee.l.size === PORTEES.length, faire: () => {
        portee.l = new Set(PORTEES);
        maj();
      }
    }, '-', {
      nom: t('manuscrit_seul'), coche: portee.manuscrit, faire: () => {
        portee.manuscrit = !portee.manuscrit;
        maj();
      }
    }, {
      nom: t('accents_aide'), coche: portee.accents, faire: () => {
        portee.accents = !portee.accents;
        maj();
      }
    }, ...(restes.length ? ['-' as const, ...restes] : [])]);
  }
}, pic('reglages', 16));
elQ.append(qProjet, bPortee);
/** Une seule chose à la fois dans la colonne : résultats, collection ou classeur. */
export const accorder = () => {
  const r = !!qProjet.value.trim() || filtres.length > 0, c = !!montrees();
  elRes.hidden = !r;
  elListe.hidden = r || !c;
  elArbre.hidden = r || c;
  elBranche.hidden = r || c || !brancheMontree();
  elCompiles.hidden = r || c || !compilesMontres();
  elColl.classList.toggle('range', r);
  elColl.hidden = r || !S.P?.manifeste.reglages.collections?.length;
};
const rechercheIci = (): Recherche => ({
  q: qProjet.value.trim(),
  portees: portee.l.size === PORTEES.length ? [] : [...portee.l],
  manuscrit: portee.manuscrit,
  accents: portee.accents,
  filtres
});
/** Reprend une recherche enregistrée dans le champ, pour la corriger. */
export function poserRecherche(r: Recherche, id: string) {
  reprise = id;
  qProjet.value = r.q;
  filtres = structuredClone(r.filtres);
  portee.l = new Set(r.portees.length ? r.portees : PORTEES);
  portee.manuscrit = r.manuscrit;
  portee.accents = r.accents;
  bPortee.classList.toggle('actif', portee.l.size < PORTEES.length || portee.manuscrit || portee.accents);
  elQ.hidden = false;
  qProjet.focus();
  void chercher();
}
async function garderRecherche() {
  const r = rechercheIci();
  if (reprise && await reprendreRecherche(reprise, r)) {
    const i = reprise;
    finRecherche();
    montrerCollection('');
    montrerCollection(i);
  } else if (!reprise && await creerCollection([], r)) finRecherche();
}
export async function chercher(): Promise<number> {
  const q = qProjet.value.trim(), n = ++nRecherche;
  elPuces.replaceChildren(...pucesFiltres(filtres, filtrer));
  elPuces.hidden = !filtres.length;
  if (q || filtres.length) elQ.hidden = false;
  accorder();
  if (!q && !filtres.length) return 0;
  if (aEcrire()) await enregistrer();
  let l: Trouvaille[] = [];
  try { l = await executer(rechercheIci()); } catch (e) { avis(erreur(e)); }
  if (n !== nRecherche) return -1;
  l = l.filter(x => fiches.has(x.id) && !estTrait(x.id));
  const vifs = new Set(l.map(x => x.id).filter(i => !dansCorbeille(i)));
  elRes.replaceChildren(h('div', {
    class: 'note'
  }, l.length ? t('resultats', {
    n: l.length
  }) : t('aucun_resultat'), vifs.size > 1 && h('button', {
    class: 'bord ensemble',
    onclick: () => void ouvrir(A.aplatir(S.arbre).map(x => x.id).filter(i => vifs.has(i)))
  }, t('ouvrir_ensemble')), !lecture() && h('button', {
    class: 'bord garder',
    onclick: () => void garderRecherche()
  }, t(reprise ? 'recherche_remplacer' : 'recherche_garder'))), ...l.map(x => {
    const c = dansCorbeille(x.id), aller = async () => {
      await ouvrir(x.id);
      choisir(x.id, 'seul', false);
      if (q) surligner(q);
    };
    return h('div', {
      class: 'res', tabIndex: 0, 'data-id': x.id, onclick: aller, onkeydown: (e: KeyboardEvent) => {
        if (e.key === 'Enter') void aller();
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          ((e.key === 'ArrowDown'
            ? (e.target as Element).nextElementSibling
            : (e.target as Element).previousElementSibling) as HTMLElement)?.focus();
        }
      }
    }, h(
      'b',
      {},
      nomDe(x.id)[0]
    ), c && h(
      'small',
      {},
      t('dans_corbeille') + ' · '
    ), ...x.extrait.split(/(\x01[^\x02]*\x02)/).map(s => s.startsWith('\x01') ? h('mark', {}, s.slice(1, -1)) : s));
  }));
  return l.length;
}
/** Montre dans le texte le premier mot cherché. */
export const surligner = (q: string) => {
  if (poste.actif.vue === 'texte') {
    q1.value = q.replace(/["«»]/g, '').trim().split(/\s+/)[0];
    chercherDans(true);
  }
};
/** Une recherche lancée d'ailleurs restreint les champs : la fermer rend les réglages d'avant. */
let porteeAvant: { l: Set<string>; manuscrit: boolean; accents: boolean } | null = null;
export const restreindre = (l: string[], manuscrit = false, accents = false) => {
  porteeAvant ??= { ...portee };
  Object.assign(portee, { l: new Set(l), manuscrit, accents });
  bPortee.classList.add('actif');
};
export const finRecherche = () => {
  if (porteeAvant) {
    Object.assign(portee, porteeAvant);
    porteeAvant = null;
    bPortee.classList.toggle('actif', portee.l.size < PORTEES.length || portee.manuscrit || portee.accents);
  }
  qProjet.value = '';
  filtres = [];
  reprise = '';
  elQ.hidden = true;
  void chercher();
};
qProjet.addEventListener('input', () => void chercher());
qProjet.addEventListener('keydown', e => {
  if (e.key === 'Escape') { finRecherche(); elArbre.focus(); e.stopPropagation(); }
  if (e.key === 'ArrowDown') { e.preventDefault(); elRes.querySelector<HTMLElement>('.res')?.focus(); }
});
export const q1 = h('input', { type: 'text', placeholder: t('trouver'), 'aria-label': t('trouver') }),
  q2 = h('input', { type: 'text', placeholder: t('remplacer_par'), 'aria-label': t('remplacer_par') }),
  cCasse = h('input', { type: 'checkbox' }), cMot = h('input', { type: 'checkbox' }), nTrouves = h('small', {});
export const trouver = h('div', {
  id: 'trouver',
  hidden: true
}, q1, rond(
  t('precedent'),
  'haut',
  () => suivant(false)
), rond(
  t('suivant'),
  'bas',
  () => suivant(true)
), nTrouves, h('label', {}, cCasse, ' ', t('casse')), h('label', {}, cMot, ' ', t('mot_entier')), q2,
  h('button', {
    class: 'bord', onclick: () => {
      chercherDans(false);
      replaceNext(ed().vue.state, ed().vue.dispatch);
      compterTrouves();
    }
  }, t('remplacer')), h('button', {
    class: 'bord', onclick: () => {
      chercherDans(false);
      const n = compterTrouves();
      replaceAll(ed().vue.state, ed().vue.dispatch);
      avis(t('remplaces', { n }));
      compterTrouves();
    }
  }, t('tout_remplacer')), h('span', { style: 'flex:1' }), rond(t('fermer'), 'fermer', () => fermerTrouver(), 16));
const compterTrouves = () => {
  const n = getMatchHighlights(ed().vue.state).find().length;
  nTrouves.textContent = q1.value ? String(n) : '';
  return n;
};
// Les notes ont leur propre éditeur : la recherche dans le document s'en tient au texte, le remplacement partout les couvre.
export function chercherDans(ouvrirLe: boolean) {
  if (ouvrirLe) trouver.hidden = false;
  if (trouver.hidden || poste.actif.vue !== 'texte') return;
  if (trouver.parentElement !== poste.actif.el) poste.actif.tete.after(trouver);
  ed().vue.dispatch(setSearchState(ed().vue.state.tr, new SearchQuery({
    search: q1.value,
    replace: q2.value,
    caseSensitive: cCasse.checked,
    wholeWord: cMot.checked,
    literal: true,
    filter: (s, r) => s.doc.resolve(r.from).parent.type !== schema.nodes.note
  })));
  compterTrouves();
  if (ouvrirLe && q1.value) suivant(true);
}
function suivant(av: boolean) {
  (av ? findNext : findPrev)(ed().vue.state, tr => ed().vue.dispatch(tr.scrollIntoView()));
}
export function fermerTrouver(rendre = true) {
  if (trouver.hidden) return;
  trouver.hidden = true;
  for (const v of volets) v.ed.vue.dispatch(setSearchState(v.ed.vue.state.tr, new SearchQuery({ search: '' })));
  if (rendre) ed().vue.focus();
}
for (const x of [q1, q2, cCasse, cMot]) x.addEventListener('input', () => chercherDans(false));
trouver.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target === q1) suivant(!e.shiftKey);
  if (e.key === 'Escape') { e.stopPropagation(); fermerTrouver(); }
});
export const voirMotCle = (n: string) => {
  montrerClasseur(true);
  elQ.hidden = false;
  restreindre(['motsCles']);
  qProjet.value = `"${n}"`;
  void chercher();
};
/** Un mot de la liste des répétitions : tel qu'il s'écrit, dans le texte seulement. */
export const voirMot = (n: string, manuscrit: boolean) => {
  restreindre(['texte'], manuscrit, true);
  filtres = [];
  montrerClasseur(true);
  elQ.hidden = false;
  qProjet.value = `"${n}"`;
  void chercher();
};
