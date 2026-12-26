import test from 'node:test';
import assert from 'node:assert/strict';
import { EditorState, TextSelection } from 'prosemirror-state';
import { effacerParts } from '../src/greffons.ts';
import { history, undo } from 'prosemirror-history';
import { schema, section, texteDe, plat, type Bloc } from '../src/schema.ts';
import { decouper, nombre, type Piece } from '../src/decoupe.ts';
import * as D from '../src/editions.ts';
import * as V from '../src/etats.ts';
import { corriger, REGLES } from '../src/typo.ts';
import { compter } from '../src/compte.ts';
const p = (t: string, style = 'corps', marks?: object[]): Bloc => ({
  type: 'paragraphe',
  attrs: { style },
  ...(t ? { content: [{ type: 'text', ...(marks ? { marks } : {}), text: t }] } : {})
}),
  sep = { type: 'separateur' };
const src = (id: string, contenu: Bloc[], x: object = {}): D.Source => ({
  id,
  titre: '',
  synopsis: '',
  notes: [],
  contenu,
  ...x
});
test('découpage : titres, séparateurs, texte avant le premier titre', () => {
  const b = [
    p('avant'),
    p('Un', 'titre'),
    p('a'),
    p('Un.un', 'titre'),
    p('b'),
    sep,
    p('c'),
    p('Deux', 'titre'),
    p('d')
  ],
    n = [0, 1, 0, 2, 0, 0, 0, 1, 0];
  const f = (l: Piece[]): unknown => l.map(x => [x.titre, x.contenu.length, f(x.enfants)]);
  assert.deepEqual(f(decouper(b, n, 1, false)), [['', 1, []], ['Un', 5, []], ['Deux', 1, []]]);
  assert.deepEqual(f(decouper(b, n, 2, false)), [['', 1, []], ['Un', 1, [['Un.un', 3, []]]], ['Deux', 1, []]]);
  assert.deepEqual(f(decouper(b, n, 2, true)), [
    ['', 1, []],
    ['Un', 1, [['Un.un', 0, [['', 1, []], ['', 1, []]]]]],
    ['Deux', 1, []]
  ]);
  assert.deepEqual(f(decouper(b, n, 0, false)), [['', 9, []]]);
  assert.equal(nombre(decouper(b, n, 2, true)), 6);
  assert.deepEqual(decouper([], [], 1, true), []);
});
test('remplacement : casse, mot, apostrophes, marques, notes, titres', () => {
  const s = src('a', [
    {
      type: 'paragraphe',
      attrs: { style: 'corps' },
      content: [
        { type: 'text', text: 'Jean et ' },
        { type: 'text', marks: [{ type: 'italique' }], text: 'jean' },
        { type: 'note', content: [{ type: 'text', text: 'Jean, encore' }] },
        { type: 'text', text: ', Jeanne' }
      ]
    }
  ], { titre: 'Jean', synopsis: 'l’ami de Jean' });
  const m = { cherche: 'jean', remplace: 'Paul', casse: false, mot: true, accents: true };
  const e = D.remplacements([s], m, D.CHAMPS, REGLES);
  assert.deepEqual(e.map(x => x.champ), ['titre', 'contenu', 'contenu', 'contenu', 'synopsis']);
  assert.deepEqual([e[1].avant, e[1].trouve, e[1].apres], ['', 'Jean', ' et jean, Jeanne']);
  const [r] = D.appliquer([s], e.filter((_, i) => i !== 1));
  assert.equal(r.champs.titre, 'Paul');
  assert.equal(r.champs.synopsis, 'l’ami de Paul');
  assert.deepEqual((r.champs.contenu as unknown as { content: unknown[] }[])[0].content, [
    { type: 'text', text: 'Jean et ' },
    { type: 'text', marks: [{ type: 'italique' }], text: 'Paul' },
    { type: 'note', content: [{ type: 'text', text: 'Paul, encore' }] },
    { type: 'text', text: ', Jeanne' }
  ]);
  assert.equal(D.remplacements([s], { ...m, casse: true }, ['contenu'], REGLES).length, 1);
  assert.equal(D.remplacements([s], { ...m, mot: false }, ['contenu'], REGLES).length, 4);
  assert.equal(D.remplacements([s], { ...m, cherche: "l'ami" }, D.CHAMPS, REGLES).length, 1);
  assert.equal(D.remplacements([s], { ...m, cherche: 'a.*' }, D.CHAMPS, REGLES).length, 0);
  assert.equal(D.remplacements([s], { ...m, cherche: '' }, D.CHAMPS, REGLES).length, 0);
});
test('nettoyage : chaque retouche séparée ; tout accepter égale le nettoyage', () => {
  const s = src('a', [
    p('- "Oui?" dit-il...'),
    p('x = "a"', 'code'),
    p('He said "no?"', 'corps', [{ type: 'langue', attrs: { code: 'en' } }]),
    p('Rien')
  ]);
  const e = D.nettoyages([s], REGLES);
  assert.deepEqual(e.map(x => [x.trouve, x.texte]), [
    ['- "', '—\u00a0«\u00a0'], ['?"', '\u202f?\u00a0»'], ['...', '…']
  ]);
  const txt = (r: D.Edition[]) => texteDe(section('a', D.appliquer([s], r)[0].champs.contenu!)).split('\n');
  assert.deepEqual(txt(e), ['—\u00a0«\u00a0Oui\u202f?\u00a0» dit-il…', 'x = "a"', 'He said "no?"', 'Rien']);
  assert.equal(txt(e.slice(2))[0], '- "Oui?" dit-il…');
  assert.deepEqual(D.nettoyages([src('a', D.appliquer([s], e)[0].champs.contenu!)], REGLES), []);
});
test('nettoyage : espaces en trop, sauf dans les vers et le code', () => {
  const f = (t: string, st = 'corps') => {
    const s = src('a', [p(t, st)]), e = D.nettoyages([s], REGLES);
    return e.length ? texteDe(section('a', D.appliquer([s], e)[0].champs.contenu!)) : t;
  };
  assert.equal(f('  Deux  espaces , et ( ici ) . Fin ...'), 'Deux espaces, et ( ici). Fin …');
  assert.equal(f('   en  retrait', 'vers'), '   en  retrait');
  assert.equal(f('a  = b', 'code'), 'a  = b');
  assert.equal(f('Le .5 et 3 .'), 'Le .5 et 3.');
  for (const t of ['  a  ,  b', 'x ( y ) .', '. . .']) assert.equal(f(f(t)), f(t));
});
test('différences : reconstruit toujours le second texte', () => {
  const al = 'ab «»"\u00a0\u202f?!'; let g = 7; const h = (n: number) => (g = (g * 48271) % 2147483647) % n;
  for (let i = 0; i < 4000; i++) {
    const a = Array.from({ length: h(40) }, () => al[h(al.length)]).join(''),
      b = [...a].flatMap(c => h(6) ? [c] : h(2) ? [] : [al[h(al.length)], c]).join('');
    let r = a;
    for (const [de, f, t] of D.differences(a, b).reverse()) r = r.slice(0, de) + t + r.slice(f);
    assert.equal(r, b);
  }
});
test('notes : hors du compte, à leur place dans la typographie', () => {
  const n = schema.nodeFromJSON({
    type: 'paragraphe',
    content: [{ type: 'text', text: 'mot' }, { type: 'note', content: [{ type: 'text', text: 'deux mots' }] }]
  });
  assert.equal(compter(texteDe(n)).mots, 1);
  assert.equal(plat(n).length, n.content.size);
  assert.deepEqual(corriger(plat(n) + '!'), { efface: 1, insere: '\u202f!' });
});
const etat = (ids: string[]) => EditorState.create({
  doc: schema.node('doc', null, ids.map(i => section(i, [p('texte ' + i), p('suite')]))),
  plugins: [history()]
});
const viv = (cle: string, ids: string[]): V.Vivant => {
  const v = { cle, etat: etat(ids), vue: null, defile: 0, usage: 0 };
  V.toucher(v);
  return v;
};
const json = (v: V.Vivant, id: string) => JSON.stringify(V.placeDe(v.etat.doc, id)!.node.toJSON());
const jouer = (v: V.Vivant, f: (t: EditorState['tr']) => void) => {
  const t = v.etat.tr;
  f(t);
  v.etat = v.etat.apply(t);
  V.propager(v, t);
};
test('volets : même document identique partout, historiques séparés', () => {
  V.vivants.clear();
  const s = viv('s', ['a', 'b', 'c']), b = viv('b', ['b']), g = viv('g', ['c', 'b']);
  const d = V.placeDe(s.etat.doc, 'b')!.pos;
  jouer(b, t => t.insertText('XY', 2));
  jouer(s, t => { t.insertText('Z', d + 4).split(d + 5); t.insertText('Q', 2); });
  jouer(g, t => t.addMark(2, t.doc.content.size - 2, schema.marks.gras.create()));
  for (const i of ['b', 'c']) assert.equal(json(s, i), json(g, i));
  assert.equal(json(s, 'b'), json(b, 'b'));
  assert.match(json(b, 'b'), /XY|Z/);
  // Annuler dans un volet ne retire que ce qui y a été tapé.
  const avant = b.etat;
  undo(b.etat, t => { b.etat = avant.apply(t); V.propager(b, t); });
  assert.doesNotMatch(texteDe(b.etat.doc), /X|Y/);
  assert.match(texteDe(b.etat.doc), /Z/);
  assert.equal(json(s, 'b'), json(b, 'b'));
});
test('volets : synchronisation sous modifications aléatoires', () => {
  V.vivants.clear();
  const l = [viv('s', ['a', 'b', 'c']), viv('t', ['c', 'a']), viv('b', ['b']), viv('c', ['c'])];
  let g = 11;
  const h = (n: number) => (g = (g * 48271) % 2147483647) % n;
  for (let i = 0; i < 3000; i++) {
    const v = l[h(4)];
    jouer(v, t => {
      const s = t.doc.child(h(t.doc.childCount)),
        o = V.placeDe(t.doc, s.attrs.id)!.pos,
        x = o + 2 + h(s.nodeSize - 3), y = Math.min(x + h(12), o + s.nodeSize - 2);
      try {
        const k = h(5);
        if (k === 0) t.delete(
          x,
          y
        ); else if (k === 1) t.split(x); else if (k === 2) t.addMark(
          x,
          y,
          schema.marks.italique.create()
        ); else if (k === 3) t.setNodeMarkup(o + 1, null, {
          style: 'titre'
        }); else t.insertText('ab', x);
      } catch { /* position impossible */ }
    });
  }
  for (const i of ['a', 'b', 'c']) {
    const r = l.filter(v => V.placeDe(v.etat.doc, i)).map(v => json(v, i));
    assert.equal(new Set(r).size, 1, i);
  }
});
test('session : accorder ajoute, retire et ordonne sans toucher au reste', () => {
  V.vivants.clear();
  const v = viv('s', ['a', 'b', 'c']);
  jouer(v, t => t.insertText('neuf ', 2));
  const ids = () => { const l: string[] = []; v.etat.doc.forEach(s => void l.push(s.attrs.id)); return l.join(''); };
  for (const o of ['cab', 'c', 'dca', 'abcd', 'dcba']) {
    V.accorder(v, [...o], i => section(i, [p('texte ' + i)]));
    assert.equal(ids(), o);
    if (o.includes('a') && o !== 'abcd') continue;
  }
  const w = viv('w', ['a', 'b']);
  jouer(w, t => t.insertText('neuf ', 2));
  V.accorder(w, ['b', 'a'], i => section(i, []));
  assert.match(texteDe(w.etat.doc), /neuf/);
  V.imposer('a', [p('imposé')]);
  assert.match(texteDe(w.etat.doc), /imposé/);
});
test('imposer : la frappe faite ailleurs dans le document reste annulable', () => {
  const v = viv('i', ['i1']);
  jouer(v, t => t.insertText('ZZ', 2));
  const t0 = section('i1', placeJson(v)), blocs = t0.toJSON().content;
  for (const neuf of [
    blocs.slice(0, 1),
    blocs,
    [...blocs, p('ajout'), p('encore')],
    [blocs[0], p('tout autre'), p('x')]
  ]) {
    V.imposer('i1', neuf);
    assert.deepEqual(placeJson(v), section('i1', neuf).toJSON().content);
  }
  undo(v.etat, t => { v.etat = v.etat.apply(t); }); assert.doesNotMatch(texteDe(v.etat.doc), /ZZ/); V.oublier('i1');
});
test('effacer à cheval : chaque document perd sa part, aucun ne disparaît', () => {
  const d = schema.node('doc', null, ['a', 'b', 'c'].map(i => section(i, [p(`un ${i}`), p(`deux ${i}`)])));
  const s = EditorState.create({ doc: d }), pos = (i: string) => V.placeDe(d, i)!.pos;
  const f = s.apply(effacerParts(s.apply(s.tr.setSelection(TextSelection.create(d, pos('a') + 5, pos('c') + 5))))).doc;
  assert.equal(f.childCount, 3);
  assert.deepEqual([0, 1, 2].map(i => texteDe(f.child(i))), ['un ', '', 'c\ndeux c']);
});
const placeJson = (v: V.Vivant) => V.placeDe(v.etat.doc, 'i1')!.node.toJSON().content;
