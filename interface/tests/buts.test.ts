import test from 'node:test';
import assert from 'node:assert/strict';
import { ajouterSession, feuillets, jourDe, joursRestants, minutes, quota, total } from '../src/buts.ts';
test('jour de travail : change à l’heure choisie, y compris en fin de mois et d’année', () => {
  assert.equal(jourDe(new Date(2026, 11, 24, 23, 59)), '2026-12-24');
  assert.equal(jourDe(new Date(2026, 11, 25, 0, 0)), '2026-12-25');
  assert.equal(jourDe(new Date(2026, 11, 25, 3, 59), 4), '2026-12-24');
  assert.equal(jourDe(new Date(2026, 11, 25, 4, 0), 4), '2026-12-25');
  assert.equal(jourDe(new Date(2027, 0, 1, 1), 4), '2026-12-31');
  assert.equal(jourDe(new Date(2028, 2, 1, 1), 4), '2028-02-29');
});
test('jours restants : les deux bornes comptent, le changement d’heure ne fausse rien', () => {
  assert.equal(joursRestants('2026-12-24', '2026-12-24'), 1);
  assert.equal(joursRestants('2026-12-24', '2026-12-31'), 8);
  assert.equal(joursRestants('2026-12-24', '2026-12-23'), 0);
  assert.equal(joursRestants('2027-03-27', '2027-03-29'), 3);
  assert.equal(joursRestants('2026-12-24'), null);
  assert.equal(joursRestants('2026-12-24', 'rien'), null);
});
test('quota : stable dans la journée, recalculé le lendemain', () => {
  const b = { mots: 1000, echeance: '2026-12-27' };
  assert.equal(quota(b, 400, 0, '2026-12-24'), 150);
  assert.equal(quota(b, 500, 100, '2026-12-24'), 150);
  assert.equal(quota(b, 500, 0, '2026-12-25'), 167);
  assert.equal(quota(b, 1200, 0, '2026-12-25'), 0);
  assert.equal(quota(b, 0, 0, '2026-12-28'), null);
  assert.equal(quota({ mots: 1000 }, 0, 0, '2026-12-24'), null);
});
test('séance, feuillets, lecture, total', () => {
  assert.equal(ajouterSession(10, 3, false), 13);
  assert.equal(ajouterSession(10, -3, false), 10);
  assert.equal(ajouterSession(10, -3, true), 7);
  assert.equal(feuillets(1500), 1);
  assert.equal(feuillets(1501), 1.1);
  assert.equal(feuillets(0), 0);
  assert.equal(minutes(251), 2);
  assert.deepEqual(total([{ mots: 1, signes: 5 }, { mots: 2, signes: 7 }]), { mots: 3, signes: 12 });
});
