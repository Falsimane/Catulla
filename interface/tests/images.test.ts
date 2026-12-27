// Images dans le texte : ce que le schéma accepte, ce qu'un fichier porte en trop, et ce qui compte des positions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EditorState, NodeSelection, TextSelection } from 'prosemirror-state';
import { assainir, attributsImage, compteDe, schema, section, soignes, texteDe, type Bloc } from '../src/schema.ts';
import { aRecrire, tailleGardee } from '../src/photo.ts';
import { aCheval, effacerParts, frontiere } from '../src/greffons.ts';
import { denombrer, passages, passagesForme, restyler } from '../src/styles.ts';
import { lire } from '../src/comparaison.ts';

const SRC = '0f8fad5b-d9cb-469f-a165-70867728950e',
  p = (t = '', style = 'corps'): Bloc => ({
    type: 'paragraphe', attrs: { style }, ...(t ? { content: [{ type: 'text', text: t }] } : {})
  }),
  im = (t = '', a: object = {}): Bloc => ({
    type: 'image', attrs: { src: SRC, ext: 'png', taille: 'moyenne', desc: '', l: 400, h: 300, ...a },
    ...(t ? { content: [{ type: 'text', text: t }] } : {})
  }),
  net = (x: unknown) => JSON.parse(JSON.stringify(x)),
  etat = (l: Bloc[]) => EditorState.create({ doc: schema.node('doc', null, [section('a', l)]) }),
  dit = (s: EditorState) => s.doc.child(0).content.toJSON().map((b: Bloc) => b.type === 'image'
    ? `[${lire(b).slice(8)}]`
    : lire(b)),
  choisir = (s: EditorState, a: number, b = a) => s.apply(s.tr.setSelection(TextSelection.create(s.doc, a, b)));

test('une image est un bloc du texte, sa légende se compte', () => {
  const n = section('a', [p('Un deux.'), im('Le port'), p('Trois.')]);
  assert.equal(texteDe(n), 'Un deux.\nLe port\nTrois.');
  assert.equal(compteDe(n).mots, 5);
  assert.deepEqual(net(n.content.toJSON()[1]), im('Le port'));
  assert.ok(!soignes.has('a'));
});
test('un fichier retouché ne fait entrer ni chemin ni taille inconnue', () => {
  for (const a of [{ src: '../../x' }, { ext: 'svg' }, { src: undefined }]) {
    const { blocs, pertes } = assainir([im('Légende', a)]);
    assert.equal(pertes, 1);
    assert.deepEqual(blocs, [p('Légende')]);
  }
  section('b', [im('x', { ext: 'png/../y' })]);
  assert.ok(soignes.has('b'));
  assert.equal((section('c', [im('x', { taille: 'geante' })]).child(0).attrs).taille, 'moyenne');
  assert.deepEqual(attributsImage({ src: SRC, ext: 'jpg', l: '1e9', h: '-4', desc: 7 }), {
    src: SRC, ext: 'jpg', taille: 'moyenne', desc: '', l: 0, h: 0
  });
  // Une note dans une légende devient du texte en moins, jamais une image en moins.
  const { blocs } = assainir([{ ...im(), content: [{ type: 'text', text: 'A' }, { type: 'note', content: [] }] }]);
  assert.deepEqual(blocs, [im('A')]);
});
test('au bord d’une image, la première touche la choisit', () => {
  const s = etat([p('Un'), im('Port'), p(''), p('Deux')]), jouer = (s: EditorState, sens: -1 | 1) => {
    let r = s;
    const fait = frontiere(sens)(s, tr => { r = s.apply(tr); });
    return [fait, r] as const;
  };
  // Un : 1 à 5 ; image : 5 à 11 ; vide : 11 à 13 ; Deux : 13 à 19.
  let [fait, r] = jouer(choisir(s, 4), 1);
  assert.ok(fait && r.selection instanceof NodeSelection && r.selection.from === 5);
  [fait, r] = jouer(choisir(s, 6), -1);
  assert.ok(fait && r.selection instanceof NodeSelection);
  [fait, r] = jouer(choisir(s, 10), 1);
  assert.ok(fait && r.selection.empty && dit(r).join('|') === 'Un|[Port]||Deux');
  // Un paragraphe vide sous l'image s'en va, l'image reste.
  [fait, r] = jouer(choisir(s, 12), -1);
  assert.deepEqual(dit(r), ['Un', '[Port]', 'Deux']);
  assert.ok(r.selection instanceof NodeSelection);
  // Seule dans son document, l'image effacée laisse un paragraphe.
  const seule = etat([im('x')]), t = seule.tr.setSelection(NodeSelection.create(seule.doc, 1)).deleteSelection();
  assert.deepEqual(net(t.doc.child(0).content.toJSON()), [p()]);
});
test('une sélection à cheval sur une légende ne mêle pas le texte et l’image', () => {
  const s = etat([p('Avant'), im('Port'), p('Après')]), sans = (a: number, b: number) => {
    const x = choisir(s, a, b);
    assert.ok(aCheval(x));
    return dit(x.apply(effacerParts(x)));
  };
  // Avant : texte de 2 à 7 ; légende de 9 à 13 ; Après de 15 à 20.
  assert.deepEqual(sans(4, 11), ['Av', '[rt]', 'Après']);
  assert.deepEqual(sans(11, 17), ['Avant', '[Po]', 'rès']);
  assert.deepEqual(sans(9, 17), ['Avant', 'rès']);
  assert.deepEqual(sans(4, 13), ['Av', 'Après']);
  assert.ok(!aCheval(choisir(s, 4, 17)));
  assert.ok(!aCheval(choisir(s, 9, 13)));
  const deux = etat([im('Un'), p('Milieu'), im('Deux')]), x = choisir(deux, 3, 16);
  assert.deepEqual(dit(x.apply(effacerParts(x))), ['[U]', '[ux]']);
});
test('les positions des passages comptent la légende', () => {
  const mot = { type: 'text', text: 'saudade', marks: [{ type: 'caractere', attrs: { id: 's-m' } }] },
    l = [p('Un'), im('Port'), { type: 'separateur' }, { ...im(), content: [mot] }, p('Dit', 'citation')] as Bloc[],
    d = schema.node('doc', null, [section('a', l)]);
  assert.deepEqual(passages(l, 's-m').map(x => d.textBetween(x.pos, x.fin)), ['saudade']);
  assert.deepEqual(passages(l, 'citation').map(x => d.textBetween(x.pos, x.fin)), ['Dit']);
  assert.deepEqual(passages(l, 'corps').map(x => x.texte), ['Un'], 'une image n’est pas un paragraphe de corps');
  const gras = [im('Port'), { ...p(), content: [{ type: 'text', text: 'oui', marks: [{ type: 'gras' }] }] }] as Bloc[],
    g = schema.node('doc', null, [section('a', gras)]);
  assert.deepEqual(passagesForme(gras, 'gras').map(x => g.textBetween(x.pos, x.fin)), ['oui']);
  assert.deepEqual([...denombrer(l)], [['corps', 1], ['s-m', 1], ['citation', 1]]);
  assert.equal(JSON.stringify(restyler(l, 's-m', '')).includes('caractere'), false);
  assert.deepEqual(restyler([im('x'), p('y')], 'corps', 'centre'), [im('x'), p('y', 'centre')]);
});
test('une photo est récrite si elle porte autre chose que l’image', () => {
  const seg = (m: number, ...o: number[]) => [0xff, m, (o.length + 2) >> 8, (o.length + 2) & 255, ...o],
    l = (s: string) => [...s].map(c => c.charCodeAt(0)), jpeg = (...x: number[][]) => new Uint8Array([
      0xff, 0xd8, ...x.flat(), 0xff, 0xda, 0, 2
    ]), sof = (n: number) => seg(0xc0, 8, 0, 9, 0, 9, n, 1, 1, 1);
  assert.equal(aRecrire(jpeg(seg(0xe0, ...l('JFIF')), sof(3))), false);
  assert.equal(aRecrire(jpeg(seg(0xe1, ...l('Exif'), 0, 0), sof(3))), true);
  assert.equal(aRecrire(jpeg(sof(4))), true, 'couleurs d’imprimerie');
  assert.equal(aRecrire(jpeg(sof(1))), false);
  const png = (...n: string[]) => new Uint8Array([
    0x89, ...l('PNG'), 13, 10, 26, 10, ...n.flatMap(x => [0, 0, 0, 1, ...l(x), 7, 0, 0, 0, 0])
  ]);
  assert.equal(aRecrire(png('IHDR', 'IDAT')), false);
  assert.equal(aRecrire(png('IHDR', 'eXIf', 'IDAT')), true);
  assert.equal(aRecrire(new Uint8Array([1, 2, 3])), true);
  assert.deepEqual(tailleGardee(6000, 3000, 3000), [3000, 1500]);
  assert.deepEqual(tailleGardee(400, 300, 3000), [400, 300]);
  assert.deepEqual(tailleGardee(40, 20, 2000, true), [2000, 1000]);
});
