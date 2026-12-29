// Reprise d'un projet Scrivener : bilan affiché, journal rangé dans le projet lui-même.
import * as A from './arbre.ts';
import { invoke } from './api.ts';
import { boite, h } from './dom.ts';
import { operer, nomDe, racines, S, uuid } from './etat.ts';
import { t, type Cle } from './textes.ts';
import type { Bloc } from './schema.ts';
export interface Perte { chemin: string; code: string; n: number; detail: string }
export interface Bilan {
  documents: number;
  mots: number;
  instantanes: number;
  medias: number;
  commentaires: number;
  notes: number;
  signets?: number;
  journal: Perte[]
}
/** Ce qui manque et demande un geste, du plus gênant au moins gênant ; le reste est repris autrement. */
export const MANQUES = [
  'texte_illisible', 'fichier_absent', 'instantane_absent', 'fichier_non_repris',
  'images_refusees', 'commentaires_perdus', 'commentaires_illisibles', 'champ_illisible',
  'images_version', 'commentaires_version', 'liens_perdus', 'liens_refuses', 'signet', 'collection_recherche', 'notes_projet',
  'reglages_compilation', 'historique', 'objectif_signes', 'elements_inconnus', 'icone', 'icones'
];
/** Lignes du journal réunies par nature, dans l'ordre où il faut les lire. */
export function grouper(l: Perte[]): { code: string; n: number; manque: boolean; lignes: Perte[] }[] {
  const m = new Map<string, Perte[]>();
  for (const p of l) m.set(p.code, [...(m.get(p.code) ?? []), p]);
  const rang = (c: string) => { const i = MANQUES.indexOf(c); return i < 0 ? 99 : i; };
  return [
    ...m
  ].map(([code, lignes]) => ({
    code,
    lignes,
    n: lignes.reduce((n, p) => n + p.n, 0),
    manque: MANQUES.includes(code)
  })).sort((a, b) => rang(a.code) - rang(b.code));
}
export const phrase = (g: { code: string; n: number }) => t(`j_${g.code}` as Cle, {
  n: g.n,
  r: nomDe(racines().recherche)[0]
}) || `${g.code} (${g.n})`;
const para = (texte: string, style = 'corps'): Bloc => ({
  type: 'paragraphe',
  attrs: { style },
  content: [{ type: 'text', text: texte }]
}) as Bloc;
/** Le journal, en document ordinaire : on peut l'annoter, le cocher au surligneur, puis le jeter. */
export function texteJournal(b: Bilan, source: string): Bloc[] {
  const g = grouper(b.journal),
    v: Bloc[] = [
      para(t('j_entete', { n: source, d: new Date().toLocaleDateString('fr-FR', { dateStyle: 'long' }) })),
      para(phraseBilan(b))
    ];
  if (!g.length) v.push(para(t('j_rien')));
  for (const manque of [true, false]) {
    const l = g.filter(x => x.manque === manque);
    if (!l.length) continue;
    v.push(para(t(manque ? 'j_manques' : 'j_autrement'), 'soustitre'));
    for (const x of l) {
      v.push(para(phrase(x)));
      for (const p of x.lignes) {
        const s = [p.chemin, p.n > 1 && x.lignes.length > 1 ? `× ${p.n}` : '', p.detail].filter(Boolean).join(' — ');
        if (s) v.push(para('– ' + s, 'citation'));
      }
    }
  }
  return v;
}
export const phraseBilan = (b: Bilan) => [
  t('j_documents', { n: b.documents }),
  t('mots', { n: b.mots }),
  ...([
    ['j_notes', b.notes], ['j_commentaires', b.commentaires], ['j_medias', b.medias],
    ['j_instantanes', b.instantanes], ['j_signets', b.signets ?? 0]
  ] as [Cle, number][]).filter(x => x[1]).map(([c, n]) => t(c, {
    n
  }))
].join(', ') + '.';
export async function rangerJournal(b: Bilan, source: string): Promise<string | null> {
  const id = uuid(),
    e = await operer(() => ({
      nom: 'importer',
      arbre: A.inserer(S.arbre, { parent: racines().recherche, rang: 0 }, [{ id }]),
      nouveaux: [
        {
          id,
          champs: { genre: 'texte', titre: t('j_titre'), contenu: texteJournal(b, source), inclureCompilation: false }
        }
      ]
    }));
  return e ? id : null;
}
export async function montrerBilan(b: Bilan): Promise<boolean> {
  const g = grouper(b.journal),
    manques = g.filter(x => x.manque),
    autres = g.filter(x => !x.manque),
    l = (x: typeof g) => h('ul', { class: 'bilan' }, ...x.map(y => h('li', { 'data-code': y.code }, phrase(y))));
  return (await boite(t('j_fait'), [
    h('p', {}, phraseBilan(b)),
    ...(manques.length ? [h('h3', {}, t('j_manques')), l(manques)] : []),
    ...(autres.length ? [h('h3', {}, t('j_autrement')), l(autres)] : []),
    h('p', { class: 'note' }, t('j_aide', { r: nomDe(racines().recherche)[0] }))
  ], [{ cle: 'j_voir', valeur: () => true }, { cle: 'j_ecrire', valeur: () => false, fort: true }], 'large')) === true;
}
export const lancerReprise = (chemin: string, cible: string) => invoke<Bilan>('importer_scriv', {
  chemin,
  cible,
  images: t('j_dossier_images')
});
