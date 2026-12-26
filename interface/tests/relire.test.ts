import test from 'node:test'; import assert from 'node:assert/strict';
import {
  adverbes, complement, dialogue, enMent, longues, phrases, relever, repetitions, signes, temoins,
  type Trait
} from '../src/passages.ts';
const N = '\u00a0',
  F = '\u202f',
  lu = (t: string, l: Trait[]) => l.map(([a, b]) => t.slice(a, b)), dit = (t: string) => lu(t, dialogue(t).traits);
test('REC-09 : la voix sans l’incise', () => {
  assert.deepEqual(dit(`—${N}Vous avez trouvé, dit-il.`), [`—${N}Vous avez trouvé,`]);
  assert.deepEqual(dit(`—${N}Oui, dit Marthe, je viens demain.`), [`—${N}Oui,`, 'je viens demain.']);
  assert.deepEqual(dit(`—${N}Non${F}! cria-t-elle, la main sur la porte. Pas ce soir.`), [
    `—${N}Non${F}!`,
    'Pas ce soir.'
  ]);
  assert.deepEqual(dit(`—${N}Je sais, lui répondit le douanier. Partez.`), [`—${N}Je sais,`, 'Partez.']);
  assert.deepEqual(dit(`—${N}Oh, s’écria Paul.`), [`—${N}Oh,`]);
  assert.deepEqual(dit(`—${N}Il paraît, dit-on, qu’elle ment.`), [`—${N}Il paraît,`, 'qu’elle ment.']);
  assert.deepEqual(dit(`—${N}Il m’a dit que non, et je l’ai cru.`), [`—${N}Il m’a dit que non, et je l’ai cru.`]);
  assert.deepEqual(dit(`—${N}Le bruit, fit-il en se retournant, venait d’en bas.`), [
    `—${N}Le bruit,`,
    'venait d’en bas.'
  ]);
  assert.deepEqual(dit(`—${N}Tu crois${F}?`), [`—${N}Tu crois${F}?`]);
});
test('REC-09 : citations, sur plusieurs paragraphes, et mots entre guillemets', () => {
  assert.deepEqual(dit(`Il dit${N}: «${N}Je pars.${N}» Puis il sortit.`), [`«${N}Je pars.${N}»`]);
  assert.deepEqual(dit(`On l’appelait «${N}la caisse${N}» dans le village.`), []);
  assert.deepEqual(dit(`«${N}Venez${N}», dit Marthe.`), [`«${N}Venez${N}»`]);
  const a = dialogue(`Elle lut${N}: «${N}Ma chère Odile,`);
  assert.equal(a.ouvert, true);
  const t = `je vous écris du port.${N}» La lettre finissait là.`, b = dialogue(t, true);
  assert.deepEqual(lu(t, b.traits), [`je vous écris du port.${N}»`]);
  assert.equal(b.ouvert, false);
  assert.deepEqual(dialogue('', true), { traits: [], arrets: [], n: 0, ouvert: true });
  assert.deepEqual(dit('Marthe ouvrit — enfin — la porte.'), []);
  assert.deepEqual(dit('Rien ne bouge.'), []);
});
test('REC-09 : la narration est ce qui reste', () => {
  const p = [`—${N}Vous avez trouvé, dit-il.`, 'Il regardait la caisse.', '', `—${N}Oui.`],
    r = relever('narration', p, { seuil: 40, ecart: 50, outils: new Set(), adverbe: () => true });
  assert.deepEqual(r.map((x, i) => lu(p[i], x.traits)), [['dit-il.'], ['Il regardait la caisse.'], [], []]);
  assert.deepEqual(r.map(x => x.n), [1, 1, 0, 0]);
  assert.deepEqual(complement('abc', []), [[0, 3]]);
  assert.deepEqual(complement('« oui » . ', [[0, 7]]), []);
  assert.equal(signes('a b\ufffc c'), 3);
  assert.equal(signes('ab cd', [[0, 4]]), 3);
});
test('REC-09 : phrases longues', () => {
  const t = `M. Dupont arriva. Il dit${N}: «${N}Bon.${N}» Puis… rien${F}! Quoi${F}?! Voilà`;
  assert.deepEqual(lu(t, phrases(t)), [
    'M. Dupont arriva.',
    `Il dit${N}: «${N}Bon.${N}»`,
    `Puis… rien${F}!`,
    `Quoi${F}?!`,
    'Voilà'
  ]);
  const longue = Array.from({ length: 12 }, (_, i) => (i ? 'mot' : 'Mot') + i).join(' ') + '.',
    r = longues(`Court. ${longue} Fin.`, 12);
  assert.deepEqual([r.n, r.arrets], [1, [7]]);
  assert.equal(longues(longue, 13).n, 0);
  assert.deepEqual(phrases('   '), []);
});
test('REC-09 : adverbes en -ment', () => {
  const connus = new Set(['moments', 'aimes', 'formes', 'vêtements', 'doucement', 'moment']),
    oui = (m: string) => temoins(m).every(x => !connus.has(x));
  const t = 'Doucement, au moment où ils aiment et forment un vêtement, lentement. Comment ? Ciment-colle.';
  assert.deepEqual(enMent(t), ['doucement', 'moment', 'aiment', 'forment', 'vêtement', 'lentement', 'ciment']);
  assert.deepEqual(lu(t, adverbes(t, oui).traits), ['Doucement', 'lentement', 'Ciment']);
  assert.deepEqual(temoins('lentement'), ['lentements', 'lentemes']);
});
test('REC-09 : répétitions proches', () => {
  const o = { ecart: 8, outils: new Set(['dans', 'elle', 'avec']) },
    m = (p: string[]) => repetitions(p, o).map((r, i) => lu(p[i], r.traits));
  assert.deepEqual(m(['La porte grinça. Elle poussa les portes.']), [['porte', 'portes']]);
  assert.deepEqual(m(['Il vit la caisse.', 'Une caisse neuve.']), [['caisse'], ['caisse']]);
  assert.deepEqual(m(['Marthe entra. Alors Marthe sortit.', 'Marthe revint.']), [
    [], []
  ], 'les noms propres reviennent');
  assert.deepEqual(m(['La grue. Un deux trois quatre cinq six sept huit neuf dix. La grue.']), [[]], 'trop loin');
  assert.deepEqual(m(['Dans elle avec elle dans avec']), [[]]);
  assert.deepEqual(m(['Porte fermée, porte close.']), [['Porte', 'porte']]);
  assert.deepEqual(repetitions(['pluie et pluie'], o)[0].arrets, [0, 9]);
});
