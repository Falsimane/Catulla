// État de l'application, enregistrement et opérations sur la structure. Aucune vue ici : elles écoutent.
import { debut, fin } from './attente.ts';
import * as A from './arbre.ts';
import {
  invoke, type Champs, type Complet, type Effet, type Fiche, type Liste, type Operation,
  type Projet, type Valeur
} from './api.ts';
import { avis } from './dom.ts';
import { erreur, t, type Cle } from './textes.ts';
import { fermerHistoires, imposer, oublier, profondeurs, sectionDe, vivants, type Vivant } from './etats.ts';
import { compteDe, soignes, texteDe } from './schema.ts';
import { prefs } from './preferences.ts';
export const S = {
  P: null as Projet | null,
  arbre: [] as A.Arbre,
  choix: new Set<string>(),
  ancre: '',
  ouverts: new Set<string>(),
  avecInst: new Set<string>(),
  echec: '',
  annuler: null as string | null,
  retablir: null as string | null,
  occupe: 0,
  contexte: 'classeur' as 'classeur' | 'vue' | 'texte'
};
export const fiches = new Map<string, Fiche>();
/** « mots » : seuls des comptes ont changé, l'arborescence et les noms restent. */
export type Evt = 'arbre' | 'mots' | 'choix' | 'courant' | 'pied' | 'inst';
const ecoute = new Map<Evt, (() => void)[]>();
export const quand = (e: Evt, f: () => void) => { ecoute.set(e, [...(ecoute.get(e) ?? []), f]); };
export const dire = (...l: Evt[]) => { for (const e of l) for (const f of ecoute.get(e) ?? []) f(); };
/** Ce qui vient d'être fait : une commande lancée, un livre produit. Le didacticiel écoute ; personne d'autre n'en dépend. */
export const temoins = new Set<(quoi: string) => void>(),
  temoigner = (quoi: string) => { for (const f of temoins) f(quoi); };
export const racines = () => S.P!.manifeste.racines,
  fixes = () => Object.values(racines()),
  estRacine = (i: string) => fixes().includes(i), lecture = () => !!S.P?.rapport.lectureSeule;
export const enfantsDe = (i: string) => A.fils(S.arbre, i).map(n => n.id),
  dansCorbeille = (i: string) => !!S.P && (i === racines().corbeille || A.ancetres(
    S.arbre,
    i
  ).includes(racines().corbeille)),
  dansManuscrit = (i: string) => i === racines().manuscrit || A.ancetres(S.arbre, i).includes(racines().manuscrit);
/** Un trait du classeur sépare des groupes ; il ne s'ouvre pas, ne contient rien et ne se compile pas. */
export const estTrait = (i: string) => fiches.get(i)?.genre === 'separateur',
  sansTexte = (i: string) => estTrait(i) || fiches.get(i)?.genre === 'media';
export const conteneur = (i: string) => fiches.get(i)?.genre === 'dossier';
export const groupe = (i: string) => conteneur(i) || enfantsDe(i).length > 0;
/** Nom affiché, et s'il est tiré du texte faute de titre. */
export const nomDe = (i: string): [string, boolean] => {
  const f = fiches.get(i);
  if (!f) return ['', true];
  const v = f.titre || f.synopsis.split('\n')[0] || f.extrait.split('\n')[0];
  return [f.titre || (v ? v.slice(0, 50) : t('untitled')), !f.titre];
};
export const liste = (k: Liste): Valeur[] => S.P?.manifeste.reglages[k] ?? [];
export const valeur = (k: Liste, id: string | null | undefined) => id ? liste(k).find(v => v.id === id) : undefined;
export const uuid = (): string => {
  const o = crypto.getRandomValues(new Uint8Array(16));
  o[6] = o[6] & 15 | 64;
  o[8] = o[8] & 63 | 128;
  const x = [...o].map(b => b.toString(16).padStart(2, '0')).join('');
  return [x.slice(0, 8), x.slice(8, 12), x.slice(12, 16), x.slice(16, 20), x.slice(20)].join('-');
};

// ——— Enregistrement : file unique, reprise automatique en cas d'échec ———
/** Textes à écrire (« notes:ID » pour les notes d'un document) et champs de fiche à écrire. */
export const sales = new Set<string>();
const champs = new Map<string, Champs>();
let minuterie = 0, file: Promise<unknown> = Promise.resolve();
export const depuisCtrlS = new Set<string>();
export const enFile = <T>(f: () => Promise<T>): Promise<T> => {
  const p = file.then(f);
  file = p.catch(() => { });
  return p;
};
export const attendreFile = () => file;
export const aEcrire = () => sales.size + champs.size > 0;
const planifier = () => { minuterie ||= window.setTimeout(() => void enregistrer(1), prefs.delai * 1000); };
export function change(id: string) { sales.add(id); if (!id.startsWith('notes:')) depuisCtrlS.add(id); planifier(); }
/** Champ de fiche modifié à la main : visible partout aussitôt, écrit avec le reste. Redessiner après l'image serait plus lent (mesuré : 31 ms contre 24). */
export function noter(id: string, c: Champs) {
  const f = fiches.get(id);
  if (!f || lecture()) return;
  Object.assign(f, c);
  champs.set(id, { ...champs.get(id), ...c });
  planifier();
  dire('arbre');
}
/** Ce qui n'a pas pu être écrit, en clair : titre de chaque document, puis son texte ou ses notes. */
export const nonEcrits = () => [...new Set([...sales, ...champs.keys()])].map(cle => {
  const id = cle.replace('notes:', ''), n = sectionDe(cle), s = champs.get(cle)?.synopsis;
  return [`# ${nomDe(id)[0]}`, s, n && texteDe(n)].filter(Boolean).join('\n\n');
}).join('\n\n\n');
type Ecrit = { modifie: number; conflit: string | null };
/** Écrit un document. Si le noyau a dû lâcher le projet après une panne, on le rouvre et on recommence une fois. */
async function ecrireDoc(id: string, champs: object): Promise<Ecrit> {
  try { return await invoke<Ecrit>('enregistrer', { id, champs }); }
  catch (e) {
    if ((e as { code?: string }).code !== 'aucun_projet' || !S.P) throw e;
    await invoke('ouvrir_projet', { chemin: S.P.chemin, lecture: false });
    return invoke<Ecrit>('enregistrer', { id, champs });
  }
}
/** Rend faux seulement si l'écriture échoue : une touche arrivée pendant qu'on écrivait vaut un tour de plus, pas un échec. */
export function enregistrer(tours = 8): Promise<boolean> {
  clearTimeout(minuterie); minuterie = 0;
  return enFile(async () => {
    let vu = 0, echec = '';
    for (let i = 0; i < tours && !echec && (!i || aEcrire()); i++)
      for (const cle of new Set([...sales, ...champs.keys()])) {
        const notes = cle.startsWith('notes:'),
          id = notes ? cle.slice(6) : cle, n = sales.has(cle) ? sectionDe(cle) : null, x = champs.get(cle);
        sales.delete(cle);
        champs.delete(cle);
        if ((!n && !x) || !fiches.has(id)) continue;
        try {
          if (n && soignes.has(cle)) {
            await invoke('prendre_instantanes', { ids: [id], titre: t('avant_soin') });
            S.avecInst.add(id);
            soignes.delete(cle);
          }
          const r = await ecrireDoc(id, { ...x, ...(n ? { [notes ? 'notes' : 'contenu']: n.content.toJSON() } : {}) });
          const f = fiches.get(id);
          if (f) f.modifie = r.modifie;
          if (r.conflit) { S.avecInst.add(id); avis(t('conflit'), 12000); dire('inst'); }
        }
        catch (e) {
          if (n) sales.add(cle);
          if (x) champs.set(cle, { ...x, ...champs.get(cle) });
          echec = erreur(e);
          // Le disque est en cause : inutile d'insister. Sinon, un document qui ne passe pas n'empêche pas les autres.
          if ([
            'disque_plein', 'acces_refuse', 'aucun_projet', 'projet_absent'
          ].includes((e as { code?: string }).code ?? ''))
            break;
        }
        if (n && !notes) vu = Math.max(vu, compterFiche(id, n));
      }
    S.echec = echec;
    if (echec) minuterie ||= window.setTimeout(() => void enregistrer(), 5000);
    if (vu) dire(vu > 1 ? 'arbre' : 'mots');
    dire('pied');
    return !aEcrire();
  });
}
/** Enregistre avant une action qui part de ce qui est sur le disque. Faux : le texte n'a pas pu s'écrire, c'est dit, et l'action n'a pas lieu. */
export async function assurer(): Promise<boolean> {
  if (await enregistrer()) return true;
  avis(t('rien_fait', { e: S.echec }), 9000);
  return false;
}
/** 0 : rien de neuf ; 1 : les comptes seulement ; 2 : l'icône ou le nom affiché aussi. */
function compterFiche(id: string, n: Parameters<typeof texteDe>[0]): number {
  const f = fiches.get(id);
  if (!f) return 0;
  const c = compteDe(n),
    vide = !c.signes,
    ex = vide ? '' : texteDe(n).trim().slice(0, 60),
    x = f.vide !== vide || (!f.titre && f.extrait !== ex) ? 2 : f.mots !== c.mots || f.signes !== c.signes ? 1 : 0;
  Object.assign(f, { vide, extrait: ex, mots: c.mots, signes: c.signes });
  return x;
}
export function oublierTout() {
  sales.clear();
  champs.clear();
  depuisCtrlS.clear();
  clearTimeout(minuterie);
  minuterie = 0;
  faits.length = defaits.length = 0;
  S.annuler = S.retablir = null;
  S.echec = '';
  soignes.clear();
  oublier();
}
export function oublierDoc(i: string) {
  fiches.delete(i);
  sales.delete(i);
  sales.delete('notes:' + i);
  champs.delete(i);
  depuisCtrlS.delete(i);
  S.choix.delete(i);
  S.avecInst.delete(i);
  oublier(i);
  oublier('notes:' + i);
}

// ——— Opérations : une à la fois, toujours annulables ———
let chaine: Promise<unknown> = Promise.resolve();
/** Attend la fin des opérations en cours. À ne jamais appeler depuis l'une d'elles. */
export const attendreOperations = () => chaine;
type Marque = Map<Vivant, number>;
const faits: Marque[] = [], defaits: Marque[] = [];
/** Pendant une opération, la frappe attend : le texte écrit et le texte affiché ne peuvent pas diverger. */
const seul = <T>(f: () => Promise<T>): Promise<T | null> => {
  const p = chaine.then(async () => {
    if (!S.P || lecture()) return null;
    S.occupe++;
    debut();
    try {
      if (!await assurer()) return null;
      return await f();
    } catch (e) { avis(erreur(e), 8000); return null; } finally { S.occupe--; fin(); dire('arbre'); }
  });
  chaine = p;
  return p;
};
async function absorber(e: Effet) {
  S.arbre = e.arbre;
  for (const [k, v] of Object.entries(e.reglages ?? {})) {
    const r = S.P!.manifeste.reglages as Record<string, unknown>;
    if (v === null) delete r[k]; else r[k] = v;
  }
  S.annuler = e.annuler;
  S.retablir = e.retablir;
  for (const f of e.fiches) fiches.set(f.id, Object.assign(f, champs.get(f.id)));
  for (const i of e.retires) oublierDoc(i);
  const l = e.fiches.map(f => f.id).filter(i => sectionDe(i) || sectionDe('notes:' + i));
  if (l.length) for (const d of await invoke<Complet[]>('lire_plusieurs', { ids: l })) {
    imposer(d.id, d.contenu);
    imposer('notes:' + d.id, d.notes);
  }
}
/** Le noyau travaille, puis l'opération prend sa place dans l'ordre des annulations. */
async function jouer<T>(f: () => Promise<T>): Promise<T> {
  fermerHistoires();
  const r = await enFile(f);
  faits.push(profondeurs('fait'));
  if (faits.length > 100) faits.shift();
  defaits.length = 0;
  return r;
}
/** Une opération que le noyau a composée lui-même : il ne reste qu'à en montrer l'effet. */
export const recevoir = <T extends { effet: Effet }>(f: () => Promise<T>): Promise<T | null> => seul(async () => {
  const r = await jouer(f);
  await absorber(r.effet);
  return r;
});
/** Reprend ce qu'un autre programme a changé sur le disque. Le noyau garde d'abord en version ce qu'il remplace ; un texte qui n'a pas pu
 * s'enregistrer n'est pas remplacé du tout. Rend ce qu'il est advenu du classeur, s'il a changé lui aussi. */
export const relireExternes = () => seul(async () => {
  const { fiches: l, classeur } = await enFile(() => invoke<{ fiches: Fiche[]; classeur: 'attend' | 'ecarte' | null }>(
    'relire_externes',
    { garde: t('avant_externe') }
  ));
  if (!l.length) return classeur;
  for (const f of l) { fiches.set(f.id, Object.assign(f, champs.get(f.id))); S.avecInst.add(f.id); }
  for (const d of await invoke<Complet[]>('lire_plusieurs', { ids: l.map(f => f.id) })) {
    imposer(d.id, d.contenu);
    imposer('notes:' + d.id, d.notes);
  }
  dire('inst');
  avis(t('recharge', { n: l.length }), 9000);
  return classeur;
});
export const operer = (f: () => Operation | null | Promise<Operation | null>): Promise<Effet | null> =>
  seul(async () => {
    const op = await f();
    if (!op) return null;
    if (op.arbre && [...fiches.values()].some(x => x.genre === 'separateur' && A.fils(op.arbre!, x.id).length)) {
      avis(t('trait_rien'));
      return null;
    }
    const e = await jouer(() => invoke<Effet>('operer', { op }));
    if (op.instantaneAvant) op.modifs?.forEach(m => S.avecInst.add(m.id));
    op.instantanes?.forEach(([de, vers]) => { if (S.avecInst.has(de)) S.avecInst.add(vers); });
    await absorber(e);
    return e;
  });
const nomOp = (n: string) => { const c = `op_${n}` as Cle; return t(c) || n; };
export const annulerOp = () => seul(async () => {
  const e = await enFile(() => invoke<Effet | null>('annuler_operation', { garde: t('avant_annulation') }));
  if (!e) return null;
  faits.pop();
  defaits.push(profondeurs('defait'));
  await absorber(e);
  avis(t('annule', { n: nomOp(e.nom) }), 2500);
  return e;
});
export const retablirOp = () => seul(async () => {
  const e = await enFile(() => invoke<Effet | null>('retablir_operation', { garde: t('avant_annulation') }));
  if (!e) return null;
  defaits.pop();
  faits.push(profondeurs('fait'));
  await absorber(e);
  avis(t('retabli', { n: nomOp(e.nom) }), 2500);
  return e;
});
/** Ordre chronologique : l'opération est-elle plus récente que la dernière frappe de cet éditeur ? */
export const opAvant = (v: Vivant | null, prof: number) => !!S.annuler && prof <= ((v && faits.at(-1)?.get(v)) ?? 0);
export const opApres = (v: Vivant | null, prof: number) => !!S.retablir && prof <= ((v && defaits.at(-1)?.get(v)) ?? 0);
/** La corbeille vidée, plus rien d'antérieur ne peut être annulé. */
export const viderPiles = () => { faits.length = defaits.length = 0; S.annuler = S.retablir = null; };
export const nbVivants = () => vivants.size;
export const poser = (f: () => A.Arbre | null, nom = 'deplacer') => operer(() => {
  const arbre = f();
  return arbre && { nom, arbre };
});
/** `si` : seulement les fiches qui en ont besoin, au moment où l'opération se fait. */
export const modifier = (
  ids: string[], c: (f: Fiche) => Champs, nom = 'modifier', si: (f: Fiche) => boolean = () => true
) => operer(() => {
  const modifs = ids.filter(i => fiches.has(i) && si(fiches.get(i)!)).map(i => ({ id: i, champs: c(fiches.get(i)!) }));
  return modifs.length ? { nom, modifs } : null;
});
/** Mots de chaque document du manuscrit avec ses sous-documents. Un texte exclu de la compilation montre les siens sans les ajouter au-dessus. */
export function comptes(): Map<string, number> {
  const m = new Map<string, number>();
  if (!S.P) return m;
  const va = (n: A.Noeud): number => {
    const f = fiches.get(n.id);
    let x = 0;
    for (const e of n.enfants ?? []) x += va(e);
    const compte = f?.inclureCompilation ? f.mots : 0;
    m.set(n.id, x + (n.enfants?.length ? compte : f?.mots ?? 0));
    return x + compte;
  };
  const n = A.trouver(S.arbre, racines().manuscrit);
  if (n) va(n);
  return m;
}
/** Documents d'une session de texte, dans l'ordre du manuscrit ; une racine vide n'y figure pas. */
export function sessionDe(sel: string[]): string[] {
  const s = new Set<string>();
  for (const i of sel) { const n = A.trouver(S.arbre, i); if (n) A.descendants(n).forEach(x => s.add(x)); }
  const l = A.aplatir(S.arbre).map(x => x.id).filter(i => s.has(i) && !sansTexte(i));
  if (l.length < 2) return l.length ? l : sel.slice(0, 1);
  const v = l.filter(i => !(estRacine(i) && fiches.get(i)!.vide)); return v.length ? v : l.slice(0, 1);
}
/** Change dès qu'un texte vient d'être écrit : ce qui se compte dans le livre se recompte alors. */
let ecrits = 0; quand('mots', () => { ecrits++; }); export const ecritures = () => ecrits;
