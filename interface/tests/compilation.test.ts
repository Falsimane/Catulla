import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  defaut, demande, miseEnPageDe, nomFichier, reprendre, SORTIES, typeResolu, type Format
} from '../src/compilation.ts';
import type { Fiche } from '../src/api.ts';
const types = ['partie', 'chapitre', 'chapitre-nu', 'scene', 'liminaire'].map(id => ({ id, nom: id }));
test('type de section : même règle que le noyau', () => {
  const g: Record<string, Partial<Fiche>> = {
    m: { genre: 'dossier' },
    p: { genre: 'dossier' },
    c: { genre: 'dossier' },
    d: { genre: 'dossier' },
    s: { genre: 'texte' },
    e: { genre: 'texte' },
    seul: { genre: 'dossier' },
    x: { genre: 'texte' },
    r: { genre: 'dossier' },
    lim: { genre: 'texte' }
  },
    a = [
      {
        id: 'm',
        enfants: [
          { id: 'p', enfants: [{ id: 'c', enfants: [{ id: 's' }, { id: 'd' }] }] },
          { id: 'seul', enfants: [{ id: 'x' }] },
          { id: 'e' }
        ]
      },
      { id: 'r', enfants: [{ id: 'lim' }] }
    ];
  const T = (id: string, s = {}) => typeResolu(a, 'm', id, i => g[i] as Fiche, types, s);
  assert.deepEqual(['p', 'c', 's', 'd', 'seul', 'x', 'e', 'lim'].map(i => T(i)), [
    'partie', 'chapitre', 'scene', 'scene', 'chapitre', 'scene', 'chapitre', 'liminaire'
  ]);
  g.e.typeSection = 'chapitre-nu';
  assert.equal(T('e'), 'chapitre-nu');
  g.e.typeSection = 'disparu';
  assert.equal(T('e'), 'chapitre');
  const s = { dossiers: ['chapitre', 'scene'], textes: ['', 'liminaire'] };
  assert.deepEqual(['p', 'c', 'd', 'e', 's'].map(i => T(i, s)), [
    'chapitre', 'scene', 'scene', 'chapitre', 'liminaire'
  ]);
});
test('réglages repris : abîmés, partiels, ou qui désignent un document disparu', () => {
  const la = (i: string) => i === 'la';
  for (const v of [null, 3, [], 'x']) assert.deepEqual(reprendre(v, la), defaut());
  const c = reprendre({
    sortie: 'mobi',
    formats: { epub: 'moi' },
    contenu: { quoi: 'element', ids: ['parti'] },
    annexes: { epub: { liminaires: 'la', finales: 'parti' } },
    couverture: 'parti',
    livre: { titre: 'T' },
    options: { sansNotes: true }
  }, la);
  assert.deepEqual([
    c.sortie,
    c.formats.epub,
    c.formats.docx,
    c.contenu.quoi,
    c.annexes.epub,
    c.couverture,
    c.livre.titre,
    c.livre.langue,
    c.options.sansNotes,
    c.options.barre
  ], ['docx', 'moi', 'manuscrit-fr', 'manuscrit', { liminaires: 'la' }, null, 'T', 'fr', true, 'garder']);
  c.sortie = 'epub';
  c.associations.moi = { scene: 'x' };
  const d = demande(c);
  assert.deepEqual([d.liminaires, d.finales, d.associations], ['la', null, { scene: 'x' }]);
  c.sortie = 'pdf';
  assert.deepEqual([demande(c).liminaires, demande(c).associations], [null, {}]);
});
test('mise en page d’un type : projet, puis format, par nom au besoin', () => {
  const f = { misesEnPage: [{ id: 'a' }, { id: 'b' }], associations: { scene: 'a', lettre: 'b' } } as unknown as Format;
  assert.deepEqual([
    miseEnPageDe(f, 'scene', 'Scène')?.id,
    miseEnPageDe(f, 'scene', 'Scène', { scene: 'b' })?.id,
    miseEnPageDe(f, 't-9', 'Lettre')?.id,
    miseEnPageDe(f, 'x', 'x')
  ], ['a', 'b', 'b', undefined]);
});
test('nom de fichier proposé', () => {
  assert.equal(nomFichier('Aller/retour', 'docx'), 'Aller retour.docx');
  assert.equal(nomFichier('  ..', 'epub'), 'Livre.epub');
});
test('aucune chaîne manquante dans l’écran de compilation', () => {
  const s = readFileSync(new URL('../src/compiler.ts', import.meta.url), 'utf8'),
    fr = readFileSync(new URL('../src/textes.ts', import.meta.url), 'utf8'),
    a = (k: string) => assert.ok(new RegExp(`[ {]'?${k}'?: '`).test(fr), k);
  for (const m of s.matchAll(/un\('\w+', [\w.]+, '\w+', \[([^\]]*)\], '(\w+_)'/g))
    for (const v of m[1].matchAll(/'(\w+)'/g)) a(m[2] + v[1]);
  for (const v of ['gauche', 'centre', 'droite', 'justifie']) a('ag_' + v);
  for (const o of SORTIES) { a('so_' + o); a(`so_${o}_aide`); a('sc_' + o); a('lancer_' + o); }
  a('oc_contenu');
  for (const o of ['sections', 'livre', 'options', 'formats']) a('rp_' + o);
  for (const o of ['page', 'texte', 'sections', 'entetes', 'suite']) a('of_' + o);
  for (const f of ['manuscrit-fr', 'manuscrit-us', 'livre', 'numerique', 'synopsis']) a('fo_' + f);
  for (const k of ['titre', 'texte', 'synopsis', 'notes', 'metadonnees']) a('fs_' + k);
  for (const k of ['manuscrit', 'element', 'selection']) a('qu_' + k);
  for (const k of [
    'type_sans_mise_en_page', 'variable_inconnue', 'titre_vide', 'medias_ignores', 'sans_auteur',
    'livre_vide', 'couverture_absente', 'remplacement_invalide'
  ])
    a('al_' + k);
  for (const k of defaut().livre ? Object.keys(defaut().livre) : []) a('li_' + k);
});
