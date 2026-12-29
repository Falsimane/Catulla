// Modèles : de documents (rangés sous la racine « Modèles »), fiches fournies, puis de projets entiers.
import * as A from './arbre.ts';
import { invoke, type Champs, type Operation } from './api.ts';
import { avis, boite, champ, confirmer, h, inter, menu, type Entree } from './dom.ts';
import {
  conteneur, dansCorbeille, dansManuscrit, enfantsDe, assurer, enFile, estRacine, estTrait,
  fiches, modifier, nomDe, operer, racines, S, uuid
} from './etat.ts';
import { icone } from './icones.ts';
import { erreur, t, type Cle } from './textes.ts';
import type { Bloc } from './schema.ts';

// ——— Modèles de documents ———
/** Tout ce qui est rangé directement sous « Modèles » ; un dossier y vaut pour ce qu'il contient. */
export const modelesDoc = (): string[] => S.P ? enfantsDe(racines().modeles).filter(i => !estTrait(i)) : [];
export const dansModeles = (i: string) => i === racines().modeles || A.ancetres(S.arbre, i).includes(racines().modeles);
/** Modèle des documents créés dans un dossier : le sien, sinon celui du dossier le plus proche au-dessus. */
export function modelePour(parent: string): string | null {
  if (!parent) return null;
  const l = modelesDoc();
  for (const i of [parent, ...A.ancetres(S.arbre, parent).reverse()]) {
    const m = fiches.get(i)?.modeleEnfants;
    if (m && l.includes(m)) return m;
  }
  return null;
}
type Nouveaux = NonNullable<Operation['nouveaux']>;
/** Copie d'un document et de ce qu'il contient ; le premier prend l'identifiant donné. */
export function copier(source: string, id: string, champs: Champs = {}): { noeud: A.Noeud; nouveaux: Nouveaux } {
  const nouveaux: Nouveaux = [], va = (n: A.Noeud, i: string, c: Champs): A.Noeud => {
    nouveaux.push({ id: i, copieDe: n.id, champs: c });
    return { id: i, ...(n.enfants?.length ? { enfants: n.enfants.map(x => va(x, uuid(), {})) } : {}) };
  };
  return { noeud: va(A.trouver(S.arbre, source)!, id, champs), nouveaux };
}
export interface HoteModeles { creer(modele: string | null): void; lancer(c: string): void; entree(c: string): Entree }
/** « Nouveau depuis un modèle » : les modèles du projet, puis une page vide. */
export const entreesModeles = (H: HoteModeles): (Entree | '-')[] => {
  const l = modelesDoc();
  return [
    ...(l.length ? l.map(i => ({ nom: nomDe(i)[0], dessin: icone(fiches.get(i)!, false), faire: () => H.creer(i) })) : [
      { nom: t('mo_aucun'), off: true, faire() { } }
    ]),
    '-',
    { nom: t('mo_vide'), faire: () => H.creer(null) },
    ...(l.length ? [] : ['-' as const, H.entree('poser_fiches')])
  ];
};
const poserModele = (ids: string[], m: string | null) => void modifier(ids, () => ({
  modeleEnfants: m
}), 'modeleEnfants');
export const entreesDossier = (ids: string[]): (Entree | '-')[] => {
  const l = ids.filter(conteneur), cour = fiches.get(l[0])?.modeleEnfants ?? null, v = modelesDoc();
  return [
    { nom: t('aucun'), coche: !cour || !v.includes(cour), faire: () => poserModele(l, null) },
    ...(v.length ? ['-' as const] : []),
    ...v.map(i => ({ nom: nomDe(i)[0], coche: i === cour, faire: () => poserModele(l, i) }))
  ];
};
export function menuDossier(e: Event, ids: string[]) {
  const r = (e.currentTarget as Element).getBoundingClientRect();
  menu(r.left, r.bottom + 2, entreesDossier(ids));
}
/** Copie les documents choisis sous « Modèles » ; l'original reste où il est. */
export async function faireModele(ids: string[]) {
  const l = ids.filter(i => fiches.has(i) && !estRacine(i) && !dansCorbeille(i) && !dansModeles(i) && !estTrait(i));
  if (!l.length) { avis(t('mo_faire_ou')); return; }
  const noms = l.map(i => nomDe(i)[0]);
  const e = await operer(() => {
    let arbre = S.arbre;
    const nouveaux: Nouveaux = [];
    for (const i of l) {
      const c = copier(i, uuid(), { titre: nomDe(i)[0], inclureCompilation: false });
      nouveaux.push(...c.nouveaux);
      arbre = A.inserer(arbre, { parent: racines().modeles, rang: A.fils(arbre, racines().modeles).length }, [c.noeud]);
    }
    return { nom: 'faire_modele', arbre, nouveaux };
  });
  if (e) { S.ouverts.add(racines().modeles); avis(t('mo_fait', { n: noms.join(', ') })); }
}
interface FicheFournie { cle: string; titre: string; icone: string; synopsis: string; contenu: Bloc[]; dossier: string }
/** Pose les fiches fournies parmi les modèles, et les dossiers qui s'en servent. Ce qui existe déjà reste tel quel. */
export async function poserFiches() {
  const l = await invoke<FicheFournie[]>('fiches_fournies'),
    parNom = (ids: string[], n: string) => ids.find(i => fiches.get(i)?.titre === n);
  let n = 0;
  await operer(() => {
    let arbre = S.arbre;
    const nouveaux: Nouveaux = [], poser = (parent: string, champs: Champs): string => {
      const id = uuid();
      nouveaux.push({ id, champs });
      arbre = A.inserer(arbre, { parent, rang: A.fils(arbre, parent).length }, [{ id }]);
      n++;
      return id;
    };
    for (const f of l) {
      const m = parNom(modelesDoc(), f.titre) ?? poser(racines().modeles, {
        genre: 'texte',
        titre: f.titre,
        synopsis: f.synopsis,
        icone: f.icone,
        contenu: f.contenu,
        inclureCompilation: false
      });
      if (!parNom(enfantsDe(racines().recherche), f.dossier))
        poser(racines().recherche, { genre: 'dossier', titre: f.dossier, icone: f.icone, modeleEnfants: m });
    }
    return n ? { nom: 'poser_fiches', arbre, nouveaux } : null;
  });
  if (n) {
    S.ouverts.add(racines().modeles);
    S.ouverts.add(racines().recherche);
    avis(t('mo_fiches_posees', { r: nomDe(racines().recherche)[0] }), 8000);
  } else avis(t('mo_fiches_deja'));
}
/** Une fiche : un document hors du manuscrit, des modèles et de la corbeille, dont le livre peut parler. */
export const estFiche = (i: string) => fiches.get(i)?.genre === 'texte'
  && !estRacine(i)
  && !dansManuscrit(i)
  && !dansModeles(i)
  && !dansCorbeille(i);

// ——— Modèles de projets ———
interface Info { id: string; nom: string; description: string; fourni: boolean; date: number }
const T = (c: string) => t(c as Cle);
/** Écran de choix d'un projet neuf. Rend le modèle choisi ; un identifiant vide demande un projet nu. */
export async function choisirModele(): Promise<Info | null> {
  const nu: Info = { id: '', nom: t('mp_nu'), description: t('mp_nu_aide'), fourni: true, date: 0 };
  let l: Info[] = [], cour = nu, n = 0;
  const gauche = h('div', {
    class: 'choix styles',
    role: 'listbox',
    tabIndex: 0,
    autofocus: true,
    'aria-label': t('mp_choisir')
  }),
    droite = h('div', { class: 'modele' });
  const lire = async () => {
    l = [
      nu,
      ...(await invoke<Info[]>('modeles_lister')).map(x => x.fourni ? {
        ...x,
        nom: T(`mp_${x.id}`),
        description: T(`mp_${x.id}_aide`)
      } : x)
    ];
    cour = l.find(x => x.id === cour.id && x.fourni === cour.fourni) ?? nu;
  }, valider = () => gauche.closest('dialog')?.querySelector<HTMLElement>('.fort')?.click();
  const ligne = (x: Info) => h('div', {
    class: 'ligne' + (x === cour ? ' choisi' : ''),
    role: 'option',
    'aria-selected': x === cour,
    'data-modele': x.id || 'nu',
    onclick: () => {
      cour = x;
      peindre();
    }, ondblclick: valider
  }, h('span', {}, x.nom));
  function peindre() {
    const miens = l.filter(x => !x.fourni),
      y = gauche.scrollTop, x = cour, k = ++n, plan = h('div', { class: 'planmodele' });
    gauche.replaceChildren(
      ...l.filter(z => z.fourni).map(ligne),
      h('h4', {}, t('mp_miens')),
      ...(miens.length ? miens.map(ligne) : [
        h('p', { class: 'note' }, t('mp_aucun'))
      ])
    );
    gauche.scrollTop = y;
    droite.replaceChildren(h('h3', {}, x.nom), h('p', {}, x.description), plan, ...(x.fourni ? [] : [
      h('div', { class: 'actions' }, h('button', {
        type: 'button', class: 'bord', 'data-cle': 'mp_exporter', onclick: () => void agir(async () => {
          const c = await invoke<string | null>('dialogue', {
            genre: 'nouveau',
            titre: t('mp_exporter'),
            nom: `${x.nom}.catulla-modele`
          });
          if (c)
            await invoke('modele_exporter', {
              id: x.id,
              chemin: c.endsWith('.catulla-modele') ? c : c + '.catulla-modele'
            });
        })
      }, t('mp_exporter')), h('button', {
        type: 'button', class: 'bord', 'data-cle': 'mp_supprimer', onclick: () => void agir(async () => {
          if (await confirmer(t('mp_supprimer_sur', { n: x.nom }), 'supprimer')) {
            await invoke('modele_supprimer', { id: x.id });
            cour = nu;
          }
        })
      }, t('mp_supprimer')))
    ]));
    if (x.id) void invoke<[number, string][]>('modele_apercu', { id: x.id, fourni: x.fourni }).then(v => {
      if (k === n)
        plan.replaceChildren(...v.slice(0, 80).map(([p, s]) => h('div', {
          class: p ? '' : 'haut',
          style: `padding-left:${p * 16}px`
        }, s || t('untitled'))), ...(v.length > 80 ? [
          h('div', {}, '…')
        ] : []));
    }).catch(e => avis(erreur(e)));
  }
  const agir = async (f: () => Promise<unknown>) => {
    try {
      await f();
      await lire();
      peindre();
    } catch (e) { avis(erreur(e)); }
  };
  gauche.addEventListener('keydown', e => {
    const i = l.indexOf(cour),
      ordre = [...l.filter(x => x.fourni), ...l.filter(x => !x.fourni)],
      j = ordre.indexOf(cour) + (e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : NaN);
    if (e.key === 'Enter') { e.preventDefault(); valider(); }
    if (i < 0 || !ordre[j]) return;
    e.preventDefault();
    cour = ordre[j];
    peindre();
    gauche.querySelector('.choisi')?.scrollIntoView({ block: 'nearest' });
  });
  try { await lire(); } catch (e) { avis(erreur(e)); l = [nu]; }
  peindre();
  const importer = h('button', {
    type: 'button', class: 'bord', 'data-cle': 'mp_importer', onclick: () => void agir(async () => {
      const c = await invoke<string | null>('dialogue', { genre: 'modele', titre: t('mp_importer'), nom: '' });
      if (c) cour = await invoke<Info>('modele_importer', { chemin: c });
    })
  }, t('mp_importer'));
  return boite<Info>(t('nouveau_projet').replace('…', ''), [
    h('div', { class: 'styles-boite modeles' }, h('div', {}, gauche, h('div', { class: 'actions' }, importer)), droite)
  ], [
    { cle: 'annuler_dialogue', valeur: () => null as unknown as Info },
    { cle: 'mp_creer', valeur: () => cour, fort: true }
  ], 'large');
}
/** Fait un modèle du projet ouvert ; un nom déjà pris propose de remplacer, ce qui révise le modèle. */
export async function modeleDuProjet() {
  if (!S.P || !await assurer()) return;
  const nom = h('input', { type: 'text', name: 'nom', value: S.P.manifeste.titre }),
    desc = h('textarea', { name: 'description', rows: 3 }), textes = inter({ name: 'textes' });
  setTimeout(() => nom.select());
  if (!await boite(t('modele_projet').replace('…', ''), [
    champ('nom', nom),
    h('label', { class: 'champ colonne' }, h('span', {}, t('mp_description')), desc),
    champ('mp_textes', textes),
    h('p', { class: 'note' }, t('mp_aide'))
  ], [{ cle: 'annuler_dialogue', valeur: () => false }, { cle: 'valider', valeur: () => true, fort: true }]))
    return;
  const faire = (remplacer: boolean) => enFile(() => invoke<Info>('modele_enregistrer', {
    nom: nom.value.trim(),
    description: desc.value.trim(),
    textes: textes.checked,
    remplacer
  }));
  try { await faire(false); } catch (e) {
    if ((e as { code?: string }).code !== 'modele_existe') { avis(erreur(e)); return; }
    if (!await confirmer(t('mp_remplacer', { n: nom.value.trim() }), 'remplacer')) return;
    try { await faire(true); } catch (x) { avis(erreur(x)); return; }
  }
  avis(t('mp_fait', { n: nom.value.trim() }), 7000);
}

