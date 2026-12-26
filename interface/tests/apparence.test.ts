import test from 'node:test'; import assert from 'node:assert/strict';
import { DEFAUT, fusion, sansRangement } from '../src/defauts.ts'; import { classer, plier } from '../src/filtre.ts';
test('préférences : les anciennes valeurs par défaut prennent les nouvelles', () => {
  const v = {
    largeur: 38,
    interligne: 1.6,
    classeur: 270,
    inspecteur: 290,
    colonnes: ['etiquette', 'statut', 'mots', 'objectif', 'progression'],
    onglet: 'proprietes',
    volets: [{ mode: 'liege', taille: 220, colonnes: 3, numeros: true }],
    police: 'Noto Serif',
    taille: 18
  },
    p = fusion(v);
  assert.deepEqual([
    p.largeur,
    p.interligne,
    p.classeur,
    p.inspecteur,
    p.colonnes,
    p.onglet,
    p.apparence
  ], [DEFAUT.largeur, DEFAUT.interligne, DEFAUT.classeur, DEFAUT.inspecteur, DEFAUT.colonnes, 'fiche', 3]);
  assert.deepEqual(p.volets[0], { ...DEFAUT.volets[0], mode: 'liege', taille: 240, colonnes: 3, numeros: true });
  assert.equal(v.largeur, 38);
});
test('préférences : un choix de l’utilisateur ne bouge pas', () => {
  const p = fusion({
    largeur: 44,
    interligne: 2,
    classeur: 300,
    colonnes: ['mots'],
    taille: 22,
    police: 'Cantarell',
    theme: 'sombre',
    recents: ['/a'],
    volets: [{ mode: 'plan', taille: 300, colonnes: 0, numeros: false }]
  });
  assert.deepEqual([
    p.largeur,
    p.interligne,
    p.classeur,
    p.colonnes,
    p.taille,
    p.police,
    p.theme,
    p.recents,
    p.volets[0].taille
  ], [44, 2, 300, ['mots'], 22, 'Cantarell', 'sombre', ['/a'], 300]);
});
test('préférences : une fois passées, les valeurs choisies restent, même anciennes', () => {
  const p = fusion({
    apparence: 2,
    largeur: 38,
    interligne: 1.6,
    volets: [{ mode: 'texte', taille: 220, colonnes: 0, numeros: false }]
  });
  assert.deepEqual([p.largeur, p.interligne, p.volets[0].taille], [38, 1.6, 220]);
});
test('préférences : accueil au lancement, sauf choix fait depuis', () => {
  assert.equal(DEFAUT.rouvrir, false);
  assert.equal(fusion({ rouvrir: true }).rouvrir, false);
  assert.equal(fusion({ apparence: 2, rouvrir: true, largeur: 38 }).rouvrir, false);
  assert.equal(fusion({ apparence: 3, rouvrir: true }).rouvrir, true);
});
test('préférences : fichier vide ou abîmé', () => {
  assert.deepEqual(fusion({}), DEFAUT);
  assert.deepEqual(fusion({ largeur: 'x', volets: 3, typo: null } as never), DEFAUT);
});
test('filtre : accents, ligatures, ordre', () => {
  assert.equal(plier('Œuvre d’Été'), "oeuvre d'ete");
  const n = ['Le port', 'Portrait', 'Exporter', 'À propos', 'Transport'].map(x => [x, plier(x)] as const);
  assert.deepEqual(classer(n, ['port']), ['Portrait', 'Le port', 'Exporter', 'Transport']);
  assert.deepEqual(classer(n, ['po', 'le']), ['Le port']);
  assert.deepEqual(classer(n, ['a.b(']), []);
  assert.equal(classer(n, []).length, 5);
});

test('un départ de secours oublie la place des panneaux, rien d’autre', () => {
  const v = {
    apparence: 3,
    division: 'cote',
    volets: [null],
    onglet: 'xyz',
    recents: ['a'],
    abrev: [['b', 'c']],
    theme: 'sombre'
  },
    p = fusion(sansRangement(v));
  assert.equal(p.division, 'non');
  assert.equal(p.onglet, DEFAUT.onglet);
  assert.deepEqual(p.volets, DEFAUT.volets);
  assert.deepEqual([p.recents, p.abrev, p.theme], [['a'], [['b', 'c']], 'sombre']);
  assert.deepEqual(fusion(sansRangement(null as never)), DEFAUT);
});
