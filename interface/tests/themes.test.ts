import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THEMES } from '../src/dispositions.ts';
const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8'),
  lire = (entete: string) => {
    const i = css.indexOf(entete + ' {\n');
    assert.ok(i >= 0, entete);
    return new Map(
      [...css.slice(i, css.indexOf('\n}', i)).matchAll(/--([\w-]+):(#[0-9a-f]{3,6})\b/g)].map(m => [m[1]!, m[2]!])
    );
  }, clair = lire(':root'),
  palettes = new Map(THEMES.map(x => [x, x === 'clair' ? clair : lire(`:root[data-theme=${x}]`)]));
/** Luminance relative, puis contraste : les formules du WCAG. */
const lum = (c: string) => {
  const s = c.length === 4 ? [...c.slice(1)].map(x => x + x).join('') : c.slice(1),
    [r, v, b] = [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16) / 255).map(x =>
      x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4
    );
  return .2126 * r! + .7152 * v! + .0722 * b!;
}, contraste = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x! + .05) / (y! + .05);
};
test('PRF-03 chaque thème donne toutes ses couleurs', () => {
  for (const [nom, p] of palettes) assert.deepEqual([...p.keys()].sort(), [...clair.keys()].sort(), nom);
});
test('PRF-03 tout se lit, dans chaque thème', () => {
  const seuils: [string, string, number][] = [
    ['encre', 'feuille', 9], ['encre', 'table', 9], ['encre', 'flottant', 7], ['encre', 'choisi', 7],
    ['doux', 'feuille', 4.5], ['doux', 'table', 4.5], ['doux', 'creux', 4.5], ['doux', 'flottant', 4.5],
    ['accent', 'feuille', 4.5], ['accent', 'table', 4.5], ['accent', 'teinte', 4.5], ['accent', 'choisi', 4.5],
    ['sur', 'accent', 4.5], ['alerte', 'feuille', 4.5], ['alerte', 'flottant', 4.5], ['pale', 'feuille', 3.5],
    ...['r1', 'r2', 'r3', 'r4', 'r5'].map(x => [x, 'feuille', 4.5] as [string, string, number]),
    ...['jaune', 'vert', 'bleu', 'rose'].map(x => ['encre', x, 4.5] as [string, string, number])
  ], rates: string[] = [];
  for (const [nom, p] of palettes) {
    for (const [a, b, n] of seuils) {
      const c = contraste(p.get(a)!, p.get(b)!);
      if (c < n) rates.push(`${nom} : ${a} sur ${b}, ${c.toFixed(1)} au lieu de ${n}`);
    }
  }
  assert.deepEqual(rates, []);
});
