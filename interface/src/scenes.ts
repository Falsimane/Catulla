// Entre le plan et le projet : quelles scènes, quels personnages, et chaque geste en une seule opération annulable.
import * as A from './arbre.ts';
import { type Champs, type Effet, invoke, type Operation } from './api.ts';
import {
  aEcrire, conteneur, enregistrer, estRacine, fiches, fixes, nomDe, operer, racines, S, uuid
} from './etat.ts';
import { copier as copierModele, modelePour } from './modeles.ts';
import { ficheNeuve, personnages } from './repertoire.ts';
import { t } from './textes.ts';
import {
  accorder, type Colonne, enColonnes, lireTrame, marquer, nomsCourts, NOM_MAX, ordreDe, premiereTrame, presentsDe,
  relier, romain, type Trame
} from './trame.ts';

/** Une scène : un texte, ou un dossier qui porte un texte à lui sans rien contenir. */
const estScene = (n: A.Noeud, neuves?: Set<string>) => {
  const f = fiches.get(n.id);
  return !!neuves?.has(n.id) || f?.genre === 'texte'
    || (f?.genre === 'dossier' && !f.vide && !n.enfants?.length && !estRacine(n.id));
};
const scenesSous = (n: A.Noeud, neuves?: Set<string>, l: string[] = []): string[] => {
  if (estScene(n, neuves)) l.push(n.id);
  for (const x of A.enfants(n)) scenesSous(x, neuves, l);
  return l;
};
/** Les scènes d'un arbre, dans l'ordre de lecture. */
export const scenesDe = (a: A.Arbre, neuves?: Set<string>): string[] => {
  const m = A.trouver(a, racines().manuscrit);
  return m ? scenesSous(m, neuves) : [];
};
/** Un livre déjà rangé en parties a ses colonnes toutes trouvées. Des chapitres seuls n'en font pas : il y en aurait trop. */
function parties(): Colonne[] {
  const l = A.fils(S.arbre, racines().manuscrit), dossiers = l.filter(n => conteneur(n.id));
  if (dossiers.filter(n => n.enfants?.some(e => conteneur(e.id))).length < 2)
    return [{ id: 'livre', nom: '', scenes: scenesDe(S.arbre) }];
  const cols: Colonne[] = [];
  let avant: string[] = [];
  for (const n of l) {
    const s = scenesSous(n);
    if (conteneur(n.id)) {
      cols.push({ id: n.id, nom: nomDe(n.id)[0].slice(0, NOM_MAX), scenes: [...avant, ...s] });
      avant = [];
    } else if (cols.length) cols.at(-1)!.scenes.push(...s); else avant.push(...s);
  }
  return cols;
}
/** Le plan du livre, accordé au manuscrit tel qu'il est : une scène ajoutée ou déplacée dans le classeur y a déjà sa place. */
export function trame(): Trame {
  // Demandé plusieurs fois à chaque touche du récit : gardé tant que ni le plan ni la suite des scènes n'ont changé.
  const plan = S.P!.manifeste.reglages.plan, l = scenesDe(S.arbre);
  if (gardee && plan && gardee.plan === plan && gardee.l.length === l.length && gardee.l.every((i, k) => i === l[k]))
    return gardee.t;
  const t = accorder(lireTrame(plan) ?? premiereTrame(parties()), l);
  gardee = { plan, l, t };
  return t;
}
let gardee: { plan: unknown; l: string[]; t: Trame } | null = null;
interface Geste {
  trame?: Trame;
  arbre?: A.Arbre;
  nouveaux?: Operation['nouveaux'];
  modifs?: Operation['modifs'];
  vise?: Map<string, number>;
  seules?: Set<string>
}
/** Le manuscrit et son plan changent ensemble, et s'annulent ensemble. */
export const agir = (nom: string, f: (t: Trame) => Geste | null): Promise<Effet | null> => operer(() => {
  const avant = trame(), g = f(avant);
  if (!g) return null;
  const texte = (n: NonNullable<Operation['nouveaux']>[number]) =>
    (n.champs.genre ?? fiches.get(n.copieDe ?? '')?.genre) === 'texte',
    neuves = new Set((g.nouveaux ?? []).filter(texte).map(n => n.id)),
    p = accorder(g.trame ?? avant, scenesDe(g.arbre ?? S.arbre, neuves), { vise: g.vise, seules: g.seules }),
    presents = Object.fromEntries(Object.entries(p.presents).filter(([i]) => fiches.has(i) || neuves.has(i)));
  return { nom, arbre: g.arbre, nouveaux: g.nouveaux, modifs: g.modifs, reglages: { plan: { ...p, presents } } };
});

// ——— Où va une scène ———
/** Avant ou après une autre ; à défaut, dans une colonne ; à défaut encore, à la fin du livre. */
export interface Vers { avant?: string; apres?: string; colonne?: number }
const apres = (a: A.Arbre, i: string): A.Place => {
  if (A.fils(a, i).length) return { parent: i, rang: 0 };
  const p = A.place(a, i)!;
  return { parent: p.parent, rang: p.rang + 1 };
};
/** Au fond du dernier dossier : le chapitre où l'on en est. */
const dernier = (a: A.Arbre, i: string): A.Place => {
  const l = A.fils(a, i), d = l.at(-1);
  return d && conteneur(d.id) ? dernier(a, d.id) : { parent: i, rang: l.length };
};
function placer(p: Trame, v: Vers): { place: A.Place; colonne: number } {
  const col = (i: string) => p.colonnes.findIndex(c => c.scenes.includes(i)), k = v.colonne;
  if (v.avant && col(v.avant) >= 0) return { place: A.place(S.arbre, v.avant)!, colonne: k ?? col(v.avant) };
  if (v.apres && col(v.apres) >= 0) return { place: apres(S.arbre, v.apres), colonne: k ?? col(v.apres) };
  const m = racines().manuscrit, fin = ordreDe(p).at(-1);
  if (k === undefined || !p.colonnes[k])
    return { place: fin ? apres(S.arbre, fin) : dernier(S.arbre, m), colonne: p.colonnes.length - 1 };
  const c = p.colonnes[k], la = c.scenes.at(-1);
  // Une partie encore vide du manuscrit porte le même identifiant que sa colonne.
  if (!la && conteneur(c.id) && A.ancetres(S.arbre, c.id).includes(m))
    return { place: dernier(S.arbre, c.id), colonne: k };
  const avant = la ?? p.colonnes.slice(0, k).flatMap(x => x.scenes).at(-1),
    suite = p.colonnes.slice(k + 1).flatMap(x => x.scenes)[0];
  return {
    place: avant ? apres(S.arbre, avant) : suite ? A.place(S.arbre, suite)! : dernier(S.arbre, m), colonne: k
  };
}
interface Neuve extends Vers {
  id: string;
  titre?: string;
  /** Scène d'où part la flèche. */
  de?: string;
  /** Scène où va la flèche : la nouvelle s'insère entre les deux. */
  a?: string;
  /** Le fil du livre passe à côté d'elle. */
  seule?: boolean;
  /** Titre donné du même geste à une autre scène. */
  titrer?: { id: string; titre: string }
}
export const ajouter = (n: Neuve): Promise<Effet | null> => agir('creer', p => {
  const { place, colonne } = placer(p, n), mod = modelePour(place.parent),
    c = mod ? copierModele(mod, n.id, { titre: n.titre ?? '' }) : {
      noeud: { id: n.id }, nouveaux: [{ id: n.id, champs: { genre: 'texte', titre: n.titre ?? '' } as Champs }]
    };
  if (place.parent) S.ouverts.add(place.parent);
  let q = p;
  if (n.de && n.a) q = {
    ...p,
    // Le mot dit pourquoi l'on quitte la première scène : il reste avec elle.
    liens: p.liens.flatMap(l => l.de === n.de && l.vers === n.a ? [
      { ...l, vers: n.id },
      { de: n.id, vers: l.vers }
    ] : [l])
  }; else if (n.de) q = { ...p, liens: [...p.liens, { de: n.de, vers: n.id }] };
  return {
    trame: q,
    arbre: A.inserer(S.arbre, place, [c.noeud]),
    nouveaux: c.nouveaux,
    vise: new Map([[n.id, colonne]]),
    ...(n.seule ? { seules: new Set([n.id]) } : {}),
    ...(n.titrer && fiches.has(n.titrer.id) && fiches.get(n.titrer.id)!.titre !== n.titrer.titre
      ? { modifs: [{ id: n.titrer.id, champs: { titre: n.titrer.titre } }] } : {})
  };
});
/** Le début et la fin d'un livre qui n'a encore rien : le reste viendra entre les deux. */
export const commencer = (debut: string, fin: string) => {
  const l = [debut, fin].map(titre => ({ id: uuid(), champs: { genre: 'texte', titre } as Champs }));
  return agir('creer', () => ({
    arbre: A.inserer(S.arbre, dernier(S.arbre, racines().manuscrit), l.map(x => ({ id: x.id }))), nouveaux: l
  }));
};
/** Déplacer une scène dans le plan la déplace dans le livre. */
export const deplacer = (ids: string[], v: Vers) => agir('deplacer', p => {
  if (ids.includes(v.avant ?? v.apres ?? '')) return null;
  const { place, colonne } = placer(p, v), arbre = A.deplacer(S.arbre, ids, place, fixes());
  if (!arbre) return null;
  const mues = new Set(ids.flatMap(i => A.descendants(A.trouver(S.arbre, i) ?? { id: i }))),
    memes = scenesDe(arbre).join() === ordreDe(p).join() && [...mues].every(i =>
      !p.colonnes.some(c => c.scenes.includes(i)) || p.colonnes[colonne].scenes.includes(i));
  return memes ? null : { arbre, vise: new Map([...mues].map((i): [string, number] => [i, colonne])) };
});
export const relierScenes = (de: string, vers: string) => agir('plan_lien', p => {
  const q = relier(p, de, vers);
  return q && { trame: q };
});
/** Change le plan seul. */
export const changer = (nom: 'plan_lien' | 'plan_colonne' | 'plan_present', f: (t: Trame) => Trame | null) =>
  agir(nom, p => { const q = f(p); return q && { trame: q }; });
export const nomAttente = (n: number) => t('gr_acte', { n: romain(n) });

// ——— Qui est là ———
let nommes: Record<string, string[]> = {}, dernierProjet = '';
/** Relit qui paraît dans chaque scène. Rend vrai si quelque chose a changé. */
export async function relirePresents(): Promise<boolean> {
  if (!S.P) return false;
  const c = S.P.chemin, l = personnages();
  // Le noyau lit ce qui est écrit : un synopsis encore en mémoire doit d'abord s'y trouver.
  if (aEcrire()) await enregistrer();
  const courts = nomsCourts(l.map(i => fiches.get(i)?.titre ?? '')),
    n = l.length ? await invoke<Record<string, string[]>>('nommes', { ids: l, courts }) : {};
  if (S.P?.chemin !== c || (dernierProjet === c && JSON.stringify(n) === JSON.stringify(nommes))) return false;
  nommes = n;
  dernierProjet = c;
  return true;
}
const duTexte = (scene: string) => dernierProjet === S.P!.chemin ? nommes[scene] ?? [] : [];
export interface Gens { id: string; nom: string; court: string }
/** Les personnages du projet, puis ceux de chaque scène, dans le même ordre d'une scène à l'autre. */
export function distribution(p: Trame): { tous: Gens[]; de: Map<string, Gens[]> } {
  const ids = personnages(), noms = ids.map(i => nomDe(i)[0]), courts = nomsCourts(noms),
    tous = ids.map((id, k) => ({ id, nom: noms[k], court: courts[k] })), par = new Map(tous.map(g => [g.id, g]));
  return {
    tous,
    de: new Map(ordreDe(p).map(s => [s, presentsDe(p, s, duTexte(s), ids).map(i => par.get(i)!)]))
  };
}
/** Coche ou décoche. Dire la même chose que le texte, c'est s'en remettre à lui. */
export const presenter = (scene: string, fiche: string, oui: boolean) => changer('plan_present', p =>
  marquer(p, scene, fiche, duTexte(scene).includes(fiche) === oui ? undefined : oui));
/** Une fiche neuve, présente dans la scène du même geste. */
export const presenterNeuf = (scene: string, nom: string) => agir('creer', p => {
  const f = ficheNeuve(nom);
  return { trame: marquer(p, scene, f.id, true), arbre: f.arbre, nouveaux: f.nouveaux };
});
/** Une scène dont on sait seulement qu'elle manque. */
export const aTrouver = (i: string) => {
  const f = fiches.get(i);
  return !!f && !f.titre && !f.synopsis.trim() && f.vide;
};
export const nomScene = (i: string) => {
  if (aTrouver(i)) return t('gr_trouver');
  const [n, extrait] = nomDe(i);
  // Sans titre, la scène montre son début : jamais coupé au milieu d'un mot.
  return extrait && n.length > 40 ? n.slice(0, 40).replace(/\s+\S*$/, '') + '…' : n;
};
export { enColonnes, ordreDe };
