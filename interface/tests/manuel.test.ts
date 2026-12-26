import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
// @ts-expect-error outil en JavaScript, sans types
import { commandes, touches } from '../../outils/commandes.mjs';
import { CHAPITRES, entree, ETAPES } from '../src/etapes.ts';
import { bouts, direPave, francais, lireManuel, type Bout } from '../src/manuel.ts';
import { t, type Cle } from '../src/textes.ts';
const lu = (f: string) => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const livre = lireManuel(lu('interface/manuel.fr.md')),
  connues = new Set<string>(commandes.map((x: string[]) => x[0])),
  textes = lu('interface/src/textes.ts'),
  dit = (c: string) => new RegExp(`^  ${c}:`, 'm').test(textes);
const tous: Bout[] = livre.flatMap(c => c.paves.flatMap(p => p.t === 'image'
  ? []
  : p.t === 'liste' ? p.l.flat() : p.l));
test('marques en ligne', () => {
  assert.deepEqual(bouts('a **b** *c* [[annuler]] [d](#e)'), [
    { t: 'texte', s: 'a ' },
    { t: 'gras', s: 'b' },
    { t: 'texte', s: ' ' },
    { t: 'italique', s: 'c' },
    { t: 'texte', s: ' ' },
    { t: 'cmd', c: 'annuler' },
    { t: 'texte', s: ' ' },
    { t: 'lien', s: 'd', a: 'e' }
  ]);
  assert.equal(francais("« l'eau » : quoi ?"), '«\u00a0l’eau\u00a0»\u00a0: quoi\u202f?');
});
test('raccourcis : la liste lue dans le code est complète', () => {
  const n = [...lu('interface/src/commandes.ts').matchAll(/\btouche: '/g)].length;
  assert.equal([...touches.values()].filter(k => !/^Ctrl\+Alt\+\d$/.test(k)).length, n);
});
test('manuel : commandes, chapitres et images cités existent', () => {
  const ids = new Set(livre.map(c => c.id));
  assert.equal(ids.size, livre.length);
  assert.deepEqual(tous.filter(b => b.t === 'cmd' && !connues.has(b.c)), []);
  assert.deepEqual(tous.filter(b => b.t === 'lien' && !ids.has(b.a)), []);
  for (const c of livre) for (const p of c.paves) if (p.t === 'image')
    assert.ok(fs.existsSync(new URL(`../manuel/${p.nom}.png`, import.meta.url)), p.nom);
  assert.ok(livre.every(c => c.paves.map(p => direPave(p, x => x)).join(' ').length > 200));
});
test('visite du projet d’exemple : ce qui est en gras porte son vrai nom', () => {
  const s = lu('coeur/src/exemple/livre.txt'), v = s.slice(s.indexOf('=== visite '), s.indexOf('=== trait ')),
    simple = (x: string) => francais(x).replace(/[…\u00a0\u202f]/g, '').toLowerCase(),
    noms = new Set<string>(commandes.flatMap(([c, ou]: string[]) => [t(c as Cle), ...ou.split(' › ')]).map(simple)),
    ecrits = simple(textes), cites = [...v.matchAll(/\*\*(.+?)\*\*/g)].map(m => simple(m[1]));
  assert.ok(cites.length > 15);
  // Un bouton ou un réglage n'est pas une commande : il doit au moins exister dans l'interface.
  assert.deepEqual(cites.filter(x => !noms.has(x) && !ecrits.includes(`: ’${x}`)), []);
});
test('didacticiel : chaque étape a ses trois textes, une commande et un document qui existent', () => {
  const x = lu('coeur/src/exemple/exercice.txt'), cles = new Set([...x.matchAll(/^=== (\w+) /gm)].map(m => m[1]));
  assert.equal(new Set(ETAPES.map(e => e.id)).size, ETAPES.length);
  for (const e of ETAPES) {
    for (const s of ['', '_t', '_b']) assert.ok(dit(`di_${e.id}${s}`), e.id + s);
    if (e.cmd) assert.ok(connues.has(e.cmd), e.cmd);
    if (e.doc) assert.ok(cles.has(e.doc), e.doc);
    if (e.sel && /^\w+$/.test(e.sel)) assert.ok(cles.has(e.sel), e.sel);
    assert.ok(e.doc || e.cmd || e.sel, e.id);
  }
  const ids = new Set(livre.map(c => c.id));
  for (const c of CHAPITRES) {
    assert.ok(dit('di_c_' + c.id), c.id);
    assert.ok(ids.has(c.manuel), c.manuel);
  }
});
test('didacticiel : un chapitre reprend à la première étape qui reste', () => {
  assert.equal(entree('haut', ['liege', 'plan']), 'synopsis');
  assert.equal(entree('chercher', ['palette', 'partout', 'remplacer']), 'palette');
});
