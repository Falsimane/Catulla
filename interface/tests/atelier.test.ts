import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import {
  declarations, denombrer, depart, feuilleCss, lireStyles, ORIGINE, passages, reduire, restyler,
  reunir, type StyleProjet
} from '../src/styles.ts';
import {
  csv, cumuler, decaler, gain, graduer, parJours, parMois, remettre, resumer, reunirAttente,
  serie, type Attente, type Jours
} from '../src/suivi.ts';
import { deplacerParas, trierParas } from '../src/greffons.ts';
import { EditorState, TextSelection } from 'prosemirror-state';
import { baseDe, carPerso, schema, section, stylesPerso, STYLES_PARA, type Bloc } from '../src/schema.ts';
const x = (t: string, ...ids: string[]) => ({
  type: 'text',
  text: t,
  ...(ids.length ? {
    marks: ids.map(i => i === 'gras' ? { type: 'gras' } : { type: 'caractere', attrs: { id: i } })
  } : {})
}),
  p = (style: string, ...c: object[]): Bloc => ({
    type: 'paragraphe',
    attrs: { style },
    ...(c.length ? { content: c } : {})
  });
const contenu: Bloc[] = [
  p('corps', x('Il pensa : '), x('jamais ', 's-pensee'), x('plus', 'gras', 's-pensee'), x('.')),
  { type: 'separateur' },
  p('s-lettre', x('Chère Marthe,')),
  p('corps'),
  p('s-lettre', x('à '), { type: 'note', content: [x('n')] }, x('demain', 's-pensee'))
];
test('EDT-06 : passages d’un style, aux places de l’éditeur', () => {
  const d = section('a', contenu), lit = (a: number, b: number) => d.textBetween(a - 1, b - 1, '', '');
  const l = passages(contenu, 's-lettre');
  assert.deepEqual(l.map(q => [q.rang, q.texte]), [[2, 'Chère Marthe,'], [4, 'à demain']]);
  assert.equal(lit(l[0].pos, l[0].fin), 'Chère Marthe,');
  assert.equal(d.resolve(l[1].pos - 1).parentOffset, 0);
  const m = passages(contenu, 's-pensee');
  assert.deepEqual(m.map(q => [q.texte, q.avant, q.apres]), [
    ['jamais plus', 'Il pensa : ', '.'], ['demain', 'à ', '']
  ]);
  for (const q of m) assert.equal(lit(q.pos, q.fin), q.texte);
  assert.deepEqual([...denombrer(contenu)], [['corps', 2], ['s-pensee', 2], ['s-lettre', 2]]);
  assert.equal(passages(contenu, 'vers').length, 0);
});
test('EDT-06 : changer de style, partout ou à un endroit', () => {
  const avant = JSON.stringify(contenu),
    l = passages(contenu, 's-lettre'), a = restyler(contenu, 's-lettre', 'vers', q => q.pos === l[1].pos)!;
  assert.deepEqual(a.map(b => (b.attrs as { style?: string })?.style), [
    'corps', undefined, 's-lettre', 'corps', 'vers'
  ]);
  assert.equal(JSON.stringify(contenu), avant);
  const b = restyler(contenu, 's-pensee', '')!;
  assert.deepEqual((b[0].content as object[])[2], x('plus', 'gras'));
  assert.deepEqual((b[0].content as object[])[1], x('jamais '));
  assert.equal(passages(b, 's-pensee').length, 0);
  const c = restyler(contenu, 's-pensee', 's-cri', q => q.rang === 4)!;
  assert.deepEqual([passages(c, 's-pensee').length, passages(c, 's-cri').length], [1, 1]);
  assert.equal(restyler(contenu, 's-absent', 'vers'), null);
  assert.equal(restyler(contenu, 's-lettre', 's-lettre'), null);
  assert.doesNotThrow(() => section('a', b).check());
});
test('EDT-05 : feuille du projet', () => {
  const l: StyleProjet[] = [
    { id: 'citation', allure: { gauche: 4 } },
    { id: 's-lettre', nom: 'Lettre', base: 'citation', allure: { italique: true } },
    { id: 's-pensee', nom: 'Pensée', caractere: true, allure: { italique: true } }
  ],
    c = feuilleCss(l).split('\n');
  assert.equal(c[0], 'p[data-style="citation"]{margin-left:4em}', 'seul ce qui change est redit');
  assert.match(c[1], /^p\[data-style="s-lettre"\]\{.*font-style:italic.*margin-left:4em/);
  assert.equal(c[2], 'p[data-style="s-lettre"] em{font-style:normal}');
  assert.equal(c[3], 'span[data-car="s-pensee"]{font-style:italic}');
  assert.equal(depart(l[1], l).gauche, 4);
  assert.deepEqual(reduire({ gauche: 4, gras: false, italique: true }, depart(l[1], l)), { italique: true });
  assert.equal(declarations({ capitales: false, taille: 87.5 }), 'font-size:0.875em;font-variant:normal');
  assert.equal(feuilleCss([{ id: 's-a"]{}*', nom: 'x', allure: { gras: true } }]), '');
});
test('EDT-05 : les allures d’origine sont celles de la feuille de l’application', () => {
  const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8'),
    regle = (s: string) => new RegExp(`(?<![\\w ])p\\[data-style=${s}\\]\\{([^}]*)\\}`).exec(css)?.[1] ?? '';
  assert.match(css, /p\[data-style\]\{margin:0;text-indent:1\.6em\}/);
  for (const s of STYLES_PARA) {
    const r = regle(s), o = ORIGINE[s];
    assert.equal(Number(/font-size:([\d.]+)em/.exec(r)?.[1] ?? 1), o.taille / 100, s);
    assert.equal(/font-weight:600/.test(r), o.gras, s);
    assert.equal(/font-style:italic/.test(r), o.italique, s);
    assert.equal(/text-align:center/.test(r), o.aligne === 'centre', s);
    if (s !== 'corps') assert.match(r, /text-indent:0/);
  }
});
test('EDT-05 : réglages lus sans confiance', () => {
  assert.deepEqual(lireStyles(null), []);
  assert.deepEqual(lireStyles([
    { id: 'inconnu', allure: {} },
    { id: 's-a' },
    {
      id: 's-b',
      nom: ' Lettre ',
      base: 'rien',
      allure: { taille: 9999, gras: 'oui', police: 'Comic', gauche: NaN, italique: false }
    },
    { id: 's-b', nom: 'Double' },
    { id: 'vers', nom: 'ignoré', allure: { avant: 2 } },
    3
  ]), [
    { id: 's-b', nom: 'Lettre', base: 'corps', allure: { taille: 400, italique: false } },
    { id: 'vers', allure: { avant: 2 } }
  ]);
});
test('EDT-08 : styles repris, conflits résolus un à un', () => {
  const ici: StyleProjet[] = [
    { id: 's-1', nom: 'Lettre', base: 'corps', allure: {} },
    { id: 's-2', nom: 'Écran', base: 'code', allure: {} },
    { id: 'vers', allure: { avant: 1 } }
  ],
    venus: StyleProjet[] = [
      { id: 's-9', nom: 'lettre', base: 'citation', allure: { gras: true } },
      { id: 's-2', nom: 'Panneau', base: 'centre', allure: {} },
      { id: 'vers', allure: { avant: 3 } }
    ];
  let n = 0;
  const neuf = () => `s-neuf${++n}`;
  const a = reunir(ici, venus, () => 'garder', neuf);
  assert.deepEqual(a.map(s => [s.id, s.nom, s.base]), [
    ['s-1', 'Lettre', 'corps'], ['s-2', 'Écran', 'code'], ['vers', undefined, undefined],
    ['s-neuf1', 'Panneau', 'centre']
  ], 'un identifiant déjà pris change, le nom libre entre');
  assert.equal(a[2].allure.avant, 1);
  const b = reunir(ici, venus, () => 'remplacer', neuf);
  assert.deepEqual([
    b[0].id,
    b[0].base,
    b[2].allure.avant
  ], ['s-1', 'citation', 3], 'les passages d’ici suivent le style venu');
  const c = reunir(ici, venus, s => s.id === 'vers' ? 'garder' : 'deux', neuf);
  assert.deepEqual(c.map(s => s.nom), ['Lettre', 'Écran', undefined, 'lettre 2', 'Panneau']);
  assert.equal(ici.length, 3);
});
test('EDT-05 : le schéma accepte un style du projet, et l’oublie s’il est inconnu', () => {
  stylesPerso.set('s-code', 'code');
  carPerso.add('s-pensee');
  try {
    assert.equal(baseDe('s-code'), 'code');
    assert.equal(baseDe('s-parti'), 'corps');
    assert.equal(baseDe('vers'), 'vers');
    const m = schema.marks.caractere, a = m.create({ id: 's-pensee' }), b = m.create({ id: 's-cri' });
    assert.deepEqual(b.addToSet([a]).map(k => k.attrs.id), ['s-cri'], 'un seul style de mots à la fois');
  } finally { stylesPerso.clear(); carPerso.clear(); }
});
const journ = (l: [string, number, number, number?, number?][]): Jours =>
  Object.fromEntries(l.map(([j, e, r, ae = 0, ar = 0], i) => [
    j,
    { ecrits: e, retires: r, autresEcrits: ae, autresRetires: ar, total: 100 * (i + 1) }
  ]));
test('OBJ-05 : couper ici pour coller là ne fait rien gagner ; notes et manuscrit séparés', () => {
  const a: Attente = new Map();
  cumuler(a, '2027-01-01', 'un', 5);
  cumuler(a, '2027-01-01', 'un', -40);
  cumuler(a, '2027-01-01', 'deux', 40);
  cumuler(a, '2027-01-02', 'fiche', 7);
  const r = reunirAttente(a, d => d !== 'fiche', 900);
  assert.deepEqual(r, {
    '2027-01-01': { ecrits: 45, retires: 40, autresEcrits: 0, autresRetires: 0, total: 900 },
    '2027-01-02': { ecrits: 0, retires: 0, autresEcrits: 7, autresRetires: 0, total: 900 }
  });
  assert.equal(gain(r['2027-01-01'], 'manuscrit'), 5);
  assert.equal(gain(r['2027-01-02'], 'manuscrit'), 0);
  assert.equal(gain(r['2027-01-02'], 'tout'), 7);
  const b: Attente = new Map();
  cumuler(b, '2027-01-01', 'un', 2);
  remettre(b, a);
  assert.deepEqual(b.get('2027-01-01')!.get('un'), [7, 40], 'un envoi manqué rejoint ce qui s’est tapé depuis');
  assert.deepEqual(b.get('2027-01-02')!.get('fiche'), [7, 0]);
});
test('OBJ-05 : jours, mois, série, moyenne', () => {
  const h = journ([['2026-12-30', 300, 0], ['2026-12-31', 200, 250], ['2027-01-01', 120, 20, 10]]);
  assert.equal(decaler('2027-01-01', -1), '2026-12-31');
  assert.equal(decaler('2027-03-28', 1), '2027-03-29', 'changement d’heure');
  const l = parJours(h, '2027-01-02', 5, 'manuscrit');
  assert.deepEqual(l.map(x => [x.cle, x.gain, x.vide]), [
    ['2026-12-29', 0, true], ['2026-12-30', 300, false], ['2026-12-31', -50, false],
    ['2027-01-01', 100, false], ['2027-01-02', 0, true]
  ]);
  assert.deepEqual(parMois(h, '2027-01-31', 2, 'tout').map(x => [x.cle, x.gain, x.total]), [
    ['2026-12', 250, 200], ['2027-01', 110, 300]
  ]);
  assert.equal(serie(h, '2027-01-01', 'manuscrit'), 3);
  assert.equal(serie(h, '2027-01-02', 'manuscrit'), 3, 'la journée n’est pas finie');
  assert.equal(serie(h, '2027-01-03', 'manuscrit'), 0);
  assert.deepEqual([resumer(l).moyenne, resumer(l).mieux!.cle], [117, '2026-12-30']);
  assert.deepEqual(resumer([]), { moyenne: null, mieux: null });
});
test('OBJ-05 : graduations et export', () => {
  assert.deepEqual(graduer([0, 380, 1250]), [0, 500, 1000, 1500]);
  assert.deepEqual(graduer([-120, 300]), [-200, 0, 200, 400]);
  assert.deepEqual(graduer([]), [0, 1]);
  assert.deepEqual(graduer([0, 0]), [0, 1]);
  assert.deepEqual(graduer([3]), [0, 1, 2, 3]);
  for (const v of [[7, -3], [99999, 1], [-5000]]) {
    const g = graduer(v);
    assert.ok(g[0] <= Math.min(0, ...v) && g[g.length - 1] >= Math.max(0, ...v) && g.includes(0), String(g));
  }
  assert.equal(csv(journ([['2027-01-02', 5, 7, 1], ['2027-01-01', 10, 0]]), [
    'Date', 'Écrits; bruts'
  ]), '\ufeffDate;"Écrits; bruts"\r\n2027-01-01;10;0;10;0;0;0;200\r\n2027-01-02;5;7;-2;1;0;1;100\r\n');
});
test('EDT-15 : déplacer et trier des paragraphes, sans sortir du document', () => {
  const T = (t: string) => p('corps', x(t)),
    doc = schema.node('doc', null, [
      section('a', [T('Un'), T('Deux'), { type: 'separateur' }, T('Trois')]),
      section('b', [T('Quatre')])
    ]),
    lit = (s: EditorState) => {
      const l: string[] = [];
      s.doc.forEach(c => {
        const q: string[] = [];
        c.forEach(n => q.push(n.textContent || '*'));
        l.push(q.join(' '));
      });
      return l.join(' / ');
    };
  let s = EditorState.create({ doc, selection: TextSelection.create(doc, 3) });
  const va = (f: ReturnType<typeof deplacerParas>) => {
    f(s, tr => { s = s.apply(tr); });
    return lit(s);
  }, mot = () => s.selection.$from.parent.textContent;
  assert.equal(va(deplacerParas(-1)), 'Un Deux * Trois / Quatre', 'déjà en haut');
  assert.equal(va(deplacerParas(1)), 'Deux Un * Trois / Quatre');
  assert.equal(mot(), 'Un', 'le curseur suit');
  va(deplacerParas(1));
  assert.equal(va(deplacerParas(1)), 'Deux * Trois Un / Quatre');
  assert.equal(va(deplacerParas(1)), 'Deux * Trois Un / Quatre', 'jamais dans le document suivant');
  assert.equal(va(deplacerParas(-1)), 'Deux * Un Trois / Quatre');
  assert.equal(mot(), 'Un');
  s.doc.check();
  assert.equal(trierParas(s), false, 'un seul paragraphe');
  s = s.apply(s.tr.setSelection(TextSelection.create(s.doc, 3, s.doc.child(0).nodeSize - 2)));
  assert.equal(va(trierParas), '* Deux Trois Un / Quatre');
  s.doc.check();
});
