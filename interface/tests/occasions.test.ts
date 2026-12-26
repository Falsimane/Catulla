import { test } from 'node:test';
import assert from 'node:assert/strict';
import { occasions } from '../src/occasions.ts';
import type { Version } from '../src/api.ts';
const v = (id: string, doc: string, titre: string, minutes: number): Version => ({
  id,
  doc,
  titre,
  date: minutes * 60_000,
  mots: 10
}),
  AUTOS = new Set(['Avant remplacement', 'Enregistrement']),
  dit = (l: ReturnType<typeof occasions>) => l.map(o => [o.genre, o.titre, o.l.map(x => x.id).join('')]);
test('SNP-06 un même geste sur plusieurs textes forme une occasion', () => {
  assert.deepEqual(dit(occasions([
    v('a', '1', 'Avant « Deuxième jet »', 100),
    v('b', '2', 'Avant « Deuxième jet »', 100),
    v('c', '3', 'Avant « Deuxième jet »', 101)
  ], AUTOS)), [
    ['ensemble', 'Avant « Deuxième jet »', 'cab']
  ]);
});
test('SNP-06 le même nom repris un autre jour reste à part', () => {
  assert.deepEqual(dit(occasions([
    v('a', '1', 'Jet', 9000),
    v('b', '2', 'Jet', 9000),
    v('c', '1', 'Jet', 10),
    v('d', '2', 'Jet', 10)
  ], AUTOS)), [
    ['ensemble', 'Jet', 'ab'], ['ensemble', 'Jet', 'cd']
  ]);
});
test('SNP-06 deux versions du même texte sous le même nom ne font pas un ensemble', () => {
  assert.deepEqual(dit(occasions([v('a', '1', 'Jet', 3), v('b', '1', 'Jet', 2)], AUTOS)), [['main', '', 'ab']]);
});
test('SNP-06 versions isolées et sans nom : prises à la main ; celles de Catulla : par nom', () => {
  assert.deepEqual(dit(occasions([
    v('a', '1', '', 50),
    v('b', '2', 'Fin alternative', 40),
    v('c', '3', 'Avant remplacement', 45),
    v('d', '1', 'Avant remplacement', 1),
    v('e', '1', 'Enregistrement', 60)
  ], AUTOS)), [
    ['auto', 'Enregistrement', 'e'], ['main', '', 'ab'], ['auto', 'Avant remplacement', 'cd']
  ]);
});
test('SNP-06 rien', () => { assert.deepEqual(occasions([], AUTOS), []); });
