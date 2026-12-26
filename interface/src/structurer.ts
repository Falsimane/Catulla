// Ouvrir, créer, scinder, réunir, jeter : ce que l'on fait aux documents depuis le poste.
import { Volet } from './volet.ts';
import {
  aEcrire, assurer, annulerOp, conteneur, dansCorbeille, dire, enfantsDe, enFile, enregistrer, estRacine,
  estTrait, fiches, fixes, lecture, modifier, nomDe, operer, oublierDoc, poser, racines, S,
  sansTexte, uuid, viderPiles
} from './etat.ts';
import { accueillant, hoteVolet, redessiner, retenirProjet } from './cloisons.ts';
import { choisis, courant, poste, volets } from './poste.ts';
import { fermerBulle } from './notes.ts';
import { avis, boite, h } from './dom.ts';
import { type Cle, erreur, t } from './textes.ts';
import { fermerTrouver, finRecherche } from './trouver.ts';
import { montrerCollection } from './collections.ts';
import * as A from './arbre.ts';
import { copier as copierModele, modelePour } from './modeles.ts';
import { choisir, elArbre, renommer } from './classeur.ts';
import { type Complet, invoke, type Operation } from './api.ts';
import type { Bloc } from './schema.ts';
import { copies } from './gestes.ts';

// ——— Ouvrir, créer, transformer ———
/** `garder` : le classeur garde son choix, et le volet actif le reste. */
export async function ouvrir(ids: string | string[], o: {
  volet?: Volet;
  pos?: number;
  garder?: boolean
} = {}): Promise<void> {
  const l = (Array.isArray(ids) ? ids : [ids]).filter(i => fiches.has(i) && !estTrait(i));
  if (!S.P || !l.length) return;
  const v = o.volet ?? accueillant(poste.actif);
  if (!v) return;
  if (v !== poste.actif && !o.garder) hoteVolet.activer(v);
  if (aEcrire()) void enregistrer();
  fermerBulle(false);
  try { await v.ouvrir(l, o.pos != null ? { curseur: { doc: l[0], pos: o.pos } } : {}); } catch (e) {
    avis(erreur(e));
    return;
  }
  if (!o.garder && (l.some(i => !S.choix.has(i)) || S.choix.size !== l.length)) {
    S.choix = new Set(l);
    S.ancre = l[0];
  }
  fermerTrouver(false);
  dire('courant', 'pied');
  retenirProjet();
}
/** `modele` : absent, celui du dossier où l'on crée ; `null`, une page vide. */
export async function creer(genre: 'texte' | 'dossier' | 'separateur', haut = false, modele?: string | null) {
  if (!S.P || lecture()) return;
  if (poste.actif.vue === 'graphe' && genre === 'texte') { poste.actif.graphe.suivante(); return; }
  finRecherche();
  montrerCollection('');
  const id = uuid(),
    trait = genre === 'separateur',
    vue = poste.actif.vue === 'liege' || poste.actif.vue === 'plan',
    dansVue = vue && S.contexte === 'vue' && !haut && !trait;
  if (dansVue) poste.actif.affichage.defiltrer();
  const e = await operer(() => {
    let p: A.Place; const sel = S.contexte === 'texte' ? courant() : S.choix.has(S.ancre) ? S.ancre : courant();
    if (haut) {
      const a = sel && !dansCorbeille(sel) ? A.ancetres(S.arbre, sel)[0] ?? sel : racines().recherche;
      p = { parent: '', rang: A.place(S.arbre, a)!.rang + 1 };
    }
    else if (dansVue && poste.actif.sel.length === 1) {
      const c = poste.actif.sel[0];
      p = sel !== c && poste.actif.ordre().includes(sel) ? {
        parent: A.place(S.arbre, sel)!.parent,
        rang: A.place(S.arbre, sel)!.rang + 1
      } : { parent: c, rang: enfantsDe(c).length };
    }
    else if (trait && sel && !estRacine(sel) && !dansCorbeille(sel)) {
      const x = A.place(S.arbre, sel)!;
      p = { parent: x.parent, rang: x.rang + 1 };
    }
    else p = A.placeNouveau(S.arbre, sel && !dansCorbeille(sel) ? sel : undefined, conteneur, racines().manuscrit);
    if (p.parent) S.ouverts.add(p.parent);
    const mod = genre !== 'texte' || haut ? null : modele === undefined ? modelePour(p.parent) : modele;
    if (mod) {
      const c = copierModele(mod, id, { titre: fiches.get(mod)!.titre });
      return { nom: 'creer', arbre: A.inserer(S.arbre, p, [c.noeud]), nouveaux: c.nouveaux };
    }
    return { nom: 'creer', arbre: A.inserer(S.arbre, p, [{ id }]), nouveaux: [{ id, champs: { genre, titre: '' } }] };
  }); if (!e) return;
  if (dansVue) {
    S.choix = new Set([id]);
    S.ancre = id;
    redessiner();
    poste.actif.editerTitre(id);
  } else if (trait) { choisir(id); renommer(id); } else { choisir(id); await ouvrir(id); renommer(id, true); }
}
export async function scinder(titre: boolean) {
  const v = poste.actif, id = uuid();
  if (v.vue !== 'texte') { avis(t('scinder_ou')); return; }
  let de = '';
  const seul = v.ed.ids.length === 1;
  const e = await operer(() => {
    const c = v.ed.couper(titre);
    if (!c || estRacine(c.id)) { avis(t(titre ? 'scinder_selection' : 'scinder_ou')); return null; }
    de = c.id;
    // Un document qui a des sous-documents garde l'ordre de lecture : la suite devient son premier enfant.
    const p = A.place(S.arbre, c.id)!,
      ou = enfantsDe(c.id).length ? { parent: c.id, rang: 0 } : { parent: p.parent, rang: p.rang + 1 };
    return {
      nom: 'scinder',
      arbre: A.inserer(S.arbre, ou, [{ id }]),
      nouveaux: [
        { id, copieDe: c.id, champs: { genre: 'texte', contenu: c.apres, titre: c.titre, synopsis: '', notes: [] } }
      ],
      modifs: [{ id: c.id, champs: { contenu: c.avant } }]
    };
  });
  if (!e) return;
  if (seul) await ouvrir(id); else { await v.suivre(); v.ed.aller({ doc: id, pos: 1 }); }
  v.focus();
  avis(t('scinde', { n: nomDe(de)[0] }), 6000, { nom: t('annuler'), faire: () => void annulerOp() });
}
export async function fusionner() {
  let l = [...S.choix];
  const ordre = A.aplatir(S.arbre).map(x => x.id);
  if (S.contexte === 'texte' || l.length < 2) {
    const c = courant() || l[0], s = voisin(c, 1);
    l = c && s ? [c, s] : [];
  }
  l = ordre.filter(i => l.includes(i));
  if (l.length < 2 || l.some(i => estRacine(i) || dansCorbeille(i) || sansTexte(i))) {
    avis(t('fusionner_ou'));
    return;
  }
  const e = await operer(async () => {
    const arbre = A.fusionner(S.arbre, l, racines().corbeille, fixes());
    if (!arbre) return null;
    const m = new Map((await invoke<Complet[]>('lire_plusieurs', { ids: l })).map(d => [d.id, d])),
      d = l.map(i => m.get(i)!),
      plein = (b: Bloc[]) => b.some(x => x.type !== 'paragraphe' || (x.content as unknown[])?.length),
      unir = (k: 'contenu' | 'notes') => d.flatMap(x => plein(x[k]) ? x[k] : []);
    return {
      nom: 'fusionner',
      arbre,
      modifs: [
        {
          id: l[0],
          champs: {
            contenu: unir('contenu'),
            notes: unir('notes'),
            synopsis: d.map(x => x.synopsis.trim()).filter(Boolean).join('\n\n'),
            motsCles: [...new Set(l.flatMap(i => fiches.get(i)!.motsCles))]
          }
        }
      ],
      instantanes: l.slice(1).map(i => [i, l[0]])
    } as Operation;
  });
  if (!e) return;
  const texte = S.contexte === 'texte';
  for (const v of volets) if (v.sel.some(i => l.includes(i))) await v.ouvrir([l[0]]);
  choisir(l[0]);
  if (texte) poste.actif.focus();
  redessiner();
  avis(t('fusionnes', { n: l.length }), 6000, { nom: t('annuler'), faire: () => void annulerOp() });
}
export async function dupliquer(avec: boolean) {
  const l = choisis().filter(i => !estRacine(i)); if (!l.length) return; const neufs: string[] = [];
  await operer(() => {
    let a = S.arbre;
    const c = copies(l, avec, i => t('copie_de', { n: fiches.get(i)!.titre || nomDe(i)[0] }));
    l.forEach((i, k) => {
      const p = A.place(a, i)!;
      neufs.push(c.noeuds[k].id);
      a = A.inserer(a, { parent: p.parent, rang: p.rang + 1 }, [c.noeuds[k]]);
    });
    return { nom: 'dupliquer', arbre: a, nouveaux: c.nouveaux };
  });
  if (neufs.length && fiches.has(neufs[0])) { S.choix = new Set(neufs); S.ancre = neufs[0]; redessiner(); }
}
export async function grouper() {
  const l = choisis(), id = uuid();
  const e = await operer(() => {
    const arbre = A.grouper(S.arbre, l, id, fixes());
    return arbre && { nom: 'grouper', arbre, nouveaux: [{ id, champs: { genre: 'dossier', titre: '' } }] };
  });
  if (e) { S.ouverts.add(id); choisir(id); renommer(id); }
}
export const degrouper = async () => {
  const i = choisis()[0];
  if (!await poser(() => A.degrouper(S.arbre, i, racines().corbeille, fixes()), 'degrouper')) avis(t('degrouper_ou'));
};
export const convertir = () => modifier(choisis().filter(i => !estRacine(i) && !sansTexte(i)), f => ({
  genre: f.genre === 'dossier' ? 'texte' : 'dossier'
}), 'convertir');
export async function jeter() {
  const l = choisis();
  if (l.length && jetes().length === l.length) return supprimerDef();
  const n = l.length === 1 ? nomDe(l[0])[0] : '';
  if (await poser(() => A.jeter(S.arbre, l, racines().corbeille, fixes()), 'jeter'))
    avis(l.length === 1 ? t('jete', { n }) : t('jetes', { n: l.length }), 5000, {
      nom: t('annuler'),
      faire: () => void annulerOp()
    });
}
/** Ce que l'on a choisi dans la corbeille ; jamais la corbeille elle-même. */
export const jetes = () => choisis().filter(i => dansCorbeille(i) && !estRacine(i));
export const restaurer = () => poser(() => {
  let b: A.Arbre | null = S.arbre;
  for (const i of jetes()) b = b && A.restaurer(b, i, racines().corbeille, racines().manuscrit, fixes());
  return b === S.arbre ? null : b;
}, 'restaurer');
export async function vider() {
  const n = dansLaCorbeille();
  if (n && !lecture() && await sansRetour(t('confirmer_vider', { n }), 0, 'oui_vider')) await effacer();
}
export const dansLaCorbeille = () => S.P ? A.descendants(A.trouver(S.arbre, racines().corbeille)!).length - 1 : 0;
/** Rien ne s'efface sans cette question, qui dit ce qui part et ce qui reste. */
const sansRetour = async (question: string, dessous: number, cle: Cle) => (await boite<boolean>('Catulla', [
  h('p', {}, question, dessous > 0 && ' ' + t('suppr_avec', { n: dessous })),
  h('p', { class: 'note' }, t('suppr_aide'))
], [
  { cle: 'annuler_dialogue', valeur: () => false },
  { cle, valeur: () => true, fort: true }
], 'question grave')) === true;
/** Efface du disque : des documents de la corbeille, ou tout ce qu'elle contient. Le noyau refuse ce qui n'y est pas. L'annulation n'a plus de quoi revenir en arrière : ses piles sont vidées. */
async function effacer(ids?: string[]): Promise<boolean> {
  if (!await assurer()) return false;
  try {
    const r = await enFile(() => invoke<{ ids: string[]; arbre: A.Arbre }>(
      ids ? 'supprimer_documents' : 'vider_corbeille',
      ids ? {
        ids
      } : {}
    ));
    S.arbre = r.arbre;
    viderPiles();
    for (const i of r.ids) { oublierDoc(i); S.choix.delete(i); }
    if (!S.choix.has(S.ancre)) S.ancre = [...S.choix][0] ?? '';
    for (const v of volets) { v.passe = v.passe.filter(e => e.sel.some(i => fiches.has(i))); await v.suivre(); }
    dire('arbre', 'courant');
    avis(t('supprimes', { n: r.ids.length }), 4000);
    return true;
  } catch (e) { avis(erreur(e)); return false; }
}
export async function supprimerDef() {
  if (lecture()) return;
  const l = jetes();
  if (!l.length) { if (S.choix.has(racines().corbeille)) return vider(); avis(t('suppr_ou')); return; }
  const tous = l.reduce((n, i) => n + A.descendants(A.trouver(S.arbre, i)!).length, 0),
    p = A.place(S.arbre, l[0])!,
    freres = enfantsDe(p.parent),
    suite = [...freres.slice(p.rang), ...freres.slice(0, p.rang).reverse()].find(i => !l.includes(i)) ?? p.parent,
    texte = S.contexte === 'texte', montraient = volets.filter(v => l.some(i => v.sel.includes(i)));
  if (!await sansRetour(l.length === 1 ? t('confirmer_suppr', {
    n: nomDe(l[0])[0]
  }) : t('confirmer_suppr_n', { n: l.length }), tous - l.length, 'supprimer_oui') || !await effacer(l))
    return;
  choisir(suite);
  for (const v of montraient) await ouvrir(suite, { volet: v, garder: true });
  if (!texte) elArbre.focus();
}
/** Document voisin dans l'ordre de lecture ; les dossiers sans texte sont sautés. */
export function voisin(id: string, sens: -1 | 1): string | undefined {
  const haut = A.ancetres(S.arbre, id)[0] ?? id, n = A.trouver(S.arbre, haut);
  if (!n) return;
  const l = A.descendants(n);
  for (let i = l.indexOf(id) + sens; i >= 0 && i < l.length; i += sens) {
    const f = fiches.get(l[i])!;
    if (!sansTexte(l[i]) && !(f.vide && f.genre === 'dossier')) return l[i];
  }
}
export async function allerVoisin(sens: -1 | 1) {
  const c = courant(), s = c && voisin(c, sens);
  if (!s) return;
  if (poste.actif.vue === 'texte'
    && poste.actif.ed.ids.includes(s)
    && poste.actif.ed.ids.length > 1) poste.actif.ed.aller({
      doc: s,
      pos: 1
    }); else await ouvrir(s, { volet: poste.actif });
}
