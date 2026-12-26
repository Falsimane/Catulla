import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { accorde, basculer, deplacerDans, valeursDe } from '../src/filtres.ts';
import type { Fiche } from '../src/api.ts';
const f = (x: Partial<Fiche>): Fiche => ({
  id: 'a',
  genre: 'texte',
  titre: '',
  synopsis: '',
  vide: false,
  extrait: '',
  mots: 0,
  signes: 0,
  cree: 0,
  modifie: 0,
  objectif: null,
  inclureCompilation: true,
  statut: null,
  etiquette: null,
  motsCles: [],
  typeSection: null,
  ...x
});
const x = {
  type: () => 'scene',
  motsCles: [
    { id: 'mer', nom: 'mer' },
    { id: 'phare', nom: 'phare', parent: 'mer' },
    { id: 'boucle', nom: 'b', parent: 'boucle' }
  ],
  champs: [
    { id: 'ch-l', nom: 'Lieu', genre: 'texte' as const },
    { id: 'ch-v', nom: 'Vu', genre: 'case' as const },
    { id: 'ch-a', nom: 'Arc', genre: 'liste' as const, options: [{ id: 'o1', nom: 'Paix' }] }
  ]
};
test('REC-07 et INS-08 : valeurs d’une fiche par critère', () => {
  assert.deepEqual(valeursDe(f({}), 'etiquette', x), ['']);
  assert.deepEqual(valeursDe(f({ statut: 's' }), 'statut', x), ['s']);
  assert.deepEqual(valeursDe(f({ motsCles: ['phare'] }), 'motsCles', x), ['phare', 'mer']);
  assert.deepEqual(valeursDe(f({ motsCles: ['boucle'] }), 'motsCles', x), ['boucle']);
  assert.deepEqual(valeursDe(f({}), 'motsCles', x), ['']);
  assert.deepEqual(valeursDe(f({ champs: { 'ch-l': 'Brest', 'ch-v': true, 'ch-a': 'disparue' } }), 'ch-l', x), [
    'Brest'
  ]);
  assert.deepEqual(valeursDe(f({ champs: { 'ch-v': true } }), 'ch-v', x), ['oui']);
  assert.deepEqual(valeursDe(f({}), 'ch-v', x), ['non']);
  assert.deepEqual(valeursDe(f({ champs: { 'ch-a': 'disparue' } }), 'ch-a', x), [
    ''
  ], 'une valeur de liste retirée ne compte plus');
  assert.deepEqual(valeursDe(f({}), 'ch-parti', x), ['']);
});
test('REC-07 : et entre critères, ou entre valeurs', () => {
  const d = f({ etiquette: 'paul', statut: 'relu' });
  assert.ok(accorde(d, [], x));
  assert.ok(accorde(d, [{ c: 'etiquette', v: ['marthe', 'paul'] }, { c: 'statut', v: ['relu'] }], x));
  assert.ok(!accorde(d, [{ c: 'etiquette', v: ['paul'] }, { c: 'statut', v: ['revoir'] }], x));
  let l = basculer([], 'statut', 'a');
  l = basculer(l, 'statut', 'b');
  assert.deepEqual(l, [{ c: 'statut', v: ['a', 'b'] }]);
  assert.deepEqual(basculer(basculer(l, 'statut', 'a'), 'statut', 'b'), []);
});
test('REC-06 : réordonner une liste', () => {
  const l = ['a', 'b', 'c', 'd'];
  assert.deepEqual(deplacerDans(l, 'a', 3), ['b', 'c', 'a', 'd']);
  assert.deepEqual(deplacerDans(l, 'd', 0), ['d', 'a', 'b', 'c']);
  assert.deepEqual(deplacerDans(l, 'b', 1), l);
  assert.deepEqual(deplacerDans(l, 'b', 2), l);
  assert.deepEqual(deplacerDans(l, 'c', 9), ['a', 'b', 'd', 'c']);
  assert.deepEqual(deplacerDans(l, 'c', -1), ['c', 'a', 'b', 'd']);
  assert.deepEqual(deplacerDans(l, 'z', 1), l);
});
test('PRJ-20 : chaque point du journal d’import a sa phrase', () => {
  const tx = readFileSync('interface/src/textes.ts', 'utf8'), codes = new Set<string>();
  for (const c of ['scriv', 'rtf'])
    for (const m of readFileSync(
      `coeur/src/echange/${c}.rs`,
      'utf8'
    ).matchAll(/(?:perte\([^;]{0,60}?|compte\(|avis\()"([a-z_]{4,})"/g))
      codes.add(m[1]);
  assert.ok(codes.size > 15, [...codes].join());
  for (const c of codes) assert.ok(tx.includes(` j_${c}: '`), c);
});
import { comparer, jetons, suite } from '../src/comparaison.ts';
const P = (t: string, style = 'corps', marks?: string) => ({
  type: 'paragraphe',
  attrs: { style },
  content: t ? [{ type: 'text', text: t, ...(marks ? { marks: [{ type: marks }] } : {}) }] : []
}),
  dit = (a: object[], b: object[]) => comparer(
    a as never,
    b as never
  ).paras.map(p => p.g + ' ' + p.morceaux.map(m => m.g === '=' ? m.t : `{${m.g}${m.t}}`).join(''));
test('SNP-04 : ajouts et retraits par mot et par paragraphe', () => {
  assert.deepEqual(dit([P('Un.'), P('Deux.')], [P('Un.'), P('Deux.')]), ['= Un.', '= Deux.']);
  assert.deepEqual(dit([P('Le chat dort.')], [P('Le grand chat dort.')]), ['~ Le{+ grand} chat dort.']);
  assert.deepEqual(dit([P('Il part demain matin.')], [P('Il part ce soir.')]), [
    '~ Il part{- demain matin}{+ ce soir}.'
  ]);
  assert.deepEqual(dit([P('A a a.'), P('B b b.'), P('C c c.')], [P('A a a.'), P('C c c.')]), [
    '= A a a.', '- {-B b b.}', '= C c c.'
  ]);
  assert.deepEqual(dit([P('A a a.')], [P('Tout autre chose ici.'), P('A a a.')]), [
    '+ {+Tout autre chose ici.}', '= A a a.'
  ]);
  assert.deepEqual(dit([P('Oui, dit-il.')], [P('Oui dit-il.')]), ['~ Oui{-,} dit-il.']);
  assert.deepEqual(dit([P('L’eau monte.')], [P('L’eau descend.')]), ['~ L’eau{- monte}{+ descend}.']);
  assert.deepEqual(dit([P('Même texte')], [P('Même texte', 'titre')]), ['forme Même texte']);
  assert.deepEqual(dit([P('Même texte')], [P('Même texte', 'corps', 'gras')]), ['forme Même texte']);
  assert.deepEqual(dit([], [P('Neuf.')]), ['+ {+Neuf.}']);
  const b = comparer([P('Un deux trois.'), P('Quatre cinq.')] as never, [P('Un deux six sept.')] as never);
  assert.deepEqual([b.ajoutes, b.retires, b.touches], [2, 3, 2]);
  assert.deepEqual(dit([
    {
      type: 'paragraphe',
      content: [{ type: 'text', text: 'Mot' }, { type: 'note', content: [{ type: 'text', text: 'bas ancien' }] }]
    }
  ], [
    {
      type: 'paragraphe',
      content: [{ type: 'text', text: 'Mot' }, { type: 'note', content: [{ type: 'text', text: 'bas nouveau' }] }]
    }
  ]), [
    '~ Mot [bas{- ancien}{+ nouveau}]'
  ]);
});
test('SNP-04 : recoudre la comparaison rend les deux textes, au hasard', () => {
  let g = 7;
  const al = (n: number) => (g = (g * 1103515245 + 12345) & 0x7fffffff) % n,
    V = ['mer', 'port', 'le', 'la', 'nuit', ',', '.', ' '];
  for (let t = 0; t < 400; t++) {
    const a = Array.from({ length: al(30) }, () => V[al(8)]),
      b = a.flatMap(x => al(5) ? [x] : al(2) ? [] : [x, V[al(8)]]),
      s = suite(a, b, (x, y) => x === y, t % 3 ? 1500 : 4);
    assert.deepEqual(s.filter(x => x.g !== '+').map(x => a[x.a]), a);
    assert.deepEqual(s.filter(x => x.g !== '-').map(x => b[x.b]), b);
  }
  for (let t = 0; t < 200; t++) {
    const para = () => P(Array.from({ length: 1 + al(9) }, () => V[al(6)]).join(' ')),
      a = Array.from({ length: al(9) }, para),
      b = a.flatMap(x => al(4) ? [x] : al(2) ? [] : [para(), x]),
      c = comparer(a as never, b as never),
      lu = (non: string) =>
        c.paras.filter(p => p.g !== non).map(p => p.morceaux.filter(m => m.g !== non).map(m => m.t).join(''));
    assert.deepEqual(lu('+'), a.map(x => (x.content[0] as { text: string }).text));
    assert.deepEqual(lu('-'), b.map(x => (x.content[0] as { text: string }).text));
  }
});
test('SNP-04 : un long chapitre se compare vite', () => {
  const a = Array.from({
    length: 3000
  }, (_, i) => P(`Paragraphe ${i} de la mer et du port, avec quelques mots de plus.`)),
    b = a.map((x, i) => i % 7 ? x : P(`Paragraphe ${i} du port et de la mer, avec bien des mots en plus.`)),
    t = performance.now(), r = comparer(a as never, b as never);
  assert.equal(r.touches, 429);
  assert.ok(performance.now() - t < 1500, `${performance.now() - t} ms`);
  assert.deepEqual(jetons('L’eau, dit-il'), ['L’eau', ',', ' dit-il']);
});
