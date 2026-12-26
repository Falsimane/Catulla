// Commandes, telles que l'interface les range : nom, raccourci, menu. Lu par outils/manuel.mjs et par les essais, sans fenêtre.
import fs from 'node:fs';
import path from 'node:path';
import { DIRECTES, MENUS, rangees } from '../interface/src/menus.ts';
import { STYLES_PARA } from '../interface/src/schema.ts';
import { t } from '../interface/src/textes.ts';
const src = path.join(path.dirname(new URL(import.meta.url).pathname), '../interface/src/commandes.ts');
/** Raccourcis lus dans la liste des commandes. */
export const touches = new Map(
  [...fs.readFileSync(src, 'utf8').matchAll(/^ {2}(\w+): \{[^'}]{0,40}?touche: '([^']+)'/gm)].map(m => [m[1], m[2]])
);
STYLES_PARA.forEach((s, i) => touches.set(s, `Ctrl+Alt+${i}`));
/** [commande, chemin de menu], dans l'ordre des menus. */
export const commandes = [
  ...MENUS.flatMap(([m, l]) => rangees(l).map(([c, sous]) => [c, [m, ...sous].map(x => t(x)).join(' › ')])),
  ['espaces', t('m_affichage')], ...DIRECTES.map(c => [c, t('m_general')])
];
