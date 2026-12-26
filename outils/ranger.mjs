// Met en page l'interface et ses essais : une instruction par ligne dès qu'une ligne dépasse LARGE.
// usage : node outils/ranger.mjs [--verifier] [fichiers…]   (sans fichier : tout le projet)
// Rien n'est écrit si le programme obtenu par esbuild change d'un seul octet.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { transformSync } from 'esbuild';

const LARGE = 120;
const RACINE = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const K = ts.SyntaxKind;

/** Indentation et espaces : le metteur en page de TypeScript, qui ne coupe jamais une ligne de lui-même. */
function indenter(nom, src) {
  const hote = {
    getScriptFileNames: () => [nom],
    getScriptVersion: () => '1',
    getScriptSnapshot: n => (n === nom ? ts.ScriptSnapshot.fromString(src) : undefined),
    getCurrentDirectory: () => RACINE,
    getCompilationSettings: () => ({ allowJs: true, noLib: true }),
    getDefaultLibFileName: () => 'lib.d.ts',
    fileExists: () => false,
    readFile: () => undefined,
  };
  const reglages = { ...ts.getDefaultFormatCodeSettings('\n'), indentSize: 2, tabSize: 2, convertTabsToSpaces: true };
  const l = ts.createLanguageService(hote, undefined, ts.LanguageServiceMode.Syntactic);
  return appliquer(src, l.getFormattingEditsForDocument(nom, reglages).map(e => [e.span.start, e.span.start + e.span.length, e.newText]));
}
function appliquer(src, edits) {
  let s = src;
  for (const [a, b, t] of [...edits].sort((x, y) => y[0] - x[0])) s = s.slice(0, a) + t + s.slice(b);
  return s;
}

/** Une passe : pour chaque ligne trop longue, coupe la construction la plus englobante qui s'y trouve. */
function couper(nom, src) {
  const sf = ts.createSourceFile(nom, src, ts.ScriptTarget.Latest, true);
  const debuts = sf.getLineStarts(), ligne = p => sf.getLineAndCharacterOfPosition(p).line;
  const finLigne = l => (l + 1 < debuts.length ? debuts[l + 1] - 1 : src.length);
  const trop = l => finLigne(l) - debuts[l] > LARGE;
  const choix = new Map();
  /** Place d'une coupure : la suite de blancs qui commence en `p` devient un retour à la ligne. */
  const coupe = p => { let q = p; while (src[q] === ' ' || src[q] === '\t') q++; return src[q] === '\n' ? null : [p, q, '\n']; };
  const proposer = (l, rang, cout, places) => {
    const e = places.map(coupe).filter(Boolean);
    if (!e.length) return;
    const v = choix.get(l), n = [cout, rang];
    if (!v || n[0] < v.n[0] || (n[0] === v.n[0] && n[1] < v.n[1])) choix.set(l, { n, e });
  };
  /** Les places entre les éléments d'une liste, virgule passée ; avec ses bords si `bords`. */
  const entre = (l, ouvre, ferme) => {
    const v = [];
    if (ouvre >= 0) v.push(ouvre);
    for (let i = 0; i + 1 < l.length; i++) {
      let p = l[i].end;
      while (/\s/.test(src[p])) p++;
      v.push(src[p] === ',' || src[p] === ';' ? p + 1 : l[i].end);
    }
    if (ferme >= 0) { let p = ferme; while (/[ \t]/.test(src[p - 1])) p--; v.push(p); }
    return v;
  };
  /** Remplit chaque ligne plutôt que d'en faire une par élément : listes de valeurs courtes. */
  const remplir = (l, ouvre, ferme) => {
    const places = entre(l, ouvre, ferme), v = [places[0]];
    let depuis = places[0];
    for (let i = 0; i + 1 < l.length; i++) if (l[i + 1].end - depuis > LARGE - 24) { v.push(places[i + 1]); depuis = places[i + 1]; }
    v.push(places.at(-1));
    return v;
  };
  const fonction = n => n && (ts.isArrowFunction(n) || ts.isFunctionExpression(n));
  const riche = n => n && ((fonction(n) && ts.isBlock(n.body)) || ts.isObjectLiteralExpression(n));
  const simple = n => ts.isLiteralExpression(n) || ts.isIdentifier(n) || ts.isPrefixUnaryExpression(n) || (ts.isArrayLiteralExpression(n) && n.end - n.pos < 40);
  const operateur = n => ts.isBinaryExpression(n) && [K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken, K.PlusToken, K.CommaToken].includes(n.operatorToken.kind);
  const voir = (n, rang) => {
    const a = n.getStart(sf), l = ligne(a), surLigne = p => ligne(p) === l;
    // Instructions côte à côte.
    const suite = ts.isSourceFile(n) || ts.isBlock(n) || ts.isModuleBlock(n) || ts.isCaseOrDefaultClause(n) ? n.statements : null;
    const freres = suite ?? (ts.isClassLike(n) || ts.isInterfaceDeclaration(n) || ts.isTypeLiteralNode(n) ? n.members : ts.isCaseBlock(n) ? n.clauses : ts.isObjectLiteralExpression(n) ? n.properties : null);
    // Un contenant déjà ouvert sur plusieurs lignes : ses éléments se séparent d'abord.
    if (freres && (suite || ligne(n.end) !== l)) {
      const places = new Map();
      for (let i = 0; i + 1 < freres.length; i++) {
        let p = freres[i].end;
        while (/\s/.test(src[p])) p++;
        p = src[p] === ',' || src[p] === ';' ? p + 1 : freres[i].end;
        const m = ligne(p);
        if (trop(m) && ligne(freres[i + 1].getStart(sf)) === m) places.set(m, [...(places.get(m) ?? []), p]);
      }
      for (const [m, v] of places) proposer(m, rang, 0, v);
    }
    const boite = (ouvre, elements, ferme, cout, mode = entre) => {
      const m = ligne(ouvre);
      if (elements.length && trop(m) && ligne(elements[0].getStart(sf)) === m) proposer(m, rang, cout, mode(elements, ouvre, ferme));
    };
    if ((ts.isBlock(n) || ts.isModuleBlock(n)) && n.statements.length) boite(a + 1, n.statements, n.end - 1, 1);
    else if (ts.isCaseBlock(n)) boite(a + 1, n.clauses, n.end - 1, 1);
    else if (ts.isClassLike(n) || ts.isInterfaceDeclaration(n)) boite(n.members.pos, n.members, n.end - 1, 1);
    else if (ts.isTypeLiteralNode(n)) boite(a + 1, n.members, n.end - 1, 3);
    else if (ts.isNamedImports(n) || ts.isNamedExports(n)) boite(a + 1, n.elements, n.end - 1, 1, remplir);
    else if (ts.isObjectLiteralExpression(n)) boite(a + 1, n.properties, n.end - 1, 2);
    else if (ts.isArrayLiteralExpression(n)) boite(a + 1, n.elements, n.end - 1, 2, n.elements.every(simple) ? remplir : entre);
    else if (ts.isVariableDeclarationList(n) && n.declarations.length > 1) {
      for (let i = 0; i + 1 < n.declarations.length; i++) {
        const p = n.declarations[i].end, m = ligne(p);
        if (trop(m) && ligne(n.declarations[i + 1].getStart(sf)) === m) proposer(m, rang, 1, [src.indexOf(',', p) + 1]);
      }
    } else if ((ts.isCallExpression(n) || ts.isNewExpression(n)) && n.arguments?.length) {
      const g = n.arguments, dernier = g.at(-1), avant = g.length > 1 ? g[g.length - 2].end - g[0].pos : 0;
      // Une fonction ou un objet en dernière place garde sa parenthèse : on coupe dedans.
      const colle = g.length === 1 || (riche(dernier) && avant < 60 && surLigne(g[0].pos));
      boite(g.pos, g, n.end - 1, colle ? 6 : 3);
    } else if (ts.isConditionalExpression(n)) {
      const m = ligne(n.condition.end);
      if (trop(m) && ligne(n.whenFalse.getStart(sf)) === m) proposer(m, rang, 3, [n.condition.end, n.whenTrue.end]);
    } else if (operateur(n) && !(operateur(n.parent) && n.parent.operatorToken.kind === n.operatorToken.kind)) {
      const op = n.operatorToken.kind, v = [];
      const plat = x => { if (ts.isBinaryExpression(x) && x.operatorToken.kind === op) { plat(x.left); v.push(op === K.CommaToken ? x.operatorToken.end : x.left.end); } };
      plat(n);
      const m = v.map(ligne).find(trop);
      if (m !== undefined) proposer(m, rang, 4, v.filter(p => ligne(p) === m));
    } else if (ts.isArrowFunction(n) && !ts.isBlock(n.body)) {
      const p = n.equalsGreaterThanToken.end, m = ligne(p);
      if (trop(m) && ligne(n.body.getStart(sf)) === m) proposer(m, rang, 5, [p]);
    } else if (ts.isIfStatement(n) || ts.isForOfStatement(n) || ts.isForStatement(n) || ts.isWhileStatement(n)) {
      const c = ts.isIfStatement(n) ? n.thenStatement : n.statement, p = c.pos, m = ligne(p);
      if (!ts.isBlock(c) && trop(m) && ligne(c.getStart(sf)) === m && !(ts.isIfStatement(n) && n.elseStatement)) proposer(m, rang, 2, [p]);
    } else if (ts.isPropertyAccessExpression(n) && ts.isCallExpression(n.expression) && ts.isPropertyAccessExpression(n.expression.expression)) {
      // Chaîne d'appels : une coupure avant chaque point.
      const p = n.expression.end, m = ligne(p);
      if (trop(m) && src[p] === '.' && ligne(n.name.end) === m) proposer(m, rang, 7, [p]);
    } else if ((ts.isFunctionLike(n)) && n.parameters.length > 1) boite(n.parameters.pos, n.parameters, src.indexOf(')', n.parameters.at(-1).end), 4);
    else if (ts.isUnionTypeNode(n) && trop(l)) {
      const v = n.types.slice(0, -1).map(x => x.end).filter(surLigne);
      if (v.length) { let p = v[0]; for (const q of v) if (q - debuts[l] < LARGE) p = q; proposer(l, rang, 9, [p]); }
    }
    ts.forEachChild(n, c => voir(c, rang + 1));
  };
  voir(sf, 0);
  const e = new Map();
  // Un commentaire de documentation en tête de ligne reste seul sur la sienne.
  for (const c of src.matchAll(/^[ \t]*\/\*\*(?:(?!\*\/)[^\n])*\*\/(?=[ \t]+\S)/gm)) {
    const p = c.index + c[0].length, n = ts.getTokenAtPosition?.(sf, p) ?? null;
    if (!n || !ts.isTemplateLiteral(n)) { const x = coupe(p); if (x) e.set(x[0], x); }
  }
  for (const { e: l } of choix.values()) for (const x of l) e.set(x[0], x);
  return e.size ? appliquer(src, [...e.values()]) : src;
}

function rangerTs(nom, src) {
  let s = src;
  for (let i = 0; i < 60; i++) { const n = indenter(nom, couper(nom, s)); if (n === s) break; s = n; }
  return s.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n');
}
/** Feuille de style : une règle par ligne ; une règle trop longue, une déclaration par ligne. */
function rangerCss(_, src) {
  const v = [];
  let prof = 0, d = 0;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i) + 1; if (prof === 0 && !src.slice(d, i + 1).replace(/\/\*[^]*?\*\//g, '').trim()) { v.push(src.slice(d, i + 1).trim()); d = i + 1; } continue; }
    if (c === '"' || c === "'") { i = src.indexOf(c, i + 1); continue; }
    if (c === '{') prof++;
    if (c === '}' && --prof === 0) { v.push(src.slice(d, i + 1).trim()); d = i + 1; }
  }
  if (src.slice(d).trim()) v.push(src.slice(d).trim());
  const regle = (r, marge = '') => {
    if (r.length + marge.length <= LARGE || r.startsWith('/*')) return marge + r;
    const o = r.indexOf('{'), tete = r.slice(0, o).trim(), corps = r.slice(o + 1, -1);
    if (tete.startsWith('@') && corps.includes('{')) return `${marge}${tete} {\n${rangerCss('', corps).trimEnd().split('\n').map(l => `${marge}  ${l}`).join('\n')}\n${marge}}`;
    const l = [];
    let p = 0, n = 0;
    for (let i = 0; i < corps.length; i++) { const c = corps[i]; if (c === '(') n++; else if (c === ')') n--; else if (c === ';' && !n) { l.push(corps.slice(p, i + 1).trim()); p = i + 1; } }
    // Le point-virgule final compte : sans lui, une propriété personnalisée garderait le blanc qui suit.
    if (corps.slice(p).trim()) l.push(`${corps.slice(p).trim()};`);
    const lignes = [];
    for (const x of l) { if (lignes.length && lignes.at(-1).length + x.length + 3 + marge.length <= LARGE) lignes[lignes.length - 1] += ` ${x}`; else lignes.push(x); }
    return `${marge}${tete} {\n${lignes.map(x => `${marge}  ${x}`).join('\n')}\n${marge}}`;
  };
  return `${v.map(r => regle(r)).join('\n')}\n`;
}

const verifier = process.argv.includes('--verifier'), donnes = process.argv.slice(2).filter(a => !a.startsWith('--'));
const dossier = (d, f) => fs.readdirSync(path.join(RACINE, d)).filter(n => f.test(n)).map(n => path.join(RACINE, d, n));
const liste = donnes.length ? donnes.map(f => path.resolve(f)) : [
  ...dossier('interface/src', /\.ts$/), ...dossier('interface/tests', /\.ts$/), ...dossier('essais', /\.js$/), path.join(RACINE, 'interface/style.css'),
];
let faits = 0, rates = 0;
for (const f of liste) {
  const src = fs.readFileSync(f, 'utf8'), css = f.endsWith('.css'), n = css ? rangerCss(f, src) : rangerTs(f, src);
  if (n === src) continue;
  if (verifier) { console.log('à ranger :', path.relative(RACINE, f)); rates++; continue; }
  const net = s => transformSync(s, { loader: css ? 'css' : f.endsWith('.ts') ? 'ts' : 'js', minify: true, target: 'esnext', legalComments: 'none' }).code;
  const notes = s => (s.match(/\/\/|\/\*/g) ?? []).length;
  if (net(src) !== net(n) || notes(src) !== notes(n)) {
    if (process.env.ECART) { const [a, b] = [net(src), net(n)]; let i = 0; while (a[i] === b[i] && i < a.length) i++; console.log(a.slice(i - 80, i + 80), '\n≠\n', b.slice(i - 80, i + 80), notes(src), notes(n)); }
    console.log('REFUSÉ, le programme changerait :', path.relative(RACINE, f)); rates++; continue; }
  fs.writeFileSync(f, n);
  faits++;
}
console.log(`${faits} fichiers rangés, ${rates} ${verifier ? 'à ranger' : 'refusés'}, sur ${liste.length}`);
process.exitCode = rates ? 1 : 0;
