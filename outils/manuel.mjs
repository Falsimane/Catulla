// Écrit docs/MANUEL.md, le manuel lisible hors de Catulla, d'après interface/manuel.fr.md. « --verifier » dit seulement s'il est à jour.
import fs from 'node:fs';
import path from 'node:path';
import { lireManuel } from '../interface/src/manuel.ts';
import { t } from '../interface/src/textes.ts';
import { commandes, touches } from './commandes.mjs';
const R = path.join(path.dirname(new URL(import.meta.url).pathname), '..'), sortie = path.join(R, 'docs/MANUEL.md');
const nom = c => t(c).replace('…', ''), touche = c => touches.has(c) ? ` (${touches.get(c)})` : '';
const bouts = l => l.map(b => ({
  texte: () => b.s,
  gras: () => `**${b.s}**`,
  italique: () => `*${b.s}*`,
  cmd: () => `**${nom(b.c)}**${touche(b.c)}`,
  lien: () => `[${b.s}](#${b.a})`
})[b.t]()).join('');
const pave = p => p.t === 'titre'
  ? `### ${bouts(p.l)}`
  : p.t === 'liste'
    ? p.l.map(x => `- ${bouts(x)}`).join('\n')
    : p.t === 'image' ? `![${p.s}](../interface/manuel/${p.nom}.png)` : bouts(p.l);
const l = lireManuel(fs.readFileSync(path.join(R, 'interface/manuel.fr.md'), 'utf8')), menus = new Map();
for (const [c, ou] of commandes) menus.set(ou, [...menus.get(ou) ?? [], c]);
const md = [
  `# ${t('manuel')}`,
  '<!-- Écrit par outils/manuel.mjs : corriger interface/manuel.fr.md, puis relancer. -->',
  [...l.map(c => `- [${c.titre}](#${c.id})`), `- [${t('ma_toutes')}](#commandes)`].join('\n'),
  ...l.flatMap(c => [`<a id="${c.id}"></a>\n\n## ${c.titre}`, ...c.paves.map(pave)]),
  `<a id="commandes"></a>\n\n## ${t('ma_toutes')}`,
  ...[...menus].map(([ou, x]) => `### ${ou}\n\n${x.map(c => `- ${nom(c)}${touche(c)}`).join('\n')}`)
].join('\n\n') + '\n';
if (!process.argv.includes('--verifier')) fs.writeFileSync(sortie, md);
else if (!fs.existsSync(sortie) || fs.readFileSync(sortie, 'utf8') !== md) {
  console.log('à ranger : docs/MANUEL.md, par outils/manuel.mjs');
  process.exit(1);
}
