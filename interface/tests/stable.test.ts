import test from 'node:test';
import assert from 'node:assert/strict';
import { corriger, REGLES, nettoyer } from '../src/typo.ts';
test('un texte ordinaire est réellement corrigé', () => {
  assert.notEqual(nettoyer('- "Oui?" dit-il...'), '- "Oui?" dit-il...');
  assert.equal(nettoyer(nettoyer('- "Oui?" dit-il...')), nettoyer('- "Oui?" dit-il...'));
  console.log(JSON.stringify(nettoyer('- "Oui?" dit-il...')));
});
test('chaque règle se désactive séparément', () => {
  const cas = {
    espaces: 'Oui?',
    guillemets: '"',
    apostrophes: "l'",
    dialogues: '- ',
    tirets: 'a -- ',
    suspension: 'a...'
  } as const;
  for (const [r, s] of Object.entries(cas)) {
    assert.ok(corriger(s, REGLES), r);
    assert.equal(corriger(s, { ...REGLES, [r]: false }), null, `${r} désactivée`);
  }
});
