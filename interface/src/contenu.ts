// Colonne de gauche de l'écran de compilation : ce qu'il faut compiler, document par document, et ce qui l'encadre.
import * as A from './arbre.ts';
import type { Manifeste } from './api.ts';
import { champ, h, inter } from './dom.ts';
import { collections } from './collections.ts';
import { sansTexte, fiches, lecture, modifier, nomDe, S } from './etat.ts';
import { typeSelon, type Compilation } from './compilation.ts';
import { t, type Cle } from './textes.ts';

const T = t as (c: string, v?: Record<string, string | number>) => string;
export interface Contenu {
  c: Compilation;
  m: Manifeste;
  /** Ce qui était choisi dans le classeur, encore vivant. */
  vivants: string[];
  /** Documents de chaque collection, relus à l'ouverture. */
  colls: Map<string, string[]>;
  types(): { id: string; nom: string }[];
  change(redessine: boolean): void;
  /** Montre un document dans l'aperçu. */
  voir(id: string): void
}
export interface Visite { id: string; niveau: number; type: string }
export function colonne(H: Contenu) {
  const { c, m, vivants, colls } = H,
    types = H.types, nomType = (id: string) => types().find(v => v.id === id)?.nom ?? id;
  const liste = (v: string, l: (readonly [string, string])[], f: (v: string) => void, cle: string, tout = false, dit = '') =>
    h(
      'select',
      {
        name: cle, 'aria-label': dit || null, onchange: (e: Event) => {
          f((e.target as HTMLSelectElement).value);
          H.change(tout);
        }
      },
      ...l.map(([a, b]) => h('option', { value: a, selected: a === v }, b))
    ),
    parmi = (nom: Cle, v: string, l: (readonly [string, string])[], f: (v: string) => void, cle: string, tout = false) =>
      champ(
        nom,
        liste(v, l, f, cle, tout)
      ), bascule = (nom: Cle, k: 'conteneur' | 'sousDocuments' | 'aPart') => champ(nom, inter({
        name: k, checked: c.contenu[k], onchange: (e: Event) => {
          c.contenu[k] = (e.target as HTMLInputElement).checked;
          H.change(true);
        }
      })), note = (x: Cle) => h('p', { class: 'note' }, t(x));
  /** Parcours du manuscrit : ce qui est visé par le choix, avec le niveau et le type de chacun. */
  function* visites(): Generator<{ id: string; niveau: number; type: string }> {
    const q = c.contenu,
      vus = new Set(q.ids),
      st = m.reglages.structure ?? {},
      typeDe = (n: A.Noeud, niveau: number) => typeSelon(
        fiches.get(n.id)!,
        niveau,
        () => (n.enfants ?? []).some(x => fiches.get(x.id)?.genre === 'dossier'),
        types(),
        st
      );
    // Même parcours que `collection` dans livre.rs.
    if (q.quoi === 'collection') {
      const places = new Map<string, [A.Noeud, number]>(), reperer = (l: A.Noeud[], n: number) => {
        for (const e of l) {
          places.set(e.id, [e, n]);
          reperer(e.enfants ?? [], n + 1);
        }
      };
      reperer(A.fils(S.arbre, m.racines.manuscrit), 1);
      const poser = function*(e: A.Noeud, n: number, tete: boolean): Generator<{
        id: string;
        niveau: number;
        type: string
      }> {
        const f = fiches.get(e.id);
        if (!f || (!tete && vus.has(e.id))) return;
        if (!sansTexte(e.id)) yield { id: e.id, niveau: n, type: typeDe(e, n) };
        if (q.sousDocuments) for (const x of e.enfants ?? []) yield* poser(x, n + 1, false);
      };
      for (const i of vus) { const p = places.get(i); if (p) yield* poser(p[0], p[1], true); }
      return;
    }
    function* va(l: A.Noeud[], niveau: number, dedans: boolean): Generator<{
      id: string;
      niveau: number;
      type: string
    }> {
      for (const n of l) {
        const f = fiches.get(n.id), vise = vus.has(n.id);
        if (!f) continue;
        const e = n.enfants ?? [];
        if (!sansTexte(n.id) && (q.quoi === 'manuscrit' || dedans || vise))
          yield { id: n.id, niveau, type: typeDe(n, niveau) };
        yield* va(e, niveau + 1, dedans || (vise && (q.quoi !== 'selection' || q.sousDocuments)));
      }
    }
    yield* va(A.fils(S.arbre, m.racines.manuscrit), 1, vus.has(m.racines.manuscrit));
  }
  const dossiers = (): [string, string][] => {
    const r: [string, string][] = [], va = (l: A.Noeud[], p: number) => {
      for (const n of l) {
        if (n.id === m.racines.manuscrit || n.id === m.racines.corbeille || n.id === m.racines.modeles) continue;
        const f = fiches.get(n.id);
        if (f?.genre === 'dossier' && n.id !== m.racines.recherche) r.push([n.id, '\u2003'.repeat(p) + nomDe(n.id)[0]]);
        va(n.enfants ?? [], f?.genre === 'dossier' && n.id !== m.racines.recherche ? p + 1 : p);
      }
    };
    va(S.arbre, 0);
    return r;
  };
  /** Ce qu'il faut compiler, les documents, puis ce qui les encadre. */
  function contenu(): [Node[], Node[], Node[]] {
    const q = c.contenu, el: [string, string][] = [];
    if (q.quoi === 'element') {
      const va = (l: A.Noeud[], p: number) => {
        for (const n of l) if (!sansTexte(n.id)) {
          el.push([n.id, '\u2003'.repeat(p) + nomDe(n.id)[0]]);
          va(n.enfants ?? [], p + 1);
        }
      };
      va(A.fils(S.arbre, m.racines.manuscrit), 0);
    }
    const an = c.annexes[c.sortie] ??= {},
      d = dossiers(), entier = q.quoi === 'manuscrit' || q.quoi === 'collection' || q.aPart, off = lecture();
    const lignes = [...visites()].map(({ id, niveau, type }) => {
      const f = fiches.get(id)!;
      return h('div', {
        class: 'docu' + (niveau === 1 ? ' gros' : ''),
        'data-id': id,
        style: `padding-left:${6 + (niveau - 1) * 17}px`
      }, h('span', {}, h('input', {
        type: 'checkbox',
        checked: f.inclureCompilation,
        disabled: off,
        'aria-label': t('co_inclure', { n: nomDe(id)[0] }),
        onchange: async (e: Event) => {
          const x = (e.target as HTMLInputElement).checked;
          await modifier([id], () => ({ inclureCompilation: x }));
          H.change(false);
        }
      }), h('button', {
        type: 'button', title: nomDe(id)[0], 'data-voir': id, onclick: () => H.voir(id)
      }, nomDe(id)[0])),
        h('select', {
          disabled: off, 'aria-label': t('c_type'), onchange: async (e: Event) => {
            const x = (e.target as HTMLSelectElement).value;
            await modifier([id], () => ({ typeSection: x || null }));
            H.change(true);
          }
        }, h('option', {
          value: '',
          selected: !f.typeSection
        }, f.typeSection ? t('selon_structure') : t('co_auto', {
          n: nomType(type)
        })), ...types().map(v => h('option', { value: v.id, selected: v.id === f.typeSection }, v.nom))));
    });
    return [
      [
        liste(q.quoi === 'collection' ? q.collection! : q.quoi, [
          ...([
            'manuscrit',
            'element',
            ...(vivants.length ? ['selection'] : [])
          ]).map(x => [x, T(`qu_${x}`, { n: vivants.length })] as [string, string]),
          ...collections().filter(x => colls.has(x.id)).map(x => [
            x.id,
            t('qu_collection', { n: x.nom })
          ] as [string, string])
        ], v => {
          delete q.collection;
          if (colls.has(v)) { q.quoi = 'collection'; q.collection = v; q.ids = colls.get(v)!; return; }
          q.quoi = v as 'manuscrit';
          q.ids = v === 'selection' ? vivants : v === 'element' ? [
            vivants.find(i => A.ancetres(S.arbre, i).includes(m.racines.manuscrit)) ?? A.fils(
              S.arbre,
              m.racines.manuscrit
            )[0]?.id
          ].filter(Boolean) : [];
        }, 'quoi', true, t('co_quoi'))
      ],
      [...(q.quoi === 'element' ? [parmi('co_element', q.ids[0] ?? '', el, v => {
        q.ids = [v];
      }, 'element', true), bascule(
        'co_conteneur',
        'conteneur'
      )] : []), ...(q.quoi === 'selection' || q.quoi === 'collection' ? [
        bascule('co_sous', 'sousDocuments')
      ] : []), ...(q.quoi === 'collection' ? [
        note('co_collection_aide')
      ] : q.quoi !== 'manuscrit' ? [bascule('co_apart', 'aPart'), note('co_apart_aide')] : []), h('div', {
        class: 'docus',
        title: t('co_docs_aide')
      }, ...lignes)],
      entier ? [parmi('co_avant', an.liminaires ?? '', [['', t('co_aucun')], ...d], v => {
        an.liminaires = v || undefined;
      }, 'liminaires'), parmi('co_apres', an.finales ?? '', [['', t('co_aucun')], ...d], v => {
        an.finales = v || undefined;
      }, 'finales')].map(e => {
        e.title = t('co_annexes_aide', { s: T(`so_${c.sortie}`) });
        return e;
      }) : []
    ];
  }
  return { visites, contenu };
}
