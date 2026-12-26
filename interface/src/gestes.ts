// Gestes de rangement : trier, envoyer ailleurs, copier, passer du synopsis au texte et du texte au synopsis.
import * as A from './arbre.ts';
import { invoke, type Complet, type Operation } from './api.ts';
import { avis, boite, h, type Entree } from './dom.ts';
import { allerA } from './dialogues.ts';
import {
  annulerOp, dansCorbeille, enfantsDe, estRacine, estTrait, fiches, fixes, lecture, nomDe, operer,
  poser, S, sansTexte, uuid
} from './etat.ts';
import { aplanir, type Editeur } from './editeur.ts';
import { effacerParts, plusieurs } from './greffons.ts';
import { renommerCommentaires } from './commentaires.ts';
import { debutDe } from './phrases.ts';
import { garderPrefs, prefs } from './preferences.ts';
import { texteDe, section, type Bloc } from './schema.ts';
import { t, type Cle } from './textes.ts';
import { reveler } from './classeur.ts';
const defaire = () => ({ nom: t('annuler'), faire: () => void annulerOp() }),
  voir = (i: string) => ({ nom: t('voir'), faire: () => reveler(i) });

// ——— Trier ———
export const ORDRES = ['titre', 'inverse', 'cree', 'modifie', 'mots'] as const;
export type Ordre = (typeof ORDRES)[number];
const alpha = (x: string, y: string) => nomDe(x)[0].localeCompare(nomDe(y)[0], 'fr', { numeric: true }),
  f = (i: string) => fiches.get(i)!;
const COMPARER: Record<Ordre, (x: string, y: string) => number> = {
  titre: alpha,
  inverse: (x, y) => alpha(y, x),
  cree: (x, y) => f(x).cree - f(y).cree,
  modifie: (x, y) => f(y).modifie - f(x).modifie,
  mots: (x, y) => f(x).mots - f(y).mots
};
/** Les sous-documents de l'élément choisi ; ou plusieurs éléments voisins, triés entre eux. */
const aTrier = (l: string[]): string[] => {
  if (l.length < 2) return l.length ? enfantsDe(l[0]) : [];
  const p = A.place(S.arbre, l[0])?.parent;
  return l.every(i => !estRacine(i) && A.place(S.arbre, i)?.parent === p) ? l : [];
};
export const peutTrier = (l: string[]) => aTrier(l).filter(i => !estTrait(i)).length > 1;
export async function trier(l: string[], o: Ordre) {
  const v = aTrier(l);
  if (!A.trier(S.arbre, v, COMPARER[o], estTrait)) { avis(t('tri_deja'), 2500); return; }
  if (await poser(() => A.trier(S.arbre, v, COMPARER[o], estTrait), 'trier'))
    avis(t('trie', { n: v.filter(i => !estTrait(i)).length }), 5000, defaire());
}
export const entreesTri = (l: string[]): Entree[] => ORDRES.map(o => ({
  nom: t(`tri_${o}`),
  faire: () => void trier(l, o)
}));
/** Au clavier ou depuis la palette : les entrées d'un second menu, dans une boîte. */
export async function demanderParmi(titre: Cle, l: (Entree | '-')[]) {
  const v = l.filter((x): x is Entree => x !== '-' && !x.off),
    s = h('select', {
      name: 'parmi',
      'aria-label': t(titre)
    }, ...v.map((x, i) => h('option', { value: String(i), selected: !!x.coche }, x.nom)));
  if (await boite(t(titre).replace('…', ''), [
    s
  ], [{ cle: 'annuler_dialogue', valeur: () => false }, { cle: 'valider', valeur: () => true, fort: true }]))
    v[Number(s.value)]?.faire();
}

// ——— Vers un autre document ———
const vif = (i: string) => fiches.has(i) && !estTrait(i) && !dansCorbeille(i),
  mediaDe = (i: string) => fiches.get(i)?.genre === 'media';
function retenir(i: string) {
  const c = S.P!.chemin, e = prefs.projets[c] ??= {};
  e.cibles = [i, ...(e.cibles ?? []).filter(x => x !== i)].slice(0, 6);
  garderPrefs();
}
/** Cibles déjà servies, premier niveau du classeur, puis une recherche par le titre. */
export function entreesCibles(
  titre: Cle,
  permis: (i: string) => boolean,
  faire: (i: string) => void
): (Entree | '-')[] {
  const ok = (i: string) => vif(i) && permis(i), va = (i: string) => {
    retenir(i);
    faire(i);
  },
    nommer = (i: string): Entree => ({ nom: nomDe(i)[0], faire: () => va(i) }),
    r = (prefs.projets[S.P!.chemin]?.cibles ?? []).filter(ok),
    hauts = S.arbre.map(n => n.id).filter(i => ok(i) && !r.includes(i));
  return [
    ...r.map(nommer),
    ...(r.length && hauts.length ? ['-' as const] : []),
    ...hauts.map(nommer),
    '-',
    { nom: t('cible_autre'), faire: () => void chercherCible(titre, permis, faire) }
  ];
}
export async function chercherCible(titre: Cle, permis: (i: string) => boolean, faire: (i: string) => void) {
  const i = await allerA(A.aplatir(S.arbre).map(x => x.id).filter(i => vif(i) && permis(i)), titre, 'choisir');
  if (i) { retenir(i); faire(i); }
}
/** Un document ne va ni dans lui-même, ni dans ses sous-documents, ni dans une image. */
export const horsDe = (l: string[]) => {
  const d = new Set(l.flatMap(i => A.descendants(A.trouver(S.arbre, i) ?? { id: i })));
  return (i: string) => !d.has(i) && !mediaDe(i);
};
export async function deplacerVers(l: string[], vers: string) {
  const n = l.length === 1 ? nomDe(l[0])[0] : '';
  if (await poser(() => A.deplacer(S.arbre, l, { parent: vers, rang: enfantsDe(vers).length }, fixes())))
    avis(l.length === 1 ? t('deplace', {
      n,
      r: nomDe(vers)[0]
    }) : t('deplaces', { n: l.length, r: nomDe(vers)[0] }), 6000, voir(l[0]));
}
/** Copies prêtes à insérer. `titre` : nom donné aux éléments choisis, pas à leurs sous-documents. */
export function copies(l: string[], avec = true, titre?: (i: string) => string) {
  const nouveaux: NonNullable<Operation['nouveaux']> = [], copie = (n: A.Noeud, haut: boolean): A.Noeud => {
    const id = uuid();
    nouveaux.push({ id, copieDe: n.id, champs: haut && titre ? { titre: titre(n.id) } : {} });
    return { id, ...(avec && n.enfants?.length ? { enfants: n.enfants.map(x => copie(x, false)) } : {}) };
  };
  return { noeuds: l.map(i => copie(A.trouver(S.arbre, i)!, true)), nouveaux };
}
export async function copierVers(l: string[], vers: string) {
  let ids: string[] = [];
  if (await operer(() => {
    const c = copies(l);
    ids = c.noeuds.map(n => n.id);
    return {
      nom: 'copier',
      arbre: A.inserer(S.arbre, { parent: vers, rang: enfantsDe(vers).length }, c.noeuds),
      nouveaux: c.nouveaux
    };
  }))
    avis(l.length === 1 ? t('copie', {
      n: nomDe(l[0])[0],
      r: nomDe(vers)[0]
    }) : t('copies', { n: l.length, r: nomDe(vers)[0] }), 6000, voir(ids[0]));
}

// ——— La sélection du texte, à la fin d'un autre document ———
const plein = (b: Bloc[]) => b.some(x => x.type !== 'paragraphe' || (x.content as unknown[] | undefined)?.length);
export const lireDoc = async (id: string) => (await invoke<Complet[]>('lire_plusieurs', { ids: [id] }))[0];
/** `couper` : le passage quitte son document. Une seule opération, donc une seule annulation. */
export async function envoyerSelection(ed: Editeur, vers: string, couper: boolean) {
  if (ed.vue.state.selection.empty) { avis(t('surligner_choisir')); return; }
  const e = await operer(async () => {
    const s = ed.vue.state,
      x = s.selection.content(),
      blocs = aplanir(couper ? x : renommerCommentaires(x)).content.toJSON() as Bloc[],
      d = await lireDoc(vers),
      modifs: NonNullable<Operation['modifs']> = [
        { id: vers, champs: { contenu: plein(d.contenu) ? [...d.contenu, ...blocs] : blocs } }
      ];
    if (couper) {
      const apres = (plusieurs(s) ? effacerParts(s) : s.tr.deleteSelection()).doc;
      apres.forEach((n, _p, i) => {
        if (n !== s.doc.child(i)) modifs.push({ id: n.attrs.id, champs: { contenu: n.content.toJSON() as Bloc[] } });
      });
    }
    return { nom: couper ? 'deplacer_texte' : 'copier_texte', modifs };
  });
  if (e) avis(t(couper ? 'texte_deplace' : 'texte_copie', { r: nomDe(vers)[0] }), 6000, defaire());
}

// ——— Synopsis et texte ———
/** Le début du texte, ou la sélection, devient le synopsis. Un synopsis déjà écrit n'est jamais remplacé sans accord. */
export async function synopsisDuTexte(l: string[], selection = '') {
  l = l.filter(i => fiches.has(i) && !sansTexte(i));
  if (!l.length || lecture()) return;
  const neufs = new Map<string, string>();
  if (selection.trim() && l.length === 1) neufs.set(
    l[0],
    debutDe(selection, 2000)
  ); else for (const d of await invoke<Complet[]>('lire_plusieurs', {
    ids: l
  })) {
    const s = debutDe(texteDe(section(d.id, d.contenu)));
    if (s) neufs.set(d.id, s);
  }
  const v = [...neufs.keys()];
  if (!v.length) { avis(t('syn_sans_texte')); return; }
  const pris = v.filter(i => fiches.get(i)!.synopsis.trim() && fiches.get(i)!.synopsis.trim() !== neufs.get(i));
  let suite = false;
  if (pris.length) {
    const r = await boite<string>(t('synopsis_du_texte'), [
      h('p', {}, pris.length === 1 ? t('syn_deja', { n: nomDe(pris[0])[0] }) : t('syn_deja_n', { n: pris.length }))
    ], [
      { cle: 'annuler_dialogue', valeur: () => '' },
      { cle: 'syn_ajouter', valeur: () => 'suite' },
      { cle: 'remplacer', valeur: () => 'remplacer', fort: true }
    ], 'question');
    if (!r) return;
    suite = r === 'suite';
  }
  const dit = (i: string) => {
    const a = fiches.get(i)!.synopsis.trim(), n = neufs.get(i)!;
    return suite && a && a !== n ? `${a}\n${n}` : n;
  };
  if (await operer(() => ({
    nom: 'synopsis',
    modifs: v.filter(i => fiches.has(i)).map(i => ({ id: i, champs: { synopsis: dit(i) } }))
  })))
    avis(t('syn_faits', { n: v.length }), 5000, defaire());
}
/** Le synopsis devient le texte d'une page vide ; sinon il s'ajoute à la fin. */
export async function texteDuSynopsis(l: string[]) {
  l = l.filter(i => fiches.get(i)?.synopsis.trim() && !sansTexte(i)); if (!l.length) { avis(t('syn_vide')); return; }
  if (await operer(async () => ({
    nom: 'synopsis_texte', modifs: (await invoke<Complet[]>('lire_plusieurs', { ids: l })).map(d => {
      const b: Bloc[] = d.synopsis.trim().split(/\n+/).map(x => ({
        type: 'paragraphe',
        attrs: { style: 'corps' },
        content: [{ type: 'text', text: x.trim() }]
      })).filter(x => x.content[0].text) as unknown as Bloc[];
      return { id: d.id, champs: { contenu: plein(d.contenu) ? [...d.contenu, ...b] : b } };
    })
  }))) avis(t('syn_copies', { n: l.length }), 5000, defaire());
}
