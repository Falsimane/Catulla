import test from 'node:test';
import assert from 'node:assert/strict';
import {
  accorder, delier, enColonnes, type Lien, lireTrame, marquer, nomsCourts, nommerColonne, nommerLien, ordreDe,
  premiereTrame, presentsDe, relier, renouer, repartir, retirerColonne, romain, separer, type Trame
} from '../src/trame.ts';

const fil = (s: string): Lien[] => s.split(' ').filter(Boolean).map(x => {
  const [p, mot] = x.split(':');
  return { de: p[0], vers: p[1], ...(mot ? { mot } : {}) };
}), dit = (l: Lien[]) => l.map(x => x.de + x.vers + (x.mot ? ':' + x.mot : '')).sort().join(' '),
  renoue = (l: string, avant: string, apres: string, seules = '') =>
    dit(renouer(fil(l), [...avant], [...apres], new Set(seules)));

test('le fil suit l’ordre du livre', () => {
  assert.equal(renoue('ab bc', 'abc', 'abxc'), 'ab bx xc', 'une scène s’insère');
  assert.equal(renoue('ab bc', 'abc', 'abcx'), 'ab bc cx', 'à la fin');
  assert.equal(renoue('ab bc', 'abc', 'xabc'), 'ab bc xa', 'au début');
  assert.equal(renoue('ab bc cd', 'abcd', 'acd'), 'ac cd', 'une scène part : le fil se referme');
  assert.equal(renoue('ab bc cd', 'abcd', 'acbd'), 'ac bd cb', 'une scène se déplace');
  assert.equal(renoue('ab bc cd de', 'abcde', 'acdbe'), 'ac be cd db', 'plus loin');
  assert.equal(renoue('', 'a', 'ax'), 'ax', 'la deuxième scène suit la première');
  assert.equal(renoue('', '', 'xyz'), 'xy yz');
  assert.equal(renoue('', 'ab', 'axb'), '', 'pas de fil ici : rien ne se relie tout seul');
  assert.equal(renoue('', 'ab', 'abx'), '', 'ni à la fin');
  assert.equal(renoue('ab', 'abc', 'acb'), 'ab', 'une scène à l’écart du fil y reste');
});
test('les flèches de l’auteur restent', () => {
  assert.equal(renoue('ab bc cd ad:annonce', 'abcd', 'abxcd'), 'ab ad:annonce bx cd xc');
  assert.equal(renoue('ab bc ac', 'abc', 'ac'), 'ac', 'pas deux fois la même');
  assert.equal(renoue('ab:donc bc', 'abc', 'axbc'), 'ax:donc bc xb', 'le mot reste sur le premier morceau');
  assert.equal(
    renoue('ab:donc bc cd', 'abcd', 'acdb'),
    'ab:donc ac cd db',
    'un mot dit : la flèche suit ses deux scènes'
  );
  assert.equal(renoue('ab:donc bc', 'abc', 'ac'), 'ac', 'le mot part avec la scène');
  assert.equal(renoue('ab bc', 'abc', 'abxc', 'x'), 'ab bc', 'une scène à part ne coupe pas le fil');
  assert.equal(renoue('ba', 'ab', 'ba'), 'ba', 'une flèche à rebours reste une flèche');
});
test('n’importe quel remaniement garde des flèches justes', () => {
  let g = 7;
  const hasard = (n: number) => (g = (g * 48271) % 2147483647) % n;
  for (let k = 0; k < 400; k++) {
    const lettres = [...'abcdefgh'],
      avant = lettres.slice(0, 2 + hasard(6)), apres = lettres.filter(() => hasard(4) > 0);
    for (let i = apres.length - 1; i > 0; i--) { const j = hasard(i + 1);[apres[i], apres[j]] = [apres[j], apres[i]]; }
    const l = premiereTrame([{ id: 'c', nom: '', scenes: avant }]).liens, r = renouer(l, avant, apres),
      cles = r.map(x => x.de + x.vers);
    assert.equal(new Set(cles).size, cles.length);
    // Un livre entièrement relié le reste, quoi qu'on y fasse.
    assert.equal(dit(r), dit(premiereTrame([
      { id: 'c', nom: '', scenes: apres }
    ]).liens), `${avant.join('')} ${apres.join('')}`);
  }
});
const cols = (s: string) => s.split('|').map((x, k) => ({ id: `c${k}`, nom: `C${k}`, scenes: [...x] })),
  ditCols = (l: { scenes: string[] }[]) => l.map(c => c.scenes.join('')).join('|');
test('les colonnes suivent l’ordre du livre', () => {
  assert.equal(ditCols(repartir(cols('abc|def|gh'), [...'abcdefgh'])), 'abc|def|gh');
  assert.equal(ditCols(repartir(cols('abc|def|gh'), [
    ...'bcdefagh'
  ])), 'bc|def|agh'.replace('def|agh', 'defa|gh'), 'une scène partie ailleurs prend la colonne d’arrivée');
  assert.equal(ditCols(repartir(cols('abc|def'), [...'abcxdef'])), 'abcx|def', 'une scène neuve suit celle d’avant');
  assert.equal(ditCols(repartir(cols('abc|def'), [...'xabcdef'])), 'xabc|def');
  assert.equal(ditCols(repartir(cols('abc|def'), [...'abcdefx'])), 'abc|defx');
  assert.equal(ditCols(repartir(cols('abc||d'), [...'abcd'])), 'abc||d', 'une colonne vide reste');
  assert.equal(ditCols(repartir(cols('abc|'), [...'abcx'])), 'abcx|');
  assert.equal(ditCols(repartir(cols('abc|'), [...'abcx'], new Map([['x', 1]]))), 'abc|x', 'colonne choisie');
  assert.equal(ditCols(repartir(cols('abc|def'), [...'def'])), '|def');
  assert.equal(ditCols(repartir(cols('abc|def'), [])), '|');
  assert.equal(ditCols(repartir(cols('ab|cd'), [...'cabd'], new Map([['c', 0]]))), 'cab|d');
});
test('accorder ne change rien quand rien n’a changé', () => {
  const t = premiereTrame(cols('ab|c'));
  assert.equal(accorder(t, [...'abc']), t);
  assert.deepEqual(ordreDe(accorder(t, [...'cab'])), [...'cab']);
});
test('gestes', () => {
  const t = premiereTrame([{ id: 'c1', nom: '', scenes: [...'abcd'] }]), nom = (n: number) => 'Acte ' + romain(n);
  assert.ok(!enColonnes(t));
  assert.equal(relier(t, 'a', 'b'), null);
  assert.equal(relier(t, 'a', 'a'), null);
  assert.equal(dit(relier(t, 'b', 'a')!.liens), 'ba bc cd', 'l’autre sens remplace');
  assert.equal(dit(delier(t, 'a', 'b')!.liens), 'bc cd');
  assert.equal(delier(t, 'a', 'c'), null);
  assert.equal(dit(nommerLien(t, 'a', 'b', ' donc ')!.liens), 'ab:donc bc cd');
  assert.equal(nommerLien(t, 'a', 'b', ''), null);
  const deux = separer(t, 'c2', 'c', nom);
  assert.deepEqual(deux.colonnes.map(c => [c.nom, c.scenes.join('')]), [['Acte I', 'ab'], ['Acte II', 'cd']]);
  assert.deepEqual(separer(t, 'c2', null, nom).colonnes.map(c => c.scenes.join('')), ['abcd', '']);
  assert.deepEqual(separer(t, 'c2', 'a', nom).colonnes.map(c => c.scenes.join('')), ['abcd', ''], 'déjà la première');
  assert.equal(nommerColonne(deux, 'c2', 'Le retour')!.colonnes[1].nom, 'Le retour');
  assert.equal(nommerColonne(deux, 'c2', '  '), null);
  assert.deepEqual(retirerColonne(deux, 'c2')!.colonnes.map(c => c.scenes.join('')), ['abcd']);
  assert.deepEqual(retirerColonne(deux, 'c1')!.colonnes.map(c => [c.nom, c.scenes.join('')]), [['Acte II', 'abcd']]);
  assert.ok(!enColonnes(retirerColonne(retirerColonne(deux, 'c2')!, 'c1')!));
  assert.deepEqual([1, 4, 9, 14, 29].map(romain), ['I', 'IV', 'IX', 'XIV', 'XXIX']);
});
test('le choix de l’auteur l’emporte sur le texte', () => {
  let t: Trame = premiereTrame(cols('ab'));
  assert.deepEqual(presentsDe(t, 'a', ['y'], ['x', 'y', 'z']), ['y']);
  t = marquer(marquer(t, 'a', 'y', false), 'a', 'z', true);
  assert.deepEqual(presentsDe(t, 'a', ['y'], ['x', 'y', 'z']), ['z']);
  t = marquer(marquer(t, 'a', 'y', undefined), 'a', 'z', undefined);
  assert.deepEqual(t.presents, {});
});
test('un plan abîmé se lit sans faute', () => {
  for (const x of [undefined, null, 3, 'x', [], {}, { colonnes: {} }, { colonnes: [null, 3, {}] }])
    assert.equal(lireTrame(x), null);
  assert.deepEqual(lireTrame({
    colonnes: [{ id: 'c', nom: 4, scenes: ['a', 'a', 3, 'b'] }, { id: 'c', nom: 'x' }, { id: 'd', scenes: ['b', 'e'] }],
    liens: [{ de: 'a', vers: 'b', mot: 3 }, { de: 'a', vers: 'b' }, { de: 'a', vers: 'a' }, { de: 'a', vers: 'q' }, 5],
    presents: { a: { f: true, g: 'oui' }, b: 3 }
  }), {
    colonnes: [{ id: 'c', nom: '', scenes: ['a', 'b'] }, { id: 'd', nom: '', scenes: ['e'] }],
    liens: [{ de: 'a', vers: 'b' }], presents: { a: { f: true }, b: {} }
  });
});
test('un prénom suffit quand il est seul', () => {
  assert.deepEqual(
    nomsCourts([
      'Jeanne Morvan', 'Yves Kermeur', 'Le maire', 'Paul Roux', 'Paul Noir', 'Mme Le Goff', 'Loïc',
      'L’inconnu du quai'
    ]),
    ['Jeanne', 'Yves', 'Le maire', 'Paul Roux', 'Paul Noir', 'Mme Le Goff', 'Loïc', 'L’inconnu du quai']
  );
});
