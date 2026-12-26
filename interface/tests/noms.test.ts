import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nomsConnus, proposer, tirer } from '../src/noms.ts';
import { ORIGINES, type Origine } from '../src/prenoms.ts';
const L = nomsConnus([
  { titre: 'Jean Valjean', autres: 'Madeleine, le forçat ; M. Leblanc' },
  { titre: 'Émeline', autres: '' },
  { titre: 'Le phare', autres: 'phare' },
  { titre: 'Notes sur 1832', autres: '' }
], ['Rose-Marie', 'Port-Salut', 'Émeline', 'O’Brien']);
const p = (a: string, b = '') => { const x = proposer(a, b, L); return x && [x.efface, ...x.noms]; };
test('noms connus : fiches, autres noms, prénoms seuls, liste du projet', () => {
  assert.deepEqual(L, [
    'Jean', 'Émeline', 'O’Brien', 'Valjean', 'Le phare', 'Madeleine', 'Port-Salut', 'Rose-Marie',
    'Jean Valjean'
  ]);
});
test('proposer : le début d’un nom, avec ou sans accent, après une élision, sur deux mots', () => {
  assert.deepEqual(p('Alors Je'), [2, 'Jean', 'Jean Valjean']);
  assert.deepEqual(p('Jean Va'), [7, 'Jean Valjean']);
  assert.deepEqual(p('Ici Jean, Va'), [2, 'Valjean']);
  assert.deepEqual(p('celle d’Eme'), [3, 'Émeline']);
  assert.deepEqual(p('D’Éme'), [3, 'Émeline']);
  assert.deepEqual(p('O\'Br'), [4, 'O’Brien']);
  assert.deepEqual(p('Rose-M'), [6, 'Rose-Marie']);
  assert.deepEqual(p('Alors Rose-'), null, 'un tiret ne dit rien encore');
});
test('proposer se tait : minuscule, une lettre, nom fini, milieu d’un mot, rien de connu', () => {
  for (const [a, b] of [['je'], ['J'], ['Émeline'], ['Je', 'an'], ['Zo'], ['Jean '], [''], ['Je. '], ['\ufffc']])
    assert.equal(p(a, b), null, a);
  assert.equal(proposer('Je', '', []), null);
  assert.deepEqual(p('Je', ' suis')?.[0], 2, 'un mot plus loin ne gêne pas');
});
test('les listes de noms : assez de choix, aucun doublon, une majuscule à chacun', () => {
  for (const [o, d] of Object.entries(ORIGINES)) {
    if (!d) continue;
    for (const [k, s] of Object.entries(d)) {
      const l = s.split(' ');
      assert.equal(new Set(l).size, l.length, `${o}.${k} : ${l.filter((x, i) => l.indexOf(x) !== i)}`);
      assert.ok(l.length >= 28, `${o}.${k}`);
      for (const n of l) assert.match(n, /^(?:(?:d’|de_|le_)?\p{Lu}[\p{L}’_-]+)$/u, n);
    }
  }
});
test('tirer : genre, initiale voulue, initiales évitées, nom de famille', () => {
  let g = 7;
  const r = () => (g = (g * 16807) % 2147483647) / 2147483647,
    base = { genre: 'f', initiale: '', famille: false, prises: [] } as const;
  for (const o of Object.keys(ORIGINES) as Origine[]) {
    const l = tirer({ ...base, prises: [], origine: o }, 12, r);
    assert.equal(new Set(l).size, 12, o);
    const f = tirer({ ...base, prises: [], origine: o, famille: true, genre: '' }, 12, r);
    assert.ok(f.every(x => x.includes(' ') && !x.includes('_')), f.join());
    const sans = tirer({ ...base, origine: o, prises: ['Émeline', 'Anna', 'marc'] }, 30, r);
    assert.ok(sans.length > 5 && sans.every(x => !/^[EÉÈAÂMÉ]/.test(x)), sans.join());
  }
  const e = tirer({ ...base, origine: 'fr_1900', initiale: 'é', prises: ['Émile'] }, 30, r);
  assert.ok(e.includes('Émilienne') && e.includes('Ernestine') && e.every(x => /^[EÉ]/.test(x)), e.join());
  assert.deepEqual(tirer({ ...base, origine: 'fr_1900', initiale: 'x', prises: [] }, 12, r), []);
});
