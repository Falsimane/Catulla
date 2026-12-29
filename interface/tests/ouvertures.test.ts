import test from 'node:test';
import assert from 'node:assert/strict';
import { defaut, reprendre, type Format, type MiseEnPage } from '../src/compilation.ts';
import * as O from '../src/ouvertures.ts';

const mep = (id: string, plus: Partial<MiseEnPage> = {}): MiseEnPage => ({
  id, nom: id, titre: true, metadonnees: false, synopsis: false, notes: false, texte: true, prefixe: '', suffixe: '',
  casse: 'normale', niveau: 2,
  aspect: { taille: 18, gras: true, italique: false, aligne: 'centre', avant: 0, apres: 28 },
  corps: { taille: 0, italique: false, aligne: null }, saut: 'page', blancs: 3, premiersMots: 0, alineaPremier: true,
  reprise: false, entre: 'blanc', separateur: '* * *', ...plus
});
const format = (): Format => ({
  version: 1, id: 'x', nom: 'X', integre: true,
  page: { largeur: 140, hauteur: 205, haut: 20, bas: 22, interieur: 20, exterieur: 16, visAVis: true },
  texte: { police: 'EB Garamond', corps: 11, interligne: 1.2, alinea: 5, apres: 0, justifie: true, cesure: true },
  policeTitres: '',
  misesEnPage: [
    mep('partie', { niveau: 1, prefixe: '{n:Ordinale} partie\n', casse: 'majuscules' }),
    mep('chapitre', { prefixe: 'Chapitre {n}\n' }), mep('chapitre-nu'),
    mep('scene', { titre: false, niveau: 0, saut: 'aucun' }), mep('liminaire', { titre: false, niveau: 0 })
  ],
  associations: { partie: 'partie', chapitre: 'chapitre', 'chapitre-nu': 'chapitre-nu', scene: 'scene' },
  pageDeTitre: 'livre',
  entetes: {
    tete: ['', '{chapitre}', ''],
    tetePaire: ['', '{titre}', ''],
    pied: ['', '{page}', ''],
    piedPaire: ['', '{page}', ''],
    debutSansTete: true, liminaires: 'sans', taille: 9
  },
  notes: 'page',
  table: { active: true, titre: 'Table', niveaux: 3, fin: true },
  remplacements: [],
  separateur: '⁂',
  fin: ''
});

test('le numéro se lit et se récrit à l’identique, ou reste composé à la main', () => {
  const lu = (prefixe: string, suffixe = '', titre = true) => O.lireNumero(mep('x', { prefixe, suffixe, titre }));
  const c = (place: O.Place, devant: string, forme: string, derriere = '') => ({ place, devant, forme, derriere });
  for (const [p, s, titre, x] of [
    ['', '', true, c('rien', '', '')],
    ['{n}\n', '', true, c('dessus', '', '')],
    ['Chapitre {n}\n', '', true, c('dessus', 'Chapitre', '')],
    ['{n:Ordinale} partie\n', '', true, c('dessus', '', 'Ordinale', 'partie')],
    ['{n:ROMAIN}. ', '', true, c('ligne', '', 'ROMAIN', '.')],
    ['Chapitre {n} – ', '', true, c('ligne', 'Chapitre', '', '–')],
    ['', '\nChapitre {n:mot}', true, c('dessous', 'Chapitre', 'mot')],
    ['{n}', '', false, c('dessus', '', '')],
    ['Chapter {n:Mot-en}\n', '', true, c('dessus', 'Chapter', 'Mot-en')]
  ] as const) {
    const m = mep('x', { prefixe: p, suffixe: s, titre });
    assert.deepEqual(O.lireNumero(m), x, p + s);
    O.ecrireNumero(m, x);
    assert.deepEqual([m.prefixe.trimEnd(), m.suffixe], [p.trimEnd(), s], 'aller-retour');
  }
  for (const [p, s] of [['LIVRE\n{n}\n', ''], ['Livre', ''], ['{partie}, {n}\n', ''], ['', '\n{n}\nrécit']])
    assert.equal(lu(p, s), null, p + s);
  assert.equal(lu('', '\nrécit')?.place, 'rien', 'un texte sous le titre n’est pas un numéro');
  const m = mep('x', { prefixe: '', suffixe: '\nChapitre {n}' });
  O.ecrireNumero(m, c('dessus', 'Chapitre', ''));
  assert.deepEqual([m.prefixe, m.suffixe], ['Chapitre {n}\n', '']);
  O.montrerTitre(m, false);
  assert.equal(m.prefixe, 'Chapitre {n}');
  O.montrerTitre(m, true);
  assert.equal(m.prefixe, 'Chapitre {n}\n');
  assert.deepEqual(O.FORMES.map(O.premier), [
    '1', 'I', 'i', 'Un', 'un', 'UN', 'Premier', 'premier', 'Première', 'première', 'a', 'A', 'One'
  ]);
  assert.equal(O.numeroEcrit(c('dessus', '', 'Ordinale', 'partie')), 'Première partie');
});
test('régler une ligne ne change pas les autres', () => {
  const m = mep('x', { prefixe: 'Chapitre {n}\n' });
  O.poserElement(m, 'titre', { taille: 24, italique: true });
  assert.deepEqual([m.aspect.taille, m.aspect.italique, m.intitule], [24, true, undefined]);
  assert.deepEqual([
    m.numero?.taille,
    m.numero?.italique,
    m.numero?.gras
  ], [18, false, true], 'le numéro garde son allure');
  O.poserElement(m, 'titre', { couleur: '#23404a' });
  assert.equal(m.intitule?.taille, 24);
  O.poserElement(m, 'titre', { taille: 20 });
  assert.deepEqual([m.intitule?.taille, m.aspect.taille], [20, 20], 'les deux restent d’accord');
  O.poserElement(m, 'titre', { couleur: '' });
  assert.equal(m.intitule, undefined);
  O.poserElement(m, 'numero', { ecart: 5 });
  assert.deepEqual([m.numero?.ecart, m.aspect.taille], [5, 20]);
  const seul = mep('y');
  O.poserElement(seul, 'titre', { taille: 30 });
  assert.equal(seul.numero, undefined, 'pas de numéro : rien à garder');
});
test('le chapitre et le prologue changent ensemble, pas la partie', () => {
  const f = format(), ids = (m: MiseEnPage) => O.groupe(f, m).map(x => x.id), ch = O.chapitreDe(f)!;
  assert.deepEqual([ch.id, ids(ch), ids(f.misesEnPage[0]), ids(f.misesEnPage[3])], [
    'chapitre', ['chapitre', 'chapitre-nu'], ['partie'], ['scene']
  ]);
  for (const n of O.MODELES) {
    for (const m of O.groupe(f, ch)) O.appliquer(m, n, 11, true);
    assert.equal(O.modeleDe(ch, 11), n);
    assert.deepEqual(ids(ch), ['chapitre', 'chapitre-nu'], n);
    assert.deepEqual([f.misesEnPage[2].prefixe, f.misesEnPage[2].titre], ['', true], 'sans numéro, il garde son titre');
  }
  O.appliquer(ch, 'ornement', 11, true);
  assert.deepEqual([ch.prefixe, ch.titre, ch.lettrine, ch.ornement?.dessin, ch.blancs], [
    'Chapitre {n:mot}\n', true, 3, 'fleuron', 4
  ]);
  ch.lettrine = 0;
  assert.equal(O.modeleDe(ch, 11), 'ornement', 'la première lettre se règle à part');
  O.poserElement(ch, 'numero', { taille: 30 });
  assert.equal(O.modeleDe(ch, 11), undefined);
  f.misesEnPage[1] = mep('chapitre', { aPart: true });
  assert.deepEqual(ids(f.misesEnPage[1]), ['chapitre']);
});
test('signes entre deux scènes', () => {
  const f = format(), s = f.misesEnPage[3];
  assert.deepEqual([O.signeEntre(f), O.signeMain(f)], ['blanc', 'asterisme']);
  O.poserSigne(f, 'fleuron');
  assert.deepEqual([s.entre, s.dessin, s.separateur, f.dessin, O.signeEntre(f), O.signeMain(f)], [
    'texte', 'fleuron', '* * *', 'fleuron', 'fleuron', 'fleuron'
  ]);
  O.poserSigne(f, 'image', 'image:a');
  assert.deepEqual([O.signeEntre(f), s.dessin], ['image', 'image:a']);
  O.poserSigne(f, 'asterisque');
  assert.deepEqual([s.separateur, s.dessin, f.separateur], ['*', undefined, '*']);
  O.poserSigne(f, 'autre', '', '~');
  assert.deepEqual([O.signeEntre(f), s.separateur], ['autre', '~']);
  O.poserSigne(f, 'blanc');
  assert.deepEqual([s.entre, f.separateur], ['blanc', '~'], 'un séparateur tapé dans le texte reste visible');
  assert.equal(f.misesEnPage[1].entre, 'blanc', 'un chapitre n’est pas une scène');
});
test('haut et bas des pages : simple, ou composé', () => {
  const { entetes: e } = format();
  assert.deepEqual(O.lireBande(e, true, true), { gauche: 'livre', droite: 'chapitre', place: 'centre' });
  for (const place of ['gauche', 'centre', 'droite', 'dehors', 'dedans'] as const)
    for (const [gauche, droite] of [['page', 'page'], ['livre', 'rien'], ['rien', 'auteur']] as const) {
      O.ecrireBande(e, false, true, { gauche, droite, place });
      assert.deepEqual(O.lireBande(e, false, true), { gauche, droite, place }, `${gauche} ${droite} ${place}`);
    }
  O.ecrireBande(e, false, true, { gauche: 'page', droite: 'page', place: 'dehors' });
  assert.deepEqual([e.pied, e.piedPaire], [['', '', '{page}'], ['{page}', '', '']]);
  O.ecrireBande(e, false, false, { gauche: 'page', droite: 'page', place: 'droite' });
  assert.deepEqual([e.pied, e.piedPaire], [['', '', '{page}'], ['', '', '']]);
  O.ecrireBande(e, false, true, { gauche: 'rien', droite: 'rien', place: 'centre' });
  assert.deepEqual(O.lireBande(e, false, true)?.droite, 'rien');
  e.tete = ['{auteur}', '', '{titre-court}'];
  assert.equal(O.lireBande(e, true, true), null);
  e.tete = ['', 'Essai', ''];
  assert.equal(O.lireBande(e, true, true), null);
  O.poserBande(e, true, { filet: true });
  assert.deepEqual([e.haut?.taille, e.haut?.filet, e.bas], [9, true, undefined]);
});
test('les anciens choix du projet entrent dans la présentation', () => {
  const c = reprendre({
    formats: { epub: 'x' },
    options: { table: false, notes: 'fin', sansPageDeTitre: true }
  }, () => true),
    f = format();
  c.associations.x = { scene: 'liminaire', perdu: 'chapitre' };
  O.verser(c, [f], [{ id: 'scene', nom: 'Scène' }]);
  assert.deepEqual([
    c.retouches.x.table.active,
    c.retouches.x.notes,
    c.retouches.x.pageDeTitre
  ], [false, 'fin', 'aucune']);
  assert.deepEqual([
    c.options.table,
    c.options.notes,
    c.options.sansPageDeTitre,
    f.table.active
  ], [null, null, false, true]);
  assert.deepEqual([c.retouches.x.associations.scene, c.associations], ['liminaire', {}]);
  // Une sorte ajoutée se retrouve aussi par son nom, dans un autre livre ; revenir au choix d'avant ne laisse pas de trace.
  const g = structuredClone(f), avant = structuredClone(f.associations);
  O.associer(g, { id: 'ts-1', nom: 'Lettre' }, 'scene');
  assert.deepEqual([g.associations['ts-1'], g.associations.lettre], ['scene', 'scene']);
  O.associer(g, { id: 'ts-1', nom: 'Lettre' }, '');
  if (avant.scene) {
    O.associer(g, { id: 'scene', nom: 'Scène' }, 'liminaire');
    O.associer(g, { id: 'scene', nom: 'Scène' }, avant.scene);
  }
  assert.deepEqual(g.associations, avant);
  const d = defaut();
  O.verser(d, [f], []);
  assert.deepEqual(d.retouches, {}, 'rien à verser, rien de changé');
});
test('une sorte de texte réglée seule reçoit sa mise en page', () => {
  const f = format(), types = [
    { id: 'chapitre', nom: 'Chapitre' }, { id: 't-1', nom: 'Prologue' }, { id: 'scene', nom: 'Scène' }
  ];
  O.associer(f, types[1], 'chapitre');
  assert.equal(O.propre(f, types[2], types, () => 'n0')?.id, 'scene', 'seule à s’en servir');
  const m = O.propre(f, types[1], types, () => 'n1')!;
  assert.deepEqual([m.id, m.nom, m.modele, f.associations['t-1'], f.associations.prologue], [
    'n1', 'Prologue', 'chapitre', 'n1', 'n1'
  ]);
  assert.equal(O.propre(f, types[1], types, () => 'n2')?.id, 'n1');
  assert.deepEqual(O.groupe(f, m).map(x => x.id), [
    'chapitre', 'n1', 'chapitre-nu'
  ], 'son ouverture suit encore le chapitre');
});
test('comparer deux réglages', () => {
  assert.ok(O.pareils({ a: 1, b: undefined, c: false }, { c: null, a: 1.0001 }));
  assert.ok(!O.pareils({ a: 1 }, { a: 2 }));
  assert.ok(O.pareils({ b: [1, { x: 2 }], a: 'y' }, { a: 'y', b: [1, { x: 2, z: '' }] }));
});

test('la page de « Sobre » remplace l’ancienne feuille A4, jamais un papier choisi', () => {
  const vieux = (plus = {}, texte = {}): Format => ({
    ...format(), id: 'numerique', nom: 'Livre numérique', separateur: '#',
    page: { largeur: 210, hauteur: 297, haut: 25, bas: 25, interieur: 25, exterieur: 25, visAVis: false, ...plus },
    texte: { ...format().texte, police: 'Liberation Serif', corps: 12, ...texte }
  }), neuf: Format = {
    ...format(), id: 'numerique', nom: 'Sobre',
    page: { largeur: 129, hauteur: 198, haut: 16, bas: 19, interieur: 15, exterieur: 15, visAVis: false },
    texte: { ...format().texte, police: 'Noto Serif', corps: 12 }
  }, passe = (f: Format) => {
    const c = defaut();
    c.retouches.numerique = structuredClone(f);
    O.verser(c, [neuf], []);
    return c.retouches.numerique;
  };
  const x = passe(vieux());
  assert.deepEqual([x.nom, x.page, x.texte.police, x.separateur], ['Sobre', neuf.page, 'Noto Serif', '#']);
  assert.deepEqual(passe(x), x, 'une seule fois');
  for (const f of [vieux({ haut: 30 }), vieux({ largeur: 148, hauteur: 210 }), vieux({}, { police: 'EB Garamond' })])
    assert.deepEqual(passe(f), f);
});
