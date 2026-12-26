import assert from 'node:assert/strict';
import { test } from 'node:test';
import { motif, pistes, rendu, type Motif } from '../src/motif.ts';
import { REGLES } from '../src/typo.ts';
import { occurrences } from '../src/occurrences.ts';
import { CHAMPS, appliquer, remplacements, type Source } from '../src/editions.ts';
import { schema, section, texteDe, type Bloc } from '../src/schema.ts';
const N = '\u00a0', F = '\u202f', M = (cherche: string, o: Partial<Motif> = {}): Motif => ({
  cherche, remplace: '', casse: false, mot: false, accents: false, ...o
}),
  tout = (q: string, t: string, o: Partial<Motif> = {}) => [...t.matchAll(motif(M(q, o))!)].map(x => x[0]);
const DIT = `Il dit «${N}bonjour${N}», puis “bonjour” et "bonjour".`;
test('guillemets : la touche du clavier trouve toutes les formes', () => {
  assert.deepEqual(tout('"bonjour"', DIT), [`«${N}bonjour${N}»`, '“bonjour”', '"bonjour"']);
  for (const q of ['« bonjour »', '«bonjour»', '“bonjour”', `«${N}bonjour${N}»`, '" bonjour "'])
    assert.equal(tout(q, DIT).length, 3, q);
  assert.deepEqual(tout('dit "bonj', DIT), [`dit «${N}bonj`]);
  assert.deepEqual(tout('jour"', DIT), [`jour${N}»`, 'jour”', 'jour"']);
  assert.deepEqual(tout('" dit-il', `«${N}Non${N}» dit-il.`), ['» dit-il']);
  assert.deepEqual(tout('"oui" et "non"', `«${N}oui${N}» et «${N}non${N}»`).length, 1);
  assert.equal(tout('"', DIT).length, 6);
  assert.deepEqual(tout('«', DIT), ['«', '“', '"', '"']);
  assert.deepEqual(tout('""', DIT), []);
});
test('apostrophes, espaces, ponctuation, tirets, suspension', () => {
  for (const q of ["l'eau", 'l’eau', 'L’EAU']) assert.equal(tout(q, 'l’eau et l\'eau').length, 2, q);
  for (const q of ['quoi ?', 'quoi?', `quoi${N}?`]) assert.equal(tout(q, `quoi${F}? quoi ? quoi?`).length, 3, q);
  assert.deepEqual(tout('un mot', `un${N}mot, un  mot`), [`un${N}mot`, 'un  mot']);
  assert.deepEqual(tout('  ', 'un  mot de trop'), ['  ']);
  assert.equal(tout('Ah...', 'Ah… Ah...').length, 2);
  assert.equal(tout('Ah…', 'Ah… Ah...').length, 2);
  assert.equal(tout('- Bonjour', `—${N}Bonjour, – Bonjour`).length, 2);
  assert.equal(tout('-- Bonjour', `—${N}Bonjour`).length, 1);
  assert.equal(tout('peut-être', 'peut-être, peut‑être, peut—être').length, 2);
});
test('accents et ligatures : ignorés, ou exacts si on le demande', () => {
  const t = 'Étienne, Etienne, e\u0301tienne';
  assert.equal(tout('etienne', t).length, 3);
  assert.equal(tout('étienne', t).length, 3);
  assert.deepEqual(tout('étienne', t, { accents: true }), ['Étienne', 'e\u0301tienne']);
  assert.deepEqual(tout('etienne', t, { accents: true }), ['Etienne']);
  assert.deepEqual(tout('ou', 'ou, où', { accents: true }), ['ou']);
  for (const accents of [false, true]) {
    assert.equal(tout('coeur', 'cœur, coeur, CŒUR', { accents }).length, 3);
    assert.equal(tout('cœur', 'cœur, coeur, Cœur', { accents }).length, 3);
  }
  assert.deepEqual(tout('Coeur', 'Cœur cœur', { casse: true }), ['Cœur']);
  assert.deepEqual(tout('ca', 'ça va', {}), ['ça']);
});
test('mot entier, casse, signes sans pouvoir, place exacte', () => {
  assert.deepEqual(tout('marin', 'Marin marine marin', { mot: true }), ['Marin', 'marin']);
  assert.deepEqual(tout('marin', 'Marin marine marin', { mot: true, casse: true }), ['marin']);
  assert.equal(tout('eau', 'l’eau, beau, eau2', { mot: true }).length, 1);
  assert.equal(tout('"oui"', `dit«${N}oui${N}»`, { mot: true }).length, 1);
  assert.equal(tout('14', '1914 14', { mot: true }).length, 1);
  for (const q of ['a.*', '(b', '$&', '[x]', 'c\\d', '{2}', 'a/b', '^', '|'])
    assert.deepEqual(tout(q, 'a.* (b $& [x] c\\d {2} a/b ^ |'), [q], q);
  assert.equal(motif(M('')), null);
  assert.equal([...'İstanbul, marin'.matchAll(motif(M('marin'))!)][0].index, 10);
});
test('ce qui remplace suit la typographie et les majuscules du mot remplacé', () => {
  const r = (trouve: string, cherche: string, remplace: string, o: Partial<Motif> = {}) =>
    rendu(trouve, M(cherche, { remplace, ...o }), REGLES);
  assert.equal(r('Soleil', 'soleil', 'lune'), 'Lune');
  assert.equal(r('SOLEIL', 'soleil', 'lune'), 'LUNE');
  assert.equal(r('soleil', 'soleil', 'lune'), 'lune');
  assert.equal(r('Soleil', 'soleil', 'lune', { casse: true }), 'lune');
  assert.equal(r('Jean', 'jean', 'Paul'), 'Paul');
  assert.equal(r('L’eau', "l'eau", "l'onde"), 'L’onde');
  assert.equal(r('x', 'x', 'l\''), 'l’');
  assert.equal(r('x', '"non"', '"oui"'), `«${N}oui${N}»`);
  assert.equal(r('x', 'x', 'quoi ?'), `quoi${F}?`);
  assert.equal(r('x', 'x', '"'), '"');
  assert.equal(r('x', 'x', '- y'), '- y');
  assert.equal(r('x', 'x', '$1 $& $$'), '$1 $& $$');
  assert.equal(r('x', 'x', ''), '');
  assert.equal(rendu('x', M('x', { remplace: "l'eau" }), { ...REGLES, apostrophes: false }), "l'eau");
});
const p = (...content: unknown[]) => ({ type: 'paragraphe', attrs: { style: 'corps' }, content }) as unknown as Bloc,
  mots = (text: string, ...m: string[]) => ({
    type: 'text',
    text,
    ...(m.length ? { marks: m.map(type => ({ type })) } : {})
  });
test('occurrences : places exactes dans plusieurs documents, notes comprises, dans l’ordre', () => {
  const doc = schema.node('doc', null, [
    section('a', [
      p(mots('Un mar'), mots('in', 'italique'), { type: 'note', content: [mots('Le marin, marin.')] }, mots(' marin')),
      p(),
      p(mots(`«${N}Marin${N}»`))
    ]),
    section('b', [p(mots('marin'), { type: 'saut_ligne' }, mots('marin'))])
  ]), l = occurrences(doc, motif(M('marin'))!);
  assert.deepEqual(l.map(x => doc.textBetween(x.de, x.a)), [
    'marin', 'marin', 'marin', 'marin', 'Marin', 'marin', 'marin'
  ]);
  assert.deepEqual(l.map(x => x.note >= 0), [false, true, true, false, false, false, false]);
  assert.equal(doc.nodeAt(l[1].note)!.type, schema.nodes.note);
  assert.deepEqual([...l].sort((x, y) => x.de - y.de), l);
  assert.equal(occurrences(doc, motif(M('marin', { casse: true }))!).length, 6);
});
test('remplacement partout : guillemets et typographie', () => {
  const s = {
    id: 'a',
    titre: '« Oui »',
    synopsis: 'dit "oui"',
    notes: [],
    contenu: [p(mots(`Un «${N}oui${N}» franc.`))]
  } as Source,
    e = remplacements([s], M('"oui"', { remplace: '"non"', accents: true }), CHAMPS, REGLES), [r] = appliquer([s], e);
  assert.equal(e.length, 3);
  assert.equal(r.champs.titre, `«${N}Non${N}»`);
  assert.equal(r.champs.synopsis, `dit «${N}non${N}»`);
  assert.equal(texteDe(section('a', r.champs.contenu!)).trim(), `Un «${N}non${N}» franc.`);
});
test('pistes d’une recherche dans le projet', () => {
  assert.deepEqual(pistes('Yves Kermeur'), ['Yves Kermeur', 'Yves', 'Kermeur']);
  assert.deepEqual(pistes('"vieux marin"'), ['vieux marin']);
  assert.deepEqual(pistes('« vieux marin » mer'), ['vieux marin mer', 'vieux marin', 'mer']);
  assert.deepEqual(pistes(' " '), []);
});
