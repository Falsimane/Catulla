// Les modules de l'interface se citent les uns les autres. Une valeur lue au chargement doit venir d'un module déjà évalué,
// sinon la fenêtre reste blanche. usage : node outils/ordre.mjs
import { createRequire } from 'node:module';
import path from 'node:path';
const R = path.dirname(path.dirname(new URL(import.meta.url).pathname)) + '/', ts = createRequire(R + 'package.json')('typescript');
const cfg = ts.parseJsonConfigFileContent(ts.readConfigFile(R + 'interface/tsconfig.json', ts.sys.readFile).config, ts.sys, R + 'interface');
const prog = ts.createProgram(cfg.fileNames, cfg.options), ck = prog.getTypeChecker(), l = prog.getSourceFiles().filter(f => f.fileName.includes('/interface/src/'));
const nom = f => path.basename(f.fileName, '.ts'), g = new Map();
for (const f of l) g.set(nom(f), f.statements.filter(s => ts.isImportDeclaration(s) && !s.importClause?.isTypeOnly && s.moduleSpecifier.text.startsWith('.')
  && (!s.importClause || s.importClause.name || !s.importClause.namedBindings?.elements || s.importClause.namedBindings.elements.some(e => !e.isTypeOnly))).map(s => path.basename(s.moduleSpecifier.text, '.ts')));
const ordre = [], vus = new Set(), va = n => { if (vus.has(n) || !g.has(n)) return; vus.add(n); g.get(n).forEach(va); ordre.push(n); }; va('principal');
const rang = new Map(ordre.map((n, i) => [n, i])); let k = 0;
for (const f of l) for (const s of f.statements) {
  if (ts.isImportDeclaration(s) || ts.isInterfaceDeclaration(s) || ts.isTypeAliasDeclaration(s)) continue;
  const voir = (n, dans) => {
    if (ts.isTypeNode(n)) return;
    const fn = ts.isFunctionLike(n);
    // Une fonction appelée aussitôt s'évalue aussitôt.
    const vite = fn && ts.isParenthesizedExpression(n.parent) && ts.isCallExpression(n.parent.parent);
    if (ts.isClassDeclaration(n) && n.heritageClauses) n.heritageClauses.forEach(h => voir(h, dans));
    if (ts.isIdentifier(n) && !dans) {
      let y = ck.getSymbolAtLocation(n); if (y && y.flags & ts.SymbolFlags.Alias) y = ck.getAliasedSymbol(y);
      const d = y?.valueDeclaration, q = d?.getSourceFile();
      if (q && q !== f && g.has(nom(q)) && !ts.isFunctionDeclaration(d) && !ts.isImportSpecifier(n.parent) && rang.get(nom(q)) > rang.get(nom(f)) ) { k++; console.log(`${nom(f)} lit ${n.text} de ${nom(q)}, évalué après (ligne ${f.getLineAndCharacterOfPosition(n.pos).line + 1})`); }
    }
    ts.forEachChild(n, c => voir(c, dans || fn && !vite || ts.isPropertyDeclaration(n) && !n.modifiers?.some(m => m.kind === ts.SyntaxKind.StaticKeyword)));
  };
  voir(s, false);
}
console.log(k ? `${k} lectures trop tôt` : 'ordre sûr');
process.exit(k ? 1 : 0);
