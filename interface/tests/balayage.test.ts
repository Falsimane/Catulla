import test from 'node:test';
import assert from 'node:assert/strict';
import { borner, vitesse } from '../src/balayage.ts';
const C = { gauche: 100, droite: 500, haut: 50, bas: 800 };
test('EDT-30 dans le texte, le pointeur est rendu tel quel', () => {
  assert.deepEqual(borner(300, 400, C), { x: 300, y: 400, ecart: 0 });
});
test('EDT-30 hors du texte, le point le plus proche, et de combien on dépasse', () => {
  assert.deepEqual(borner(20, 400, C), { x: 100, y: 400, ecart: 0 });
  assert.deepEqual(borner(900, 30, C), { x: 500, y: 50, ecart: -20 });
  assert.deepEqual(borner(300, 860, C), { x: 300, y: 800, ecart: 60 });
  // Une zone plus basse que ses marges ne rend pas un point à l'envers.
  assert.deepEqual(borner(0, 0, { gauche: 9, droite: 3, haut: 9, bas: 3 }), { x: 9, y: 9, ecart: -9 });
});
test('EDT-30 le défilement croît avec la distance, et s’arrête de croître', () => {
  assert.equal(vitesse(0), 0);
  let v = 0;
  for (let d = 1; d < 3000; d++) {
    const n = vitesse(d);
    assert.ok(n >= v && n <= 900);
    assert.equal(vitesse(-d), -n);
    v = n;
  }
  assert.ok(vitesse(1) < 90 && vitesse(3000) === 900);
});
