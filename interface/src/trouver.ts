// Chercher dans le projet, chercher et remplacer dans le texte.
import type { Filtre, Recherche, Trouvaille } from './api.ts';
import { amener, avis, h, menu } from './dom.ts';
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
import { etendre, occurrences, poser, surChangement, trouvees, type Occurrence, type Relevees } from './occurrences.ts';
import { motif, pistes, rendu, type Motif } from './motif.ts';
import { plat, schema } from './schema.ts';
import { prefs } from './preferences.ts';
import { TextSelection, type EditorState, type Transaction } from 'prosemirror-state';
import { closeHistory } from 'prosemirror-history';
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
      for (const r of elRes.querySelectorAll('.res[aria-current]')) r.removeAttribute('aria-current');
      el.ariaCurrent = 'true';
      await ouvrir(x.id);
      choisir(x.id, 'seul', false);
      if (q) surligner(q);
    };
    const el = h('div', {
      class: 'res', tabIndex: 0, 'data-id': x.id, onclick: aller, onkeydown: (e: KeyboardEvent) => {
        if (e.key === 'Enter') void (el.ariaCurrent && encore() ? suivant(true) : aller());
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
    return el;
  }));
  return l.length;
}
/** Vrai s'il reste, plus bas dans le texte ouvert, un endroit que cette recherche a trouvé. */
function encore(): boolean {
  if (trouver.hidden || poste.actif.vue !== 'texte') return false;
  const s = ed().vue.state, { l, n } = trouvees(s);
  return rang(s, l, n) < l.length - 1;
}
/** Entrée dans le champ du projet : l'endroit suivant du texte ouvert, puis le document suivant. */
function parcourir() {
  const l = [...elRes.querySelectorAll<HTMLElement>('.res')], i = l.findIndex(x => x.ariaCurrent);
  if (!l.length) return;
  if (i >= 0 && encore()) { suivant(true); return; }
  const x = l[(i + 1) % l.length];
  x.click();
  x.scrollIntoView({ block: 'nearest' });
}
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
  if (e.key === 'Enter' && !e.isComposing) parcourir();
  if (e.key === 'ArrowDown') { e.preventDefault(); elRes.querySelector<HTMLElement>('.res')?.focus(); }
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

// ——— Dans le texte affiché ———
const muet = { onmousedown: (e: Event) => e.preventDefault() }, coche = (c: Cle, aide: Cle) => {
  const x = h('input', { type: 'checkbox' });
  return [x, h('label', { title: t(aide) }, x, t(c))] as const;
};
export const q1 = h('input', { type: 'text', placeholder: t('trouver'), 'aria-label': t('trouver') }),
  q2 = h('input', { type: 'text', placeholder: t('remplacer_par'), 'aria-label': t('remplacer_par') });
const nTrouves = h('small', { role: 'status' }),
  [cCasse, elCasse] = coche('casse', 'casse_aide'),
  [cMot, elMot] = coche('mot_entier', 'mot_entier_aide'),
  [cAccents, elAccents] = coche('accents', 'accents_aide'),
  bAvant = rond(`${t('precedent')} (${t('touche_maj_entree')})`, 'haut', () => suivant(false)),
  bApres = rond(`${t('suivant')} (${t('touche_entree')})`, 'bas', () => suivant(true)),
  bUn = h('button', { type: 'button', class: 'bord', title: t('tr_un_aide'), ...muet, onclick: () => remplacerUn() }, t(
    'tr_un'
  )),
  bTous = h('button', {
    type: 'button',
    class: 'bord',
    title: t('tout_remplacer'),
    ...muet,
    onclick: () => remplacerTout()
  }, t(
    'tr_tous'
  )),
  bPartout = h('button', { type: 'button', class: 'bord', ...muet, onclick: () => chercherPartout() }, t('tr_partout')),
  bRemplacer = h('button', {
    type: 'button', class: 'tr-plus', title: `${t('remplacer')} (Ctrl+H)`, 'aria-expanded': 'false', ...muet,
    onclick: () => { deplier(Boolean(elPar.hidden)); (elPar.hidden ? q1 : q2).focus(); }
  }, h('span', {}, t('remplacer')), pic('bas', 15)),
  elPar = h('label', { class: 'tr-champ tr-par', hidden: true }, pic('ecrire', 16), q2),
  elAgir = h('div', { class: 'tr-agir', hidden: true }, bUn, bTous),
  elRien = h('div', { class: 'tr-rien', hidden: true }, t('tr_rien'), bPartout);
export const trouver = h('div', {
  id: 'trouver',
  role: 'search',
  'aria-label': t('trouver'),
  hidden: true
}, h('label', { class: 'tr-champ' }, pic('chercher', 16), q1, nTrouves), elPar, elAgir,
  h('div', { class: 'tr-fleches' }, bAvant, bApres), h('div', { class: 'tr-options' }, elCasse, elMot, elAccents),
  bRemplacer, h('div', { class: 'tr-bout' }, rond(t('fermer'), 'fermer', () => fermerTrouver(), 16)), elRien);
/** D'où l'on cherche : le premier mot trouvé est celui qui suit cet endroit. */
let origine = 0;
/** Remplacer sans tenir compte des accents changerait « où » avec « ou » : ils comptent tant que le remplacement est ouvert. */
let accentsPretes = false;
/** Remplacements faits pour la demande en cours : quand il n'en reste plus, c'est une réussite, pas une absence. */
let faits = 0;
/** Réglages d'avant une recherche venue du projet, rendus en fermant. */
let reglagesAvant: boolean[] | null = null;
let dernier: { cle: string; re: RegExp | null } = { cle: '', re: null };
const demande = (cherche = q1.value): Motif => ({
  cherche,
  remplace: q2.value,
  casse: cCasse.checked,
  mot: cMot.checked,
  accents: cAccents.checked
});
function expression(): RegExp | null {
  const { remplace: _, ...m } = demande(), cle = JSON.stringify(m);
  if (cle !== dernier.cle) dernier = { cle, re: motif(m) };
  return dernier.re;
}
/** Rang de l'occurrence où se trouve le curseur, ou -1. Une note se montre par son appel : le curseur se place après lui. */
function rang(s: EditorState, l: Occurrence[], n: number): number {
  const { from, to } = s.selection,
    la = (x: Occurrence) => x.note < 0
      ? x.de === from && x.a === to
      : from === to && from === x.note + (s.doc.nodeAt(x.note)?.nodeSize ?? 0);
  return n >= 0 && la(l[n]) ? n : l.findIndex(la);
}
function compter(l: Occurrence[], n: number, dit?: Cle) {
  const q = !!q1.value;
  nTrouves.textContent = !q
    ? ''
    : !l.length
      ? t('tr_aucun')
      : (n < 0 ? t('tr_n', { n: l.length }) : t('tr_rang', { n: n + 1, total: l.length }))
      + (n >= 0 && l[n].note >= 0 ? ' · ' + t('tr_note') : '')
      + (dit ? ' · ' + t(dit) : '');
  if (q && !l.length && faits) nTrouves.textContent = t('remplaces', { n: faits });
  trouver.classList.toggle('rien', q && !l.length && !faits);
  elRien.hidden = !q || l.length > 0 || faits > 0;
  bAvant.disabled = bApres.disabled = bUn.disabled = bTous.disabled = !l.length;
}
/** Place le curseur sur une occurrence et l'amène sous les yeux ; le clavier reste où il est. */
function montrer(n: number, dit?: Cle, { re, l }: Relevees = trouvees(ed().vue.state)) {
  const v = ed().vue, x = l[n], { doc, tr } = v.state;
  tr.setSelection(x.note < 0
    ? TextSelection.create(doc, x.de, x.a)
    : TextSelection.create(doc, x.note + doc.nodeAt(x.note)!.nodeSize));
  poser(v, re, l, n, tr);
  amener(ed().zone, v.coordsAtPos(x.note < 0 ? x.de : x.note));
  compter(l, n, dit);
}
let finition = 0;
/** `aller` : montre la première occurrence qui suit l'endroit d'où l'on cherche. Sinon, seulement les teintes et le compte. */
export function chercherDans(aller: boolean) {
  if (trouver.hidden || poste.actif?.vue !== 'texte') return;
  if (trouver.parentElement !== poste.actif.el) poste.actif.tete.after(trouver);
  bRemplacer.hidden = lecture();
  if (lecture() && !elPar.hidden) deplier(false);
  const v = ed().vue, re = expression(), l = re ? occurrences(v.state.doc, re) : [];
  clearTimeout(finition);
  finition = window.setTimeout(() => { if (!v.isDestroyed) etendre(v); }, 200);
  // Teinter la page coûte bien plus que chercher : une seule fois par lettre.
  if (aller && l.length) { montrer(Math.max(0, l.findIndex(x => x.de >= origine)), undefined, { re, l }); return; }
  const n = rang(v.state, l, -1);
  poser(v, re, l, n);
  compter(l, n);
}
function suivant(avant: boolean) {
  if (!trouvees(ed().vue.state).re) chercherDans(false);
  const s = ed().vue.state, { l, n } = trouvees(s);
  if (!l.length) { compter(l, -1); return; }
  const ici = rang(s, l, n), { from, to } = s.selection;
  let k = ici + (avant ? 1 : -1);
  if (ici < 0) {
    if (avant) { k = l.findIndex(x => x.de >= to); if (k < 0) k = l.length; }
    else for (k = l.length - 1; k >= 0 && l[k].a > from; k--);
  }
  const dit = l.length < 2 ? undefined : k >= l.length ? 'tr_debut' : k < 0 ? 'tr_fin' : undefined;
  k = (k + l.length) % l.length;
  origine = l[k].de;
  montrer(k, dit);
}
/** Le texte de remplacement garde la mise en forme du premier caractère remplacé. */
function ecrire(tr: Transaction, x: Occurrence, m: Motif) {
  const $d = tr.doc.resolve(x.de), p = $d.parent,
    texte = rendu(plat(p).slice($d.parentOffset, $d.parentOffset + x.a - x.de), m, prefs.typo);
  if (texte) tr.replaceWith(
    x.de,
    x.a,
    schema.text(texte, $d.nodeAfter?.marks ?? $d.marks())
  ); else tr.delete(x.de, x.a);
}
function remplacerUn() {
  if (lecture()) return;
  const v = ed().vue, avant = v.state, { l, n } = trouvees(avant), k = rang(avant, l, n);
  if (k < 0) { suivant(true); return; }
  const tr = closeHistory(avant.tr);
  ecrire(tr, l[k], demande());
  const fin = tr.mapping.map(l[k].a);
  v.dispatch(tr);
  if (v.state.doc === avant.doc) return;
  faits++;
  const reste = trouvees(v.state).l, i = reste.findIndex(x => x.de >= fin);
  if (reste.length) montrer(Math.max(0, i), i < 0 ? 'tr_debut' : undefined); else chercherDans(false);
}
/** Au-delà, la fenêtre se figerait (46 000 remplacements : 70 s), et ce n'est plus un mot que l'on cherche. */
const TROP = 8000;
/** Un seul avis à la fois : son bouton n'annule que le dernier remplacement. */
let oter = () => { };
function remplacerTout() {
  if (lecture()) return;
  const v = ed().vue, avant = v.state, { l } = trouvees(avant), m = demande();
  if (!l.length) return;
  if (l.length > TROP) { avis(t('tr_trop', { n: l.length }), 9000); return; }
  const tr = closeHistory(avant.tr);
  for (let i = l.length - 1; i >= 0; i--) ecrire(tr, l[i], m);
  v.dispatch(tr);
  const { doc } = v.state;
  if (doc === avant.doc) return;
  faits += l.length;
  chercherDans(false);
  oter();
  oter = avis(t('remplaces', { n: l.length }), 9000, {
    nom: t('annuler'),
    faire: () => { if (ed().vue === v && v.state.doc === doc) ed().annuler(); else avis(t('tr_trop_tard')); }
  });
}
function deplier(oui: boolean) {
  elPar.hidden = elAgir.hidden = !oui;
  bRemplacer.setAttribute('aria-expanded', String(oui));
  if (oui && !cAccents.checked) cAccents.checked = accentsPretes = true; else if (!oui && accentsPretes)
    cAccents.checked = accentsPretes = false;
  chercherDans(false);
}
/** Ce qui est sélectionné, s'il tient dans une ligne : de quoi remplir un champ de recherche. */
export function choisi(s: EditorState): string {
  const { $from, $to, empty } = s.selection;
  if (empty || !$from.sameParent($to) || !$from.parent.isTextblock) return '';
  const x = plat($from.parent).slice($from.parentOffset, $to.parentOffset);
  return x.length > 200 || /[\n\ufffc]/.test(x) ? '' : x.trim();
}
export function ouvrirTrouver(remplacer = false) {
  const s = ed().vue.state, x = choisi(s);
  // Le mot où la recherche vient de mener ne remplace pas ce qui a été demandé.
  if (x && rang(s, trouvees(s).l, -1) < 0) q1.value = x;
  origine = s.selection.from;
  faits = 0;
  trouver.hidden = false;
  if (remplacer && !lecture() && elPar.hidden) deplier(true); else chercherDans(false);
  q1.focus();
  q1.select();
}
function rendreReglages() {
  if (reglagesAvant) [cCasse, cMot, cAccents].forEach((c, i) => { c.checked = reglagesAvant![i]; });
  reglagesAvant = null;
}
/** Montre dans le texte ce qu'une recherche dans le projet y a trouvé. Rien si elle n'a trouvé que le titre, le synopsis ou les notes. */
export function surligner(q: string): boolean {
  if (poste.actif.vue !== 'texte') return false;
  reglagesAvant ??= [cCasse, cMot, cAccents].map(c => c.checked);
  cCasse.checked = false;
  cMot.checked = /^\s*["«“][^"«»“”]*["»”]\s*$/.test(q);
  cAccents.checked = portee.accents;
  accentsPretes = false;
  const x = pistes(q).find(p => occurrences(ed().vue.state.doc, motif(demande(p))!).length);
  if (!x) { rendreReglages(); return false; }
  q1.value = x;
  origine = faits = 0;
  trouver.hidden = false;
  chercherDans(true);
  return true;
}
function chercherPartout() {
  const x = q1.value.replace(/["«»“”]/g, ' ').replace(/\s+/g, ' ').trim();
  montrerClasseur(true);
  elQ.hidden = false;
  qProjet.value = x.includes(' ') ? `"${x}"` : x;
  qProjet.focus();
  void chercher();
}
export function fermerTrouver(rendre = true) {
  if (trouver.hidden) return;
  trouver.hidden = true;
  if (!elPar.hidden) deplier(false);
  rendreReglages();
  for (const v of volets) poser(v.ed.vue, null);
  if (rendre) ed().vue.focus();
}
const attentes = new WeakMap<object, number>();
// Le texte change : les teintes suivent aussitôt, le relevé se refait après une pause. Un autre document paraît : rien ne reste de l'ancien.
surChangement((v, neuf) => {
  clearTimeout(attentes.get(v));
  attentes.set(v, window.setTimeout(() => {
    if (v.isDestroyed) return;
    if (!trouver.hidden && poste.actif?.vue === 'texte' && ed().vue === v) chercherDans(false); else poser(v, null);
  }, neuf ? 0 : 250));
});
q1.addEventListener('input', () => { faits = 0; chercherDans(true); });
for (const x of [cCasse, cMot, cAccents]) x.addEventListener('input', () => {
  if (x === cAccents) accentsPretes = false;
  reglagesAvant = null;
  faits = 0;
  chercherDans(true);
});
trouver.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.isComposing && (e.target === q1 || e.target === q2)) {
    e.preventDefault();
    if (e.target === q1) suivant(!e.shiftKey); else remplacerUn();
  }
  if (e.key === 'Escape') { e.stopPropagation(); fermerTrouver(); }
});
