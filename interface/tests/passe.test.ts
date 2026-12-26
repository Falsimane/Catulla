import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EditorState, TextSelection } from 'prosemirror-state';
import { schema } from '../src/schema.ts';
import { neuves, teindre } from '../src/passe.ts';
const P = (...c: (string | [string, string])[]) => schema.nodes.paragraphe.create({
  style: 'corps'
}, c.map(x => typeof x === 'string' ? schema.text(x) : schema.text(x[0], [
  schema.marks.revision.create({ passe: x[1] })
])));
const etat = (...c: Parameters<typeof P>) => {
  const s = schema.nodes.section.create({ id: 'a' }, [P(...c)]);
  return EditorState.create({ doc: schema.topNodeType.create(null, [s]) });
};
const lu = (e: EditorState) => {
  const l: string[] = [];
  e.doc.descendants(n => {
    if (n.isText) {
      const m = n.marks.find(x => x.type.name === 'revision');
      l.push(m ? `[${n.text}:${m.attrs.passe}]` : n.text!);
    }
  });
  return l.join('');
};
const jouer = (e: EditorState, passe: string | null, f: (tr: EditorState['tr']) => EditorState['tr']) => {
  const tr = f(e.tr);
  teindre(tr, passe);
  return e.apply(tr);
};
test('NOT-08 : ce qui se tape prend la couleur de la passe', () => {
  assert.equal(lu(jouer(etat('Il pleut.'), 'p1', tr => tr.insertText('!', 4))), 'Il[!:p1] pleut.');
});
test('NOT-08 : remplacer un mot ne colore que le nouveau', () => {
  assert.equal(lu(jouer(etat('Il pleut.'), 'p1', tr => tr.insertText('neige', 5, 10))), 'Il [neige:p1].');
});
test('NOT-08 : hors d’une passe, un ajout dans un passage coloré reste à l’encre', () => {
  assert.equal(lu(jouer(etat(['Il pleut.', 'p1']), null, tr => tr.insertText(' oui', 4))), '[Il:p1] oui[ pleut.:p1]');
});
test('NOT-08 : une seconde passe reprend sa propre couleur', () => {
  assert.equal(lu(jouer(etat(['Il pleut.', 'p1']), 'p2', tr => tr.insertText('X', 4))), '[Il:p1][X:p2][ pleut.:p1]');
});
test('NOT-08 : annuler, déplacer, restaurer et reprendre un fichier ne colorent rien', () => {
  for (const m of ['distant', 'history$', 'entier', 'deplace', 'structure'])
    assert.equal(lu(jouer(etat('Il pleut.'), 'p1', tr => tr.insertText('!', 4).setMeta(m, true))), 'Il! pleut.', m);
  assert.equal(
    lu(jouer(etat('Il pleut.'), 'p1', tr => tr.insertText('!', 4).setMeta('uiEvent', 'drop'))),
    'Il! pleut.'
  );
});
test('NOT-08 : deux ajouts d’une même transaction, et un effacement', () => {
  const e = etat('Il pleut.'), tr = e.tr.insertText('A', 3).insertText('B', 9);
  assert.equal(neuves(tr).length, 2);
  assert.equal(neuves(e.tr.delete(3, 6)).length, 0);
  assert.equal(lu(jouer(e, 'p1', t => t.insertText('A', 3).insertText('B', 9))), 'I[A:p1]l ple[B:p1]ut.');
  void TextSelection;
});
