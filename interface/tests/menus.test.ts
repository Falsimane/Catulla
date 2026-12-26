import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIRECTES, type Groupe, type Ligne, LIGNES, MENUS, menuTexte, rangees } from '../src/menus.ts';
import { STYLES_PARA } from '../src/schema.ts';
import { t } from '../src/textes.ts';

const groupes = (l: Ligne[]): Groupe[] => l.filter((x): x is Groupe => typeof x !== 'string');
const tous: [string, Ligne[]][] = [
  ...MENUS,
  ['clic droit', menuTexte(false, false)], ['clic droit, lien et sélection', menuTexte(true, true)]
];

test('aucun menu ni sous-menu n’est trop long', () => {
  for (const [m, l] of tous) for (const [n, x] of [[m, l] as const, ...groupes(l).map(g => [g.nom, g.l] as const)]) {
    const k = x.filter(y => y !== '-').length;
    // Un lien sous le curseur ajoute une ligne au clic droit.
    assert.ok(k >= 2 && k <= LIGNES + (m.includes('lien') ? 1 : 0), `${m} › ${n} : ${k} lignes`);
  }
});
test('un trait sépare toujours deux entrées', () => {
  for (const [m, l] of tous) for (const x of [l, ...groupes(l).map(g => g.l)])
    assert.ok(x[0] !== '-' && x.at(-1) !== '-' && x.every((y, i) => y !== '-' || x[i + 1] !== '-'), m);
});
test('chaque commande a une seule place, et un nom', () => {
  const l = [...MENUS.flatMap(([, x]) => rangees(x).map(y => y[0])), ...DIRECTES];
  assert.deepEqual(l.filter((x, i) => l.indexOf(x) !== i), []);
  for (const c of [...l, ...tous.flatMap(([, x]) => groupes(x).map(g => g.nom))]) assert.ok(t(c), c);
  for (const s of STYLES_PARA) assert.ok(l.includes(s), s);
});
test('une commande dit le sous-menu où elle se range', () => {
  const docs = MENUS.find(m => m[0] === 'm_documents')![1];
  assert.deepEqual(rangees(docs).find(x => x[0] === 'copier_vers'), ['copier_vers', ['sm_envoyer']]);
  assert.deepEqual(rangees(docs).find(x => x[0] === 'renommer'), ['renommer', []]);
});
