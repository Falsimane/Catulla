// Les noms du livre : ceux que la frappe propose, et de quoi en trouver de nouveaux.
import * as A from './arbre.ts';
import { avis, boite, champ, h, inter } from './dom.ts';
import {
  dansCorbeille, dansManuscrit, enfantsDe, fiches, lecture, nomDe, operer,
  quand, racines, S, uuid
} from './etat.ts';
import { reglerProjet } from './inspecteur.ts';
import { copier, modelesDoc } from './modeles.ts';
import { nomsConnus, tirer } from './noms.ts';
import { garderPrefs, prefs } from './preferences.ts';
import { ORIGINES, type Origine } from './prenoms.ts';
import { reveler } from './classeur.ts';
import { t } from './textes.ts';
const dansModeles = (i: string) => i === racines().modeles || A.ancetres(S.arbre, i).includes(racines().modeles),
  estPersonnage = (i: string) => fiches.get(i)?.icone === 'personnage';
/** Les fiches qui portent un nom : personnages, lieux, et toutes celles à qui l'on a donné d'autres noms. */
const nommees = () => [...fiches.values()].filter(f => (f.icone === 'personnage' || f.icone === 'lieu' || f.autresNoms)
  && f.genre === 'texte'
  && A.place(S.arbre, f.id)
  && !dansManuscrit(f.id)
  && !dansModeles(f.id)
  && !dansCorbeille(f.id));
/** Liste du projet ; elle vient d'un fichier, tout y est vérifié. */
const propres = (): string[] => {
  const l: unknown = S.P?.manifeste.reglages.noms;
  return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string') : [];
};
/** Les fiches de personnages, dans l'ordre du classeur. */
export function personnages(): string[] {
  const l = nommees().filter(f => estPersonnage(f.id)).map(f => f.id);
  if (l.length < 2) return l;
  const rang = new Map(A.aplatir(S.arbre).map((x, k): [string, number] => [x.id, k]));
  return l.sort((x, y) => rang.get(x)! - rang.get(y)!);
}
let connus: string[] | null = null;
quand('arbre', () => { connus = null; });
/** Refaite seulement quand le classeur ou la liste a changé : la frappe lit une liste prête. */
export const nomsDuLivre = (): string[] => !S.P ? [] : connus ??= nomsConnus(
  nommees().map(f => ({ titre: f.titre, autres: f.autresNoms ?? '' })),
  propres()
);
export async function gererNoms(choisi: string) {
  const a = propres(), neuf = choisi.trim().replace(/\s+/g, ' ');
  if (neuf && neuf.length <= 40 && !a.includes(neuf)) a.push(neuf);
  const z = h('textarea', {
    name: 'noms', class: 'cadre', rows: 9, spellcheck: false, 'aria-label': t('nm_liste'), readOnly: lecture()
  }),
    oui = inter({ name: 'proposer', checked: prefs.noms }),
    f = nommees().map(x => x.titre).filter(Boolean).sort((x, y) => x.localeCompare(y, 'fr'));
  z.value = a.join('\n');
  if (!await boite(t('noms_livre').replace('…', ''), [
    champ('nm_proposer', oui),
    h('p', { class: 'note' }, t('nm_aide')),
    h('h3', {}, t('nm_liste')),
    z,
    h('p', { class: 'note', 'data-c': 'des-fiches' }, f.length
      ? t('nm_fiches', { l: f.slice(0, 24).join(', ') + (f.length > 24 ? '…' : '') })
      : t('nm_sans_fiche'))
  ], [{ cle: 'annuler_dialogue', valeur: () => false }, { cle: 'valider', valeur: () => true, fort: true }]))
    return;
  prefs.noms = oui.checked;
  garderPrefs();
  const l = [...new Set(z.value.split('\n').map(x => x.trim().replace(/\s+/g, ' ')).filter(Boolean))];
  if (!lecture() && l.join('\n') !== propres().join('\n')) await reglerProjet({ noms: l });
  connus = null;
}

// ——— Trouver un nom ———
/** Une fiche de personnage : à côté des autres, d'après le modèle du projet s'il y en a un. */
export function ficheNeuve(nom: string) {
  const id = uuid(),
    voisin = nommees().find(f => estPersonnage(f.id)),
    modele = modelesDoc().find(estPersonnage),
    parent = voisin ? A.place(S.arbre, voisin.id)!.parent : enfantsDe(racines().recherche).find(i => {
      const m = fiches.get(i)?.modeleEnfants;
      return !!m && m === modele;
    }) ?? racines().recherche;
  const c = modele ? copier(modele, id, { titre: nom }) : {
    noeud: { id },
    nouveaux: [{
      id,
      champs: { genre: 'texte' as const, titre: nom, icone: 'personnage', inclureCompilation: false }
    }]
  };
  return {
    id,
    parent,
    arbre: A.inserer(S.arbre, { parent, rang: enfantsDe(parent).length }, [c.noeud]),
    nouveaux: c.nouveaux
  };
}
async function creerFiche(nom: string) {
  let f = { id: '', parent: '' };
  if (!await operer(() => {
    const { id, parent, arbre, nouveaux } = ficheNeuve(nom);
    f = { id, parent };
    return { nom: 'creer', arbre, nouveaux };
  })) return;
  reveler(f.id);
  avis(t('gn_fiche_faite', { n: nom, r: nomDe(f.parent)[0] }), 6000);
}
/** `inserer` manque quand aucun texte n'est ouvert. */
export async function trouverNom(inserer: ((x: string) => void) | null) {
  const G = prefs.tirage, option = (v: string, n: string) => h('option', { value: v }, n);
  let noms: string[] = [], choisi = '';
  const origine = h('select', { name: 'origine' }, ...(Object.keys(ORIGINES) as Origine[]).map(o => option(
    o,
    t(`gn_${o}`)
  ))),
    genre = h('select', { name: 'genre' }, option('', t('gn_tous')), option('f', t('gn_f')), option('m', t('gn_m'))),
    initiale = h('input', {
      type: 'text', name: 'initiale', maxLength: 1, size: 3, autocomplete: 'off'
    }),
    famille = inter({ name: 'famille', checked: G.famille }),
    eviter = inter({ name: 'eviter', checked: G.eviter }),
    zone = h('div', { class: 'tirage', role: 'radiogroup', 'aria-label': t('gn_noms') }),
    etat = h('p', { class: 'note', role: 'status' });
  origine.value = G.origine in ORIGINES ? G.origine : 'fr_1950';
  genre.value = G.genre;
  const prises = () => nommees().filter(f => estPersonnage(f.id) && f.titre).map(f => f.titre.trim()[0]);
  const choisir = (n: string, foyer = false) => {
    choisi = n;
    for (const b of zone.children) {
      const oui = b.textContent === n;
      b.setAttribute('aria-checked', String(oui));
      (b as HTMLElement).tabIndex = oui ? 0 : -1;
      if (oui && foyer) (b as HTMLElement).focus();
    }
  };
  const peindre = () => {
    zone.replaceChildren(...noms.map(n => h('button', {
      type: 'button', role: 'radio', onclick: () => choisir(n), onkeydown: (e: KeyboardEvent) => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!d) return;
        e.preventDefault();
        choisir(noms[(noms.indexOf(n) + d + noms.length) % noms.length], true);
      }
    }, n)));
    choisir(noms[0] ?? '');
    const p = [...new Set(prises().map(x => x.toLocaleUpperCase('fr')))].sort();
    etat.textContent = !noms.length
      ? t('gn_aucun')
      : eviter.checked && !initiale.value && p.length ? t('gn_prises', { l: p.join(', ') }) : '';
    zone.closest('dialog')?.querySelectorAll<HTMLButtonElement>('[data-cle^=gn_]').forEach(b => {
      b.disabled = !noms.length || lecture() || (b.dataset.cle === 'gn_inserer' && !inserer);
    });
  };
  const encore = () => {
    Object.assign(G, {
      origine: origine.value,
      genre: genre.value,
      famille: famille.checked,
      eviter: eviter.checked
    });
    noms = tirer({
      origine: origine.value as Origine,
      genre: genre.value as 'f' | 'm' | '',
      initiale: initiale.value.trim(),
      famille: famille.checked,
      prises: eviter.checked ? prises() : []
    }, 12);
    peindre();
  };
  for (const x of [origine, genre, famille, eviter]) x.addEventListener('change', encore);
  initiale.addEventListener('input', encore);
  encore();
  setTimeout(peindre);
  const r = await boite<string>(t('trouver_nom').replace('…', ''), [
    h('div', { class: 'deux-champs' }, champ('gn_origine', origine), champ('gn_genre', genre)),
    champ('gn_initiale', initiale),
    champ('gn_famille', famille),
    champ('gn_eviter', eviter),
    zone,
    h('div', { class: 'actions' }, h('button', {
      type: 'button',
      class: 'bord',
      'data-c': 'encore',
      onclick: encore
    }, t('gn_encore'))),
    etat
  ], [
    { cle: 'fermer', valeur: () => '' },
    { cle: 'gn_fiche', valeur: () => 'fiche', fort: !inserer },
    { cle: 'gn_inserer', valeur: () => 'inserer', fort: !!inserer }
  ], 'large');
  garderPrefs();
  if (!choisi || !r) return;
  if (r === 'inserer') inserer?.(choisi); else await creerFiche(choisi);
}
