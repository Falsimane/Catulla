import test from 'node:test';
import assert from 'node:assert/strict';
import { enTete, nomPolice } from '../src/polices.ts';

test('les polices livrées passent en tête, Garamond d’abord', () => {
  const { tete, reste } = enTete([
    'Arial', 'Baskervville', 'Crimson Pro', 'EB Garamond', 'Noto Serif', 'TeX Gyre Pagella'
  ]);
  assert.deepEqual(tete, ['EB Garamond', 'Crimson Pro', 'TeX Gyre Pagella', 'Baskervville']);
  assert.deepEqual(reste, ['Arial', 'Noto Serif'], 'les autres gardent leur ordre');
});
test('une police payante installée passe devant son équivalent libre', () => {
  const l = [
    'Adobe Garamond Pro', 'Baskerville', 'Book Antiqua', 'Cormorant Garamond', 'Crimson Pro', 'EB Garamond', 'Garamond',
    'Minion Pro', 'Palatino Linotype', 'Sabon', 'TeX Gyre Pagella'
  ];
  assert.deepEqual(enTete(l).tete, [
    'Adobe Garamond Pro', 'Garamond', 'EB Garamond', 'Cormorant Garamond', 'Minion Pro', 'Crimson Pro', 'Sabon',
    'Palatino Linotype', 'Book Antiqua', 'TeX Gyre Pagella', 'Baskerville'
  ]);
});
test('ni lettrines, ni titrage, ni formules en tête ; rien ne se perd', () => {
  const l = ['EB Garamond Initials', 'EB Garamond SC', 'Minion Pro Caption', 'TeX Gyre Pagella Math'];
  assert.deepEqual(enTete(l), { tete: [], reste: l });
  assert.deepEqual(enTete([]), { tete: [], reste: [] });
});
test('le nom dit de quelle police payante on est proche', () => {
  assert.equal(nomPolice('EB Garamond'), 'EB Garamond');
  assert.match(nomPolice('Crimson Pro'), /Crimson Pro.*Minion/);
  assert.match(nomPolice('TeX Gyre Pagella'), /Pagella.*Palatino/);
});
