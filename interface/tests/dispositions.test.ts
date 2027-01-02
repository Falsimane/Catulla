import { test } from 'node:test';
import assert from 'node:assert/strict';
import { correspond, espacesDe, FOURNIS, THEMES, valide } from '../src/dispositions.ts';
import { fusion } from '../src/defauts.ts';
test('NAV-09 une préférence abîmée est écartée ou réparée', () => {
  assert.deepEqual([null, 3, 'x', {}, { nom: ' ' }, { nom: 4 }].map(valide), [null, null, null, null, null, null]);
  assert.deepEqual(valide({
    nom: ' Le soir ',
    cote: 'autre',
    division: 'quatre',
    ratio: 40,
    modes: ['liege', 'media'],
    theme: 'rose'
  }), {
    nom: 'Le soir',
    classeur: true,
    cote: '',
    division: 'non',
    ratio: .5,
    modes: ['liege', 'texte'],
    suivi: false
  });
  assert.equal(espacesDe([null, { nom: 'A' }]).length, 4);
  assert.equal(fusion({ apparence: 3, espaces: 'non' }).espaces.length, 0);
  assert.equal(fusion({ apparence: 3, espaces: [{ nom: 'A' }] }).espaces.length, 1);
});
test('NAV-09 une disposition retient chacun des thèmes', () => {
  for (const theme of THEMES) assert.equal(valide({ nom: 'A', theme })?.theme, theme);
});
test('NAV-09 reconnaître la disposition courante', () => {
  const [e, c] = FOURNIS;
  assert.ok(correspond(e, { ...e }, 'auto'));
  assert.ok(correspond(c, { ...c, ratio: .3 }, 'auto'));
  assert.ok(!correspond(c, { ...c, suivi: false }, 'auto'));
  assert.ok(correspond(e, { ...e, suivi: true }, 'auto'));
  assert.ok(!correspond(e, { ...e, cote: '' }, 'auto'));
  assert.ok(!correspond({ ...e, theme: 'sombre' }, e, 'clair'));
  assert.ok(correspond({ ...e, theme: 'sombre' }, e, 'sombre'));
});
