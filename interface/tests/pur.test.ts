import test from 'node:test'; import assert from 'node:assert/strict';
import { corriger, nettoyer, REGLES } from '../src/typo.ts';
import { compter } from '../src/compte.ts';
import * as A from '../src/arbre.ts';
const N = '\u00a0', F = '\u202f';
/** Simule la frappe caractère par caractère. */
const taper = (s: string, r = REGLES) => {
  let t = '';
  for (const c of s) { t += c; const k = corriger(t, r); if (k) t = t.slice(0, t.length - k.efface) + k.insere; }
  return t;
};
test('frappe : table de cas', () => {
  for (const [e, s] of [
    [
      'Quoi?',
      `Quoi${F}?`
    ], [
      'Quoi ?',
      `Quoi${F}?`
    ], [
      'Non !',
      `Non${F}!`
    ], ['oui;', `oui${F};`], ['Voici: rien', `Voici${N}: rien`], ['Voici : rien', `Voici${N}: rien`],
    [
      'Quoi ?!',
      `Quoi${F}?!`
    ], [
      'Quoi!!!',
      `Quoi${F}!!!`
    ], [
      '(!)', '(!)'
    ], [
      'à 12:30 pile', 'à 12:30 pile'
    ], [
      '12:30:45', '12:30:45'
    ], ['voir https://x.fr/a?b=1;c:d', 'voir https://x.fr/a?b=1;c:d'], ['moi@x.fr:', 'moi@x.fr:'],
    [
      'Il dit "oui".',
      `Il dit «${N}oui${N}».`
    ], [
      '"Il a dit "non" hier"',
      `«${N}Il a dit “non” hier${N}»`
    ], ['« oui »', `«${N}oui${N}»`], ['«oui»', `«${N}oui${N}»`], ['"Oui?"', `«${N}Oui${F}?${N}»`],
    [
      "l'arbre", 'l’arbre'
    ], [
      '5\' 3', "5' 3"
    ], [
      'Bon...', 'Bon…'
    ], [
      '- Viens.',
      `—${N}Viens.`
    ], [
      '-- Viens',
      `—${N}Viens`
    ], ['— Viens', `—${N}Viens`], ['mot-composé', 'mot-composé'], ['oui -- non', 'oui – non'], ['Fin… ?', `Fin…${F}?`],
    ["l'\"arbre\"", `l’«${N}arbre${N}»`],
  ]) assert.equal(taper(e), s, e);
  assert.equal(taper('Quoi ? "a" l\'b...', {
    espaces: false,
    guillemets: false,
    apostrophes: false,
    dialogues: false,
    tirets: false,
    suspension: false
  }), 'Quoi ? "a" l\'b...');
});
test('nettoyage : table de cas', () => {
  for (const [e, s] of [
    [
      '- Quoi ? dit-il.',
      `—${N}Quoi${F}? dit-il.`
    ], [
      'Il dit : "Oui !"',
      `Il dit${N}: «${N}Oui${F}!${N}»`
    ], [
      "L'été, à 12:30, voir https://a.b/c?d=e.", 'L’été, à 12:30, voir https://a.b/c?d=e.'
    ], ['Hein ? !', `Hein${F}?!`], ['`a ? b : c`', '`a ? b : c`'], ['...', '…'], ['', ''],
  ]) assert.equal(nettoyer(e), s, e);
});
test('nettoyage idempotent sur textes aléatoires', () => {
  const m = [
    '"', '«', '»', '“', '”', "'", '’', ' ', ' ', N, F, ':', ';', '!', '?', '.', '...', '-', '--',
    '---', '–', '—', 'mot', 'l', 'été', '12:30', '12', 'https://x.fr/a?b', 'a@b.fr', '`c ?`', '(',
    ')', '…', '\ue000'
  ];
  let g = 7; const h = () => (g = (g * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 60000; i++) {
    let t = '';
    for (let k = h() * 14; k > 0; k--) t += m[Math.floor(h() * m.length)];
    const a = nettoyer(t);
    assert.equal(nettoyer(a), a, JSON.stringify(t));
  }
});
test('texte tapé proprement : le nettoyage n’y change rien', () => {
  for (const s of ['- Quoi? dit-il; "oui": non!', 'Il dit "a "b" c" ici...', "aujourd'hui à 12:30"])
    assert.equal(nettoyer(taper(s)), taper(s));
});
test('compteur', () => {
  assert.deepEqual(compter(`—${N}L’arbre, dit-il${N}: quoi${F}?`), { mots: 3, signes: 26, sansEspaces: 21 });
  assert.equal(compter('').mots, 0);
  assert.equal(compter('un\ndeux\n').mots, 2);
  assert.equal(compter('un\ndeux\n').signes, 6);
  assert.equal(compter('é😀').signes, 2);
});
const n = (id: string, ...e: A.Noeud[]): A.Noeud => ({ id, enfants: e });
const arbre = () => [n('M', n('c1', n('a'), n('b'), n('c')), n('c2', n('d'))), n('R'), n('T', n('m')), n('X')];
const f = (a: A.Arbre | null) => a && JSON.stringify(
  a,
  (k, v) => k === 'enfants' ? (v.length ? v : undefined) : v
).replace(
  /"|id:|enfants:/g,
  ''
);
const FIX = ['M', 'R', 'T', 'X'];
test('arbre : déplacements', () => {
  const a = arbre();
  assert.deepEqual(A.enfants(A.trouver(A.deplacer(a, [
    'a', 'c'
  ], { parent: 'c2', rang: 1 }, FIX)!, 'c2')!).map(x => x.id), [
    'd', 'a', 'c'
  ]);
  assert.deepEqual(A.enfants(A.trouver(A.deplacer(a, ['a'], { parent: 'c1', rang: 3 }, FIX)!, 'c1')!).map(x => x.id), [
    'b', 'c', 'a'
  ]);
  assert.equal(A.deplacer(a, ['c1'], { parent: 'a', rang: 0 }, FIX), null);
  assert.equal(A.deplacer(a, ['M'], { parent: 'R', rang: 0 }, FIX), null);
  assert.deepEqual(A.sommets(a, ['b', 'c1']), ['c1']);
  assert.deepEqual(A.enfants(A.trouver(A.pousser(a, ['b', 'c'], 'haut', FIX)!, 'c1')!).map(x => x.id), ['b', 'c', 'a']);
  assert.equal(A.pousser(a, ['a'], 'haut', FIX), null);
  assert.deepEqual(A.place(A.pousser(a, ['b'], 'gauche', FIX)!, 'b'), { parent: 'M', rang: 1 });
  assert.deepEqual(A.place(A.pousser(a, ['b'], 'droite', FIX)!, 'b'), { parent: 'a', rang: 0 });
  assert.deepEqual(A.place(A.pousser(a, ['c1'], 'gauche', FIX)!, 'c1'), {
    parent: '',
    rang: 1
  }, 'un dossier peut sortir au premier niveau');
  assert.equal(A.pousser(a, ['R'], 'haut', FIX), null, 'une racine ne bouge pas');
  assert.equal(f(a), f(arbre()), 'arbre d’origine intact');
});
test('arbre : corbeille', () => {
  const a = arbre(), b = A.jeter(a, ['b', 'c1'], 'X', FIX)!; assert.deepEqual(A.ancetres(b, 'b'), ['X', 'c1']);
  assert.equal(f(A.restaurer(b, 'c1', 'X', 'M', FIX)!), f(a));
  const c = A.jeter(a, ['b'], 'X', FIX)!, d = A.jeter(c, ['c1'], 'X', FIX)!;
  assert.deepEqual(A.place(A.restaurer(d, 'b', 'X', 'M', FIX)!, 'b'), { parent: 'M', rang: 1 });
  assert.equal(A.jeter(c, ['b'], 'X', FIX), null);
});
test('arbre : place d’un nouveau document', () => {
  const a = arbre(), c = (i: string) => 'MRTXc1c2'.includes(i) && i !== 'c';
  assert.deepEqual(A.placeNouveau(a, 'a', c, 'M'), { parent: 'c1', rang: 1 });
  assert.deepEqual(A.placeNouveau(a, 'c2', c, 'M'), { parent: 'c2', rang: 1 });
  assert.deepEqual(A.placeNouveau(a, undefined, c, 'M'), { parent: 'M', rang: 2 });
});
test('arbre : dossiers libres au premier niveau', () => {
  const a = arbre(), b = A.deplacer(a, ['c1'], { parent: '', rang: 1 }, FIX)!;
  assert.deepEqual(b.map(n => n.id), ['M', 'c1', 'R', 'T', 'X']);
  const c = A.jeter(b, ['c1'], 'X', FIX)!;
  assert.equal(f(A.restaurer(c, 'c1', 'X', 'M', FIX)), f(b));
  assert.deepEqual(A.placeNouveau(b, 'c1', () => false, 'M'), { parent: '', rang: 2 });
});
test('arbre : grouper, dégrouper, fusionner', () => {
  const a = arbre(), g = A.grouper(a, ['b', 'c'], 'N', FIX)!;
  assert.deepEqual(A.fils(g, 'c1').map(n => n.id), ['a', 'N']);
  assert.deepEqual(A.fils(g, 'N').map(n => n.id), ['b', 'c']);
  const d = A.degrouper(g, 'N', 'X', FIX)!;
  assert.deepEqual(A.fils(d, 'c1').map(n => n.id), ['a', 'b', 'c'], 'ordre initial');
  assert.deepEqual(A.fils(d, 'X').map(n => n.id), ['N']);
  assert.equal(A.degrouper(a, 'M', 'X', FIX), null);
  assert.equal(A.grouper(a, ['M'], 'N', FIX), null);
  const u = A.fusionner(a, ['c2', 'a'], 'X', FIX)!;
  assert.deepEqual(A.fils(u, 'a').map(n => n.id), ['d'], 'les enfants non choisis suivent');
  assert.deepEqual(A.fils(u, 'X').map(n => n.id), ['c2']);
  assert.equal(A.fusionner(a, ['a'], 'X', FIX), null);
});
