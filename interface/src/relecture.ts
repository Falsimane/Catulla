// Relire : mots répétés et impression.
import * as A from './arbre.ts';
import { invoke } from './api.ts';
import { avis, boite, champ, h, inter } from './dom.ts';
import {
  dansCorbeille, dansManuscrit, enfantsDe, enregistrer, fiches, lecture, nomDe, racines, S,
  sansTexte
} from './etat.ts';
import type { Format } from './compilation.ts';
import { garderPrefs, prefs } from './preferences.ts';
import { erreur, t } from './textes.ts';
interface Repetitions {
  mots: number;
  formes: number;
  liste: { mot: string; n: number; docs: number; outil: boolean }[]
}
const nb = (n: number) => n.toLocaleString('fr-FR'),
  plier = (x: string) => x.normalize('NFD').replace(/\p{M}/gu, '').replace(/’/g, "'").toLocaleLowerCase('fr'),
  MONTRES = 400;
const dessous = (l: string[]) => [...new Set(l.flatMap(i => {
  const n = A.trouver(S.arbre, i);
  return n ? A.descendants(n) : [];
}))].filter(i => fiches.has(i) && !sansTexte(i));
/** Mots les plus employés. Un clic montre où, dans la recherche du projet. */
export async function repetitions(choix: string[], chercher: (mot: string, manuscrit: boolean) => void) {
  if (!S.P || (!lecture() && !await enregistrer())) return;
  const un = choix.length === 1 ? nomDe(choix[0])[0] : t('n_documents', { n: choix.length }),
    ou = h('select', {
      name: 'ou',
      'aria-label': t('perimetre'),
      onchange: () => void compter()
    }, h('option', {
      value: 'manuscrit'
    }, t('per_manuscrit')), ...(choix.length ? [h('option', { value: 'choix' }, un)] : []), h('option', {
      value: 'projet'
    }, t('per_projet')));
  const q = h('input', {
    type: 'search',
    name: 'mot',
    placeholder: t('fr_filtrer'),
    'aria-label': t('fr_filtrer'),
    oninput: () => peindre()
  }),
    outils = inter({ name: 'outils', onchange: () => peindre() }),
    z = h('div', { class: 'choix frequences', tabIndex: 0 }), etat = h('p', { class: 'note', role: 'status' });
  let r: Repetitions = { mots: 0, formes: 0, liste: [] }, tour = 0;
  const peindre = () => {
    const m = plier(q.value.trim()),
      l = r.liste.filter(x => m ? plier(x.mot).includes(m) : outils.checked || !x.outil), max = l[0]?.n ?? 1;
    z.replaceChildren(...l.slice(0, MONTRES).map(x => h('button', {
      type: 'button', class: 'mot', 'data-mot': x.mot, title: t('fr_ou', { n: x.mot }), onclick: (e: Event) => {
        (e.target as Element).closest('dialog')!.dispatchEvent(new Event('fermer'));
        chercher(x.mot, ou.value === 'manuscrit');
      }
    }, h('span', {}, x.mot), h('i', {
      style: `width:${Math.max(1, x.n / max * 100)}%`
    }), h('b', {}, nb(x.n)), h('small', {}, t('fr_docs', { n: x.docs })))));
    z.scrollTop = 0;
    etat.textContent = t('fr_bilan', {
      n: r.mots,
      f: r.formes
    }) + (l.length > MONTRES ? ' ' + t('fr_premiers', { n: MONTRES }) : '');
  };
  const compter = async () => {
    const n = ++tour,
      ids = ou.value === 'choix' ? dessous(choix) : dessous(ou.value === 'manuscrit' ? [
        racines().manuscrit
      ] : S.arbre.map(x => x.id)).filter(i => !dansCorbeille(i));
    try {
      const v = await invoke<Repetitions>('repetitions', { ids });
      if (n === tour) { r = v; peindre(); }
    } catch (e) { avis(erreur(e)); }
  };
  await compter();
  await boite(t('frequences').replace('…', ''), [
    h('div', { class: 'deux-champs' }, ou, q),
    h('label', { class: 'champ' }, h('span', {}, t('fr_outils')), outils),
    z,
    etat
  ], [{ cle: 'fermer', valeur: () => null, fort: true }], 'large');
}
/** Mises en page qui ne tirent pas le texte, mais l'histoire. */
const FICHES = '#fiches', PLAN = '#plan';
/** Le bureau montre sa propre boîte d'impression ensuite : imprimante, pages, copies. */
export async function imprimer(courant: string, choix: string[]) {
  if (!S.P || !await enregistrer()) return;
  let formats: Format[];
  try { formats = (await invoke<{ formats: Format[] }>('formats')).formats; } catch (e) { avis(erreur(e)); return; }
  const P = prefs.impression,
    dit = (l: string[]) => l.length === 1 ? nomDe(l[0])[0] : t('n_documents', { n: l.length }),
    l = choix.filter(i => fiches.has(i) && i !== racines().corbeille),
    cour = courant && !sansTexte(courant) && courant !== racines().manuscrit ? [courant] : [],
    autre = l.length && l.join() !== cour.join() && !(l.length === 1 && l[0] === racines().manuscrit) ? l : [];
  const option = (v: string, n: string) => h('option', { value: v }, n),
    quoi = h('select', {
      name: 'quoi'
    }, ...(cour.length ? [
      option('document', dit(cour))
    ] : []), ...(autre.length ? [option('choix', dit(autre))] : []), option('manuscrit', t('im_manuscrit'))),
    mise = h('select', { name: 'mise' }, h('optgroup', { label: t('im_texte') }, ...formats.map(f => option(
      f.id,
      f.nom
    ))), h('optgroup', { label: t('im_histoire') }, option(FICHES, t('im_fiches')), option(PLAN, t('im_plan')))),
    titres = inter({ name: 'titres', checked: P.titres }),
    parFeuille = h('select', { name: 'parFeuille' }, ...[2, 4, 8].map(n => option(String(n), t('im_par', { n })))),
    details = inter({ name: 'details', checked: P.details }),
    aide = h('p', { class: 'note' }),
    lTitres = champ('im_titres', titres),
    lPar = champ('im_feuille', parFeuille),
    lDetails = champ('im_details', details),
    suivre = () => {
      const f = mise.value === FICHES, p = mise.value === PLAN;
      lTitres.hidden = f || p;
      lPar.hidden = !f;
      lDetails.hidden = !f && !p;
      aide.textContent = t(f ? 'im_aide_fiches' : p ? 'im_aide_plan' : 'im_aide');
    };
  mise.addEventListener('change', suivre);
  parFeuille.value = String([2, 4, 8].includes(P.parFeuille) ? P.parFeuille : 4);
  if ([...quoi.options].some(o => o.value === P.quoi)) quoi.value = P.quoi;
  mise.value = [FICHES, PLAN].includes(P.mise) || formats.some(f => f.id === P.mise) ? P.mise : 'epreuve';
  suivre();
  if (!await boite(t('imprimer').replace('…', ''), [
    champ('im_quoi', quoi),
    champ('im_mise', mise),
    lTitres,
    lPar,
    lDetails,
    aide
  ], [{ cle: 'annuler_dialogue', valeur: () => false }, { cle: 'im_suite', valeur: () => true, fort: true }]))
    return;
  Object.assign(P, {
    quoi: quoi.value,
    mise: mise.value,
    titres: titres.checked,
    parFeuille: Number(parFeuille.value),
    details: details.checked
  });
  garderPrefs();
  if (mise.value === FICHES || mise.value === PLAN) {
    const ids = quoi.value === 'document' ? cour : quoi.value === 'choix' ? autre : [racines().manuscrit];
    await envoyer('imprimer_fiches', {
      tirage: {
        fiches: mise.value === FICHES,
        ids,
        parFeuille: P.parFeuille,
        details: P.details,
        titre: quoi.value === 'manuscrit' ? S.P.manifeste.titre : dit(ids),
        mots: {
          sansTitre: t('untitled'),
          suite: t('im_suite_fiche'),
          mots: t('im_n_mots', { n: '{n}' }),
          unMot: t('im_un_mot'),
          etiquette: t('c_etiquette'),
          statut: t('c_statut'),
          longueur: t('c_mots')
        }
      }
    });
    return;
  }
  const f = formats.find(x => x.id === mise.value)!,
    ids = quoi.value === 'document' ? cour : quoi.value === 'choix' ? autre : [],
    tout = !ids.length,
    livre = dessous(ids).every(i => dansManuscrit(i) && i !== racines().manuscrit && fiches.get(i)!.inclureCompilation),
    scene = titres.checked ? 'scene-titree' : 'scene',
    compil = S.P.manifeste.reglages.compilation as {
      livre?: object;
      associations?: Record<string, Record<string, string>>
    } | undefined;
  const demande = {
    sortie: 'pdf',
    contenu: tout ? {
      quoi: 'manuscrit'
    } : { quoi: livre ? 'selection' : 'documents', ids, sousDocuments: ids.some(i => enfantsDe(i).length) },
    livre: compil?.livre ?? {},
    associations: { ...compil?.associations?.[f.id], ...(f.misesEnPage.some(m => m.id === scene) ? { scene } : {}) },
    options: tout ? {} : { sansPageDeTitre: true, table: false }
  };
  await envoyer('imprimer', { demande, format: f, titre: tout ? S.P.manifeste.titre : dit(ids) });
}
async function envoyer(commande: string, a: Record<string, unknown>) {
  try {
    const r = await invoke<{ pages: number } | null>(commande, a);
    if (r) avis(t('im_fait', { n: r.pages }));
  } catch (e) { avis(erreur(e), 9000); }
}
