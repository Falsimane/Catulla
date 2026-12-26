// D'un projet à l'autre : copier des documents ailleurs, ou reprendre ici un projet entier.
import { invoke, type Effet, type Reglages } from './api.ts';
import { attendreBoite, avis, boite, champ, h } from './dom.ts';
import { enFile, enregistrer, estRacine, fiches, nomDe, recevoir, S } from './etat.ts';
import * as A from './arbre.ts';
import { reveler } from './classeur.ts';
import { appliquerStyles } from './feuille.ts';
import { prefs } from './preferences.ts';
import { base, ouvrirProjet } from './projets.ts';
import { erreur, t, type Cle } from './textes.ts';
interface Bilan { documents: number; poses: string[]; crees: string[]; liens: number; versions: number }
type Ou = 'manuscrit' | 'recherche' | 'modeles';
const AUTRE = '#autre', NEUF = '#neuf', option = (v: string, n: string) => h('option', { value: v }, n);
/** Projets connus qui existent encore, sauf celui-ci. */
async function voisins(): Promise<string[]> {
  const l = [...new Set([...prefs.favoris, ...prefs.recents])].filter(c => c !== S.P?.chemin),
    d = await invoke<(number | null)[]>('dates', { chemins: l });
  return l.filter((_, i) => d[i] != null);
}
const dossier = (titre: Cle) => invoke<string | null>('dialogue', {
  genre: 'dossier',
  titre: t(titre).replace('…', ''),
  nom: ''
});
/** Ce que le transfert a dû ajouter ou laisser ; vide quand il n'y a rien à en dire. */
const suites = (b: Bilan): string[] => [
  b.crees.length ? t('ev_crees', { l: [...new Set(b.crees)].join(', ') }) : '',
  b.liens ? t('ev_liens', { n: b.liens }) : '',
  b.versions ? t('ev_versions', { n: b.versions }) : ''
].filter(Boolean);
/** L'autre projet reçoit des copies ; celui-ci ne change pas. */
export async function envoyerAilleurs(ids: string[]) {
  const l = ids.filter(i => fiches.has(i) && !estRacine(i));
  if (!l.length) return;
  const v = await voisins(),
    ou = h('select', { name: 'ou' }, ...(['manuscrit', 'recherche', 'modeles'] as Ou[]).map(x => option(
      x,
      t(`ev_${x}` as Cle)
    ))),
    projet = h('select', { name: 'projet' }, ...v.map(c => option(c, base(c))), option(AUTRE, t('ev_autre')),
      option(NEUF, t('ev_neuf'))),
    n = new Set(l.flatMap(i => A.descendants(A.trouver(S.arbre, i)!))).size;
  if (!await boite(t('envoyer_projet').replace('…', ''), [
    h('p', {}, l.length === 1
      ? t(n > 1 ? 'ev_un_sous' : 'ev_un', { n: nomDe(l[0])[0], d: n - 1 })
      : t('ev_plusieurs', { n })),
    champ('ev_projet', projet),
    champ('ev_ou', ou),
    h('p', { class: 'note' }, t('ev_aide'))
  ], [{ cle: 'annuler_dialogue', valeur: () => false }, { cle: 'ev_copier', valeur: () => true, fort: true }]))
    return;
  let chemin: string | null = projet.value, neuf: string | null = null;
  if (chemin === AUTRE) chemin = await dossier('ev_autre'); else if (chemin === NEUF) {
    const c = await invoke<string | null>('dialogue', {
      genre: 'nouveau',
      titre: t('nouveau_projet'),
      nom: l.length === 1 ? nomDe(l[0])[0].slice(0, 60) : t('nouveau_projet').replace('…', '')
    });
    chemin = c && (c.endsWith('.catulla') ? c : c + '.catulla');
    neuf = c && base(c);
  }
  if (!chemin || !await enregistrer()) return;
  const vers = chemin, fin = attendreBoite(t('ev_encours'));
  let b: Bilan;
  try {
    b = await enFile(() => invoke<Bilan>('envoyer_vers_projet', { ids: l, chemin: vers, neuf, ou: ou.value }));
  } catch (e) { fin(); avis(`${base(vers)} : ${erreur(e)}`, 9000); return; }
  fin();
  if (neuf) prefs.recents = [...prefs.recents.slice(0, 1), vers, ...prefs.recents.slice(1)].slice(0, 12);
  const s = suites(b), fait = t('ev_fait', { n: b.documents, r: base(vers) });
  if (!s.length) { avis(fait, 8000, { nom: t('ev_ouvrir'), faire: () => void ouvrirProjet(vers) }); return; }
  if (await boite(t('envoyer_projet').replace('…', ''), [
    h('p', {}, fait),
    h('ul', { class: 'bilan' }, ...s.map(x => h('li', {}, x)))
  ], [{ cle: 'ev_ouvrir', valeur: () => true }, { cle: 'fermer', valeur: () => false, fort: true }]))
    await ouvrirProjet(vers);
}
/** L'autre projet n'est que lu. Tout arrive en une opération, que Ctrl+Z défait. */
export async function reprendreAutre() {
  const v = await voisins();
  let chemin: string | null = AUTRE;
  const projet = h('select', { name: 'projet' }, ...v.map(c => option(c, base(c))), option(AUTRE, t('ev_autre')));
  if (!await boite(t('reprendre_projet').replace('…', ''), [
    champ('rp_projet', projet),
    h('p', { class: 'note' }, t('rp_aide'))
  ], [{ cle: 'annuler_dialogue', valeur: () => false }, { cle: 'rp_reprendre', valeur: () => true, fort: true }]))
    return;
  chemin = projet.value === AUTRE ? await dossier('ev_autre') : projet.value;
  if (!chemin) return;
  const source = chemin, fin = attendreBoite(t('ev_encours'));
  const r = await recevoir(() => invoke<{ bilan: Bilan; effet: Effet; reglages: Reglages }>('reprendre_projet', {
    chemin: source
  }));
  fin();
  if (!r) return;
  S.P!.manifeste.reglages = r.reglages;
  appliquerStyles();
  if (r.bilan.poses[0]) reveler(r.bilan.poses[0]);
  await boite(t('reprendre_projet').replace('…', ''), [
    h('p', {}, t('rp_fait', { n: r.bilan.documents, r: base(source) })),
    h('ul', { class: 'bilan' }, ...suites(r.bilan).map(x => h('li', {}, x))),
    h('p', { class: 'note' }, t('rp_defaire'))
  ], [{ cle: 'fermer', valeur: () => null, fort: true }]);
}
