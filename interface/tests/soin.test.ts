// Un contenu que le schéma ne connaît pas : le texte reste, l'inconnu s'en va, ce qui était bon ne change pas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assainir, section, soignes, texteDe } from '../src/schema.ts';
const p = (...content: object[]) => ({ type: 'paragraphe', attrs: { style: 'corps' }, content });
const x = (text: string, ...marks: object[]) => ({ type: 'text', text, ...(marks.length ? { marks } : {}) });
test('un contenu valide passe sans retouche', () => {
  const l = [
    p(x('Un '), x('deux', { type: 'italique' })),
    { type: 'separateur' },
    p(x('a'), { type: 'note', content: [x('b')] })
  ];
  const n = section('bon', l);
  assert.equal(soignes.has('bon'), false);
  assert.deepEqual(JSON.parse(JSON.stringify(n.content.toJSON())), l);
  assert.equal(assainir(l).pertes, 0);
});
test('des marques en désordre ou en double ne sont pas une perte', () => {
  const l = [p(x('a', { type: 'gras' }, { type: 'italique' }, { type: 'gras' }))];
  const n = section('ordre', l);
  assert.equal(soignes.has('ordre'), false);
  assert.equal(n.firstChild!.firstChild!.marks.length, 2);
});
test('blocs, marques et liens inconnus : le texte reste', () => {
  const l = [
    { type: 'tableau', content: [{ type: 'case', content: [p(x('Un.'))] }] }, 'brut', null, 3,
    p(x('Deux', { type: 'clignotant' }), x(''), x(' trois', { type: 'lien', attrs: { href: 'javascript:alert(1)' } }), {
      type: 'image'
    }),
    { type: 'titre', content: [x('Quatre')] }, { type: 'text', text: 'Cinq' }
  ];
  const n = section('mal', l as never);
  n.check();
  assert.equal(soignes.has('mal'), true);
  assert.deepEqual(texteDe(n).split('\n').filter(Boolean), ['Un.', 'Deux trois', 'Quatre', 'Cinq']);
  assert.equal(JSON.stringify(n.toJSON()).includes('javascript'), false);
});
test('rien de lisible : un paragraphe vide', () => {
  for (const c of [null, undefined, {}, [], 3, 'x', [[]], [{ type: 'section', content: [] }]])
    section('vide', c as never).check();
});
