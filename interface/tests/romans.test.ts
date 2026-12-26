// Outils de la 0.7.0 : début d'un texte, abréviations, rangement de fiches, tri, mises en forme cherchées.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arbre.ts';
import { abreger, debutDe, etager, parRangees, type Abrev } from '../src/phrases.ts';
import { FORMES, passagesForme } from '../src/styles.ts';
import { t, type Cle } from '../src/textes.ts';
import type { Bloc } from '../src/schema.ts';
const L: Abrev[] = [['mm', 'Marthe Morvan'], ['pdt', 'pendant'], ['dpdt', 'cependant'], ['->', '→']];

test('synopsis : le début du texte s’arrête à une phrase, sinon à un mot', () => {
  assert.equal(debutDe('  Une phrase.\n\nUne autre. '), 'Une phrase. Une autre.');
  assert.equal(debutDe('Il pleut. Elle sort et marche longtemps.', 20), 'Il pleut.');
  assert.equal(
    debutDe('«\u00a0Tu viens\u00a0?\u00a0» Elle ne répondit pas du tout.', 24),
    '«\u00a0Tu viens\u00a0?\u00a0»'
  );
  assert.equal(debutDe('Un très long début sans aucune ponctuation', 20), 'Un très long début…');
  assert.equal(debutDe('x'.repeat(50), 10), 'x'.repeat(10) + '…');
  assert.equal(debutDe('Le mot\ufffc suit.'), 'Le mot suit.');
});
test('abréviations : à la fin du mot, la plus longue, majuscule gardée', () => {
  assert.deepEqual(abreger('avec mm', ' ', L), { efface: 2, insere: 'Marthe Morvan' });
  assert.deepEqual(abreger('Pdt', ',', L), { efface: 3, insere: 'Pendant' });
  assert.deepEqual(abreger('dpdt', ' ', L), { efface: 4, insere: 'cependant' });
  assert.deepEqual(abreger('a ->', ' ', L), { efface: 2, insere: '→' });
  for (const [a, k] of [['comm', ' '], ['mm', 'x'], ['12mm', ' '], ['l’mm', ' '], ['', ' '], ['PDT', ' ']])
    assert.equal(abreger(a, k, L), null, a + k);
  assert.equal(abreger('mm', ' ', []), null);
  assert.equal(abreger('x', ' ', [['', 'rien'], ['x', '']]), null);
});
test('liège : colonnes et tableau libre gardent l’ordre du récit', () => {
  assert.deepEqual(etager([0, 1, 0, 0, 2]), [0, 1, 3, 6, 7]);
  const r = etager([2, 2, 1, 0, 1, 2]);
  for (let i = 1; i < r.length; i++) assert.ok(r[i] > r[i - 1]);
  assert.deepEqual(parRangees([
    { id: 'c', x: 0, y: 200 },
    { id: 'b', x: 300, y: 12 },
    { id: 'a', x: 10, y: 0 },
    { id: 'd', x: 260, y: 190 }
  ], 150), [
    'a', 'b', 'c', 'd'
  ]);
  assert.deepEqual(parRangees([], 100), []);
});
test('arbre : trier entre les traits, ordonner sans rien perdre', () => {
  const a: A.Arbre = [{ id: 'm', enfants: ['d', 'b', 'T', 'c', 'a'].map(id => ({ id })) }],
    cmp = (x: string, y: string) => x.localeCompare(y), ids = (x: A.Arbre | null) => x && A.fils(x, 'm').map(n => n.id);
  assert.deepEqual(ids(A.trier(a, ['d', 'b', 'T', 'c', 'a'], cmp, i => i === 'T')), ['b', 'd', 'T', 'a', 'c']);
  assert.deepEqual(ids(A.trier(a, ['d', 'a'], cmp, i => i === 'T')), null, 'un trait les sépare : rien à trier');
  assert.deepEqual(ids(A.trier(a, ['d', 'b'], cmp, i => i === 'T')), ['b', 'd', 'T', 'c', 'a']);
  assert.deepEqual(ids(A.ordonner(a, 'm', ['a', 'c'])), ['d', 'b', 'T', 'a', 'c']);
  assert.equal(A.ordonner(a, 'm', ['c', 'a']), null);
  assert.equal(A.ordonner(a, 'm', ['c', 'inconnu']), null);
  assert.deepEqual(ids(a), ['d', 'b', 'T', 'c', 'a'], 'l’original ne change pas');
});
test('mises en forme : passages d’un seul tenant, positions de l’éditeur, notes', () => {
  const tx = (text: string, ...m: string[]) => ({
    type: 'text',
    text,
    ...(m.length ? { marks: m.map(type => ({ type })) } : {})
  }),
    b = [
      {
        type: 'paragraphe',
        content: [
          tx('Il '),
          tx('dit ', 'italique'),
          tx('non', 'italique', 'gras'),
          tx('.'),
          { type: 'note', content: [tx('Voir plus haut.')] }
        ]
      },
      { type: 'separateur' },
      { type: 'paragraphe', content: [tx('Fin', 'gras')] }
    ] as unknown as Bloc[];
  assert.deepEqual(passagesForme(b, 'italique').map(p => [p.pos, p.fin, p.texte, p.avant, p.apres]), [
    [5, 12, 'dit non', 'Il ', '.']
  ]);
  assert.deepEqual(passagesForme(b, 'gras').map(p => [p.rang, p.texte]), [[0, 'non'], [2, 'Fin']]);
  assert.deepEqual(passagesForme(b, 'note').map(p => p.texte), ['Voir plus haut.']);
  assert.deepEqual(passagesForme(b, 'barre'), []);
  for (const f of FORMES) assert.ok(t(f as Cle) || t(`fm_${f}` as Cle), f);
});
