// Met en page le Rust du projet, faute de rustfmt : coupe les lignes trop longues et refait les retraits.
// usage : node outils/ranger-rust.mjs [--verifier] [fichiers…]
// Seuls des blancs situés hors des chaînes et des commentaires changent ; sinon le fichier est refusé.
import fs from 'node:fs';
import path from 'node:path';

const LARGE = 120, PAS = 4;
const RACINE = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const OUVRE = '({[', FERME = ')}]';

/** Lexèmes : { t: genre, a, b }, genre parmi blanc, note, chaine, mot, signe. */
function lire(s) {
  const v = [];
  let i = 0;
  const pousser = (t, b) => { v.push({ t, a: i, b, s: s.slice(i, b) }); i = b; };
  while (i < s.length) {
    const c = s[i], r = s.slice(i, i + 400);
    let m;
    if (/\s/.test(c)) { let j = i; while (j < s.length && /\s/.test(s[j])) j++; pousser('blanc', j); }
    else if (s.startsWith('//', i)) { const j = s.indexOf('\n', i); pousser('note', j < 0 ? s.length : j); }
    else if (s.startsWith('/*', i)) pousser('note', s.indexOf('*/', i) + 2);
    else if ((m = /^(?:b|c)?r(#*)"/.exec(r))) pousser('chaine', s.indexOf(`"${m[1]}`, i + m[0].length) + 1 + m[1].length);
    else if ((m = /^(?:b|c)?"/.exec(r))) { let j = i + m[0].length; while (s[j] !== '"') j += s[j] === '\\' ? 2 : 1; pousser('chaine', j + 1); }
    else if ((m = /^b?'(?:\\(?:u\{[0-9a-fA-F_]+\}|x[0-9a-fA-F]{2}|.)|[^\\'])'/u.exec(r))) pousser('chaine', i + m[0].length);
    else if ((m = /^'[A-Za-z_]\w*/.exec(r))) pousser('mot', i + m[0].length);
    else if ((m = /^[\p{L}\p{N}_]+/u.exec(r))) pousser('mot', i + m[0].length);
    else if ((m = /^(?:=>|->|&&|\|\||::|\.\.=?|[-+*/%^!<>=&|]=)/.exec(r))) pousser('signe', i + m[0].length);
    else pousser('signe', i + 1);
  }
  return v;
}
const nu = s => lire(s).filter(x => x.t !== 'blanc').map(x => x.s).join('\u0000');

/** Groupes entre parenthèses, crochets et accolades, avec leur contenu direct. */
function apparier(l) {
  const pile = [], paire = new Map();
  l.forEach((x, i) => {
    if (x.t !== 'signe') return;
    if (OUVRE.includes(x.s)) pile.push(i);
    else if (FERME.includes(x.s)) { const o = pile.pop(); paire.set(o, i); paire.set(i, o); }
  });
  return paire;
}
/** Retraits : un pas par ligne qui ouvre un groupe encore ouvert ; un de plus pour une suite. */
function retraits(s) {
  const l = lire(s), dedans = new Set();
  let n = 0;
  for (const x of l) { const k = (x.s.match(/\n/g) ?? []).length; if (x.t !== 'blanc') for (let i = 1; i <= k; i++) dedans.add(n + i); n += k; }
  const lignes = s.split('\n'), sortie = [];
  const parLigne = lignes.map(() => []);
  n = 0;
  for (const x of l) { if (x.t !== 'blanc') parLigne[n].push(x); n += (x.s.match(/\n/g) ?? []).length; }
  const pile = [];
  let fini = true;
  lignes.forEach((ligne, i) => {
    const p = parLigne[i], net = dedans.has(i) ? ligne : ligne.trim(), premier = p[0];
    let ferme = 0;
    for (const x of p) { if (x.t === 'signe' && FERME.includes(x.s)) ferme++; else break; }
    const ouverts = pile.slice(0, pile.length - ferme), base = ouverts.length ? ouverts.at(-1).apres : 0;
    const suite = !ferme && !fini && premier && premier.t !== 'note' && !(premier.t === 'signe' && FERME.includes(premier.s));
    const retrait = ferme && pile.length ? pile[pile.length - ferme].avant : base + (suite ? PAS : 0);
    sortie.push(dedans.has(i) ? ligne : net ? ' '.repeat(retrait) + net : '');
    // Plusieurs groupes ouverts sur une même ligne ne comptent que pour un pas.
    for (const x of p) {
      if (x.t !== 'signe') continue;
      if (OUVRE.includes(x.s)) pile.push({ avant: retrait, apres: retrait + PAS });
      else if (FERME.includes(x.s)) pile.pop();
    }
    const signes = p.filter(x => x.t !== 'note'), d = signes.at(-1);
    if (d) fini = (d.t === 'signe' && [';', ',', '{', '}', '(', '['].includes(d.s)) || (premier.s === '#' && d.s === ']') || (d.s === ']' && signes[0].s === '#');
  });
  return sortie.join('\n');
}
const SUITE = new Set(['else', '.', '?', ')', ']', '}', ',', ';', '=>', '&&', '||', '+', '-', '*', '/', '==', '!=', '<', '>', '<=', '>=', 'as', '{', '|', '..', '=', '&', '%']);

function couper(s) {
  const l = lire(s), paire = apparier(l), coupes = new Set(), suivant = i => { let j = i + 1; while (l[j]?.t === 'blanc') j++; return l[j] ? j : -1; };
  const saut = i => l[i + 1]?.t === 'blanc' && l[i + 1].s.includes('\n');
  /** Coupe après le lexème `i`, sauf s'il finit déjà la ligne ou si une note de fin de ligne le suit. */
  const apres = (i, v) => { if (i < 0 || saut(i)) return; const j = suivant(i); if (j < 0 || (l[j].t === 'note' && l[j].s.startsWith('//') && !l[j].s.startsWith('///'))) return; v.push(i); };
  const avant = (i, v) => { let j = i - 1; if (l[j]?.t === 'blanc') { if (l[j].s.includes('\n')) return; j--; } if (j >= 0) v.push(j); };
  /** Séparations directes entre `a` et `b`, hors des groupes : fin d'instruction, et virgule si `virgules`. */
  const separer = (a, b, virgules, v) => {
    let angle = 0;
    for (let i = a; i < b; i++) {
      const x = l[i];
      if (x.t !== 'signe') continue;
      if (x.s === '<' && l[i - 1]?.t !== 'blanc') angle++;
      else if (x.s === '>' && angle) angle--;
      if (OUVRE.includes(x.s)) { const f = paire.get(i); if (f === undefined || f >= b) return; i = f; if (x.s === '{') { const j = suivant(i); if (j > 0 && j < b && !SUITE.has(l[j].s)) apres(i, v); } continue; }
      if (x.s === ';' && l[a - 1]?.s !== '[') apres(i, v);
      if (x.s === ',' && virgules && !angle) apres(i, v);
    }
  };
  // Lignes : intervalles de lexèmes.
  let d = 0;
  const lignes = [];
  l.forEach((x, i) => { if (x.t === 'blanc' && x.s.includes('\n')) { lignes.push([d, i]); d = i + 1; } });
  if (d < l.length) lignes.push([d, l.length]);
  for (const [a, b] of lignes) {
    if (a >= b) continue;
    const debut = s.lastIndexOf('\n', l[a].a) + 1, fin = l[b - 1].b;
    if (fin - debut <= LARGE) continue;
    const tete = l[a].t === 'note' ? a + 1 : a, v = [];
    if (tete >= b) continue;
    // Dans quel groupe est la ligne ? Une accolade ou une liste déjà ouverte se poursuit une valeur par ligne.
    let o = -1;
    for (let i = a - 1, n = 0; i >= 0; i--) { if (l[i].t !== 'signe') continue; if (FERME.includes(l[i].s)) n++; else if (OUVRE.includes(l[i].s)) { if (n) n--; else { o = i; break; } } }
    let f = a, sortie = b;
    for (let n = 0, i = a; i < b; i++) { if (l[i].t !== 'signe') continue; if (OUVRE.includes(l[i].s)) n++; else if (FERME.includes(l[i].s) && --n < 0) { sortie = i; break; } }
    separer(f, sortie, o >= 0, v);
    // Une virgule de `let a = 1, b` n'existe pas en Rust : dans un bloc d'instructions, seules les listes en ont.
    if (v.length) { v.forEach(i => coupes.add(i)); continue; }
    // Sinon, le groupe le plus englobant de la ligne : les accolades d'abord, toutes ensemble.
    const ouvrir = (de, vers) => {
      const g = [];
      for (let i = de; i < vers; i++) if (l[i].t === 'signe' && OUVRE.includes(l[i].s)) { const z = paire.get(i); if (z === undefined || z >= vers) { continue; } if (suivant(i) !== z) g.push([i, z]); i = z; }
      if (!g.length) return false;
      const taille = ([i, z]) => l[z].a - l[i].b, acc = g.filter(([i]) => l[i].s === '{' && !vientDuse(i));
      const casser = ([i, z]) => { const w = []; apres(i, w); separer(i + 1, z, true, w); avant(z, w); w.forEach(x => coupes.add(x)); return w.length > 0; };
      if (acc.length && acc.some(x => taille(x) > 24)) return acc.map(casser).some(Boolean);
      // Une chaîne d'appels se coupe avant ses points.
      const points = [];
      for (let i = de; i < vers; i++) { if (l[i].t !== 'signe') continue; if (OUVRE.includes(l[i].s)) { const z = paire.get(i); if (z === undefined || z >= vers) break; i = z; continue; } if (l[i].s === '.' && l[i + 1]?.t === 'mot' && ['(', '::'].includes(l[i + 2]?.s) && i > de) points.push(i); }
      const grand = g.reduce((x, y) => (taille(y) > taille(x) ? y : x));
      if (points.length > 2 && taille(grand) < 90) { const w = []; points.slice(1).forEach(i => avant(i, w)); if (w.length) { w.forEach(x => coupes.add(x)); return true; } }
      const [i, z] = grand, w = [];
      separer(i + 1, z, true, w);
      // Un seul argument, ou une fonction en dernier : on coupe dedans plutôt qu'autour.
      const dernier = w.length ? w.at(-1) + 1 : i + 1, bref = l[dernier] ? l[dernier].a - l[i].b < 60 : true;
      if ((!w.length || bref) && ouvrir(dernier, z)) return true;
      if (l[z].a - l[i].b < 40) return false;
      return casser(grand);
    };
    const vientDuse = i => { let j = i - 1; while (l[j]?.t === 'blanc') j--; return l[j]?.s === '::'; };
    if (ouvrir(tete, sortie)) continue;
    const w = [];
    for (let i = tete + 1; i < sortie; i++) { if (l[i].t !== 'signe') continue; if (OUVRE.includes(l[i].s)) { const z = paire.get(i); if (z === undefined || z >= sortie) break; i = z; continue; } if ((l[i].s === '&&' || l[i].s === '||') && l[i - 1]?.t === 'blanc' && l[i + 1]?.t === 'blanc') avant(i, w); }
    w.forEach(x => coupes.add(x));
  }
  if (!coupes.size) return s;
  let r = '';
  for (let i = 0; i < l.length; i++) { if (l[i].t === 'blanc' && coupes.has(i - 1)) { r += '\n'; continue; } r += l[i].s; if (coupes.has(i) && l[i + 1]?.t !== 'blanc') r += '\n'; }
  return r;
}
function ranger(src) {
  let s = src;
  for (let i = 0; i < 40; i++) { const n = retraits(couper(s)); if (n === s) break; s = n; }
  return s.replace(/\n{3,}/g, '\n\n');
}

const verifier = process.argv.includes('--verifier'), donnes = process.argv.slice(2).filter(a => !a.startsWith('--'));
const tous = d => fs.readdirSync(path.join(RACINE, d), { recursive: true }).filter(n => n.endsWith('.rs')).map(n => path.join(RACINE, d, n));
const liste = donnes.length ? donnes.map(f => path.resolve(f)) : ['coeur/src', 'coeur/tests', 'coeur/examples', 'src-tauri/src'].flatMap(tous);
let faits = 0, rates = 0;
for (const f of liste) {
  const src = fs.readFileSync(f, 'utf8'), n = ranger(src);
  if (n === src) continue;
  if (verifier) { console.log('à ranger :', path.relative(RACINE, f)); rates++; continue; }
  if (nu(src) !== nu(n)) { console.log('REFUSÉ, le programme changerait :', path.relative(RACINE, f)); rates++; continue; }
  fs.writeFileSync(f, n);
  faits++;
}
console.log(`${faits} fichiers rangés, ${rates} ${verifier ? 'à ranger' : 'refusés'}, sur ${liste.length}`);
process.exitCode = rates ? 1 : 0;
