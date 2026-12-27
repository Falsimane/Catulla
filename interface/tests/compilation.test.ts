import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  defaut, demande, LIVRE, miseEnPageDe, nomFichier, reprendre, SORTIES, typeResolu, type Format
} from '../src/compilation.ts';
import { CONTENUS, FORMES, MODELES, SIGNES } from '../src/ouvertures.ts';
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
  const lire = (f: string) => readFileSync(new URL(`../src/${f}.ts`, import.meta.url), 'utf8'), fr = lire('textes'),
    a = (k: string) => assert.ok(new RegExp(`[ {]'?${k}'?: '`).test(fr), k),
    tous = (p: string, l: readonly string[]) => {
      for (const x of l) a(p + x);
    };
  for (const o of SORTIES) { a('so_' + o); a(`so_${o}_aide`); a('sc_' + o); a('lancer_' + o); }
  // Le code de l'écran désigne ses pages, ses signes et ses modèles par un nom : chacun a le sien dans l'interface.
  const pages = /export type Nom = ([^;]+);/.exec(lire('presentation'))![1].match(/\w+/g)!;
  tous('pr_', pages.filter(x => !['tout', 'element'].includes(x)));
  tous('ou_', MODELES);
  tous('si_', SIGNES);
  tous('nb_', FORMES);
  tous('bd_', CONTENUS);
  tous('el_', ['ornement', 'filets', 'numero', 'titre', 'suite', 'debut', 'espaces', 'dessus', 'ligne', 'dessous']);
  tous('or_', ['haut', 'numero', 'titre']);
  tous('bp_', ['centre', 'dehors', 'dedans', 'gauche', 'droite']);
  tous('sa_', ['aucun', 'page', 'belle']);
  tous('ca_', ['normale', 'petitesCapitales', 'majuscules']);
  tous('fl_', ['sans', 'romain', 'suite']);
  tous('pt_', ['aucune', 'manuscrit', 'soumission', 'livre']);
  tous('nu_', ['chapitre', 'debut', 'couverture']);
  tous('no_', ['page', 'chapitre', 'fin']);
  tous('ba_', ['garder', 'supprimer', 'normal']);
  tous('ac_', ['ecrits', 'italique', 'souligne']);
  tous('ag_', ['gauche', 'centre', 'droite', 'justifie']);
  tous('mi_', ['1', '2', '3', '4', 'titre']);
  tous('ta_rangs_', ['1', '2', '3', '4']);
  tous('qu_', ['manuscrit', 'element', 'selection', 'collection']);
  for (const k of ['titre', 'numero', 'texte', 'synopsis', 'notes', 'metadonnees']) a(`fs_${k}_montrer`);
  tous('al_', [
    'type_sans_mise_en_page', 'variable_inconnue', 'titre_vide', 'medias_ignores', 'sans_auteur', 'livre_vide',
    'couverture_absente', 'remplacement_invalide', 'css_invalide', 'css_ecarte', 'police_dehors'
  ]);
  tous('li_', LIVRE);
});
test('SER-01 : un réglage de série abîmé retrouve sa valeur', () => {
  const la = () => true, livre = (v: object) => reprendre({ livre: v }, la).livre;
  assert.equal(livre({ serie: 'Les Gares', tome: 3 }).tome, 3);
  for (const tome of [-1, 0, 2.5, '4', null]) assert.equal(livre({ tome }).tome, 1);
  assert.equal(livre({ serieCachee: 'oui' }).serieCachee, false);
  // Un projet d'avant n'a rien de tout cela.
  assert.deepEqual([livre({}).serie, livre({}).tome, livre({}).serieCachee], ['', 1, false]);
});
