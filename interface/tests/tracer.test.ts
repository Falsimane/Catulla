import test from 'node:test';
import assert from 'node:assert/strict';
import { LARGE, parRangee, type Point, TITRE, tracer, type Dessin } from '../src/tracer.ts';

let g = 11;
const hasard = (n: number) => (g = (g * 48271) % 2147483647) % n;
const livre = (cols: number[], personnes = 0) => {
  let k = 0;
  return cols.map(n => Array.from({
    length: n
  }, () => ({ id: `s${k++}`, h: TITRE + (personnes ? 18 + 20 * hasard(personnes) : 0) })));
};
const suite = (n: number) => Array.from({ length: n - 1 }, (_, k) => ({ de: `s${k}`, vers: `s${k + 1}` }));
type Morceau = { k: number; a: Point; b: Point };
const morceaux = (d: Dessin): Morceau[] => d.traits.flatMap((t, k) => t.points.slice(1).map((b, i) => ({
  k,
  a: t.points[i],
  b
})));
/** Ce qu'une flèche ne fait jamais, quels que soient les liens. */
function juste(d: Dessin, quoi: string) {
  const l = morceaux(d);
  for (const t of d.traits) {
    const a = d.poses.get(t.de)!, b = d.poses.get(t.vers)!, [p, q] = [t.points[0], t.points.at(-1)!];
    const bord = ([x, y]: Point, c: typeof a, jeu: number) => x >= c.x - jeu
      && x <= c.x + LARGE + jeu
      && y >= c.y - jeu
      && y <= c.y + c.h + jeu;
    assert.ok(bord(p, a, 0) && bord(q, b, 5), `${quoi} : ${t.de}→${t.vers} part d’un bloc et arrive à l’autre`);
    for (const [x, y] of t.points)
      assert.ok(x > 0 && y > 0 && x < d.l && y < d.h, `${quoi} : ${t.de}→${t.vers} dans la page`);
  }
  for (const { k, a, b } of l) {
    assert.ok(a[0] === b[0] || a[1] === b[1], `${quoi} : à angles droits`);
    const [x1, x2] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])],
      [y1, y2] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
    for (const [i, c] of d.poses) assert.ok(
      !(x2 > c.x + .5 && x1 < c.x + LARGE - .5 && y2 > c.y + .5 && y1 < c.y + c.h - .5),
      `${quoi} : ${d.traits[k].de}→${d.traits[k].vers} passe derrière ${i}`
    );
  }
  for (const u of l) for (const v of l) if (u.k < v.k) for (const i of [0, 1] as const) {
    const j = 1 - i;
    if (u.a[i] !== u.b[i] || v.a[i] !== v.b[i] || Math.abs(u.a[i] - v.a[i]) > 2) continue;
    const de = Math.max(Math.min(u.a[j], u.b[j]), Math.min(v.a[j], v.b[j])),
      a = Math.min(Math.max(u.a[j], u.b[j]), Math.max(v.a[j], v.b[j]));
    assert.ok(
      a - de < 1,
      `${quoi} : ${d.traits[u.k].de}→${d.traits[u.k].vers} et ${d.traits[v.k].de}→${d.traits[v.k].vers} se confondent`
    );
  }
}
test('un livre relié d’un bout à l’autre', () => {
  for (const cols of [[12], [4, 5, 3], [10, 10, 10], [1], [0, 3, 0], [], [7, 1, 9, 2]])
    for (const par of [1, 2, 3, 4, 8]) {
      const n = cols.reduce((a, b) => a + b, 0), d = tracer({ cases: livre(cols, 4), liens: suite(n || 1), par });
      juste(d, `${cols} par ${par}`);
      assert.equal(d.traits.length, Math.max(0, n - 1));
      assert.equal(d.colonnes.length, cols.length);
    }
});
test('des flèches dans tous les sens ne se confondent jamais', () => {
  for (let k = 0; k < 300; k++) {
    const cols = Array.from({ length: 1 + hasard(4) }, () => hasard(9)), n = cols.reduce((a, b) => a + b, 0);
    if (n < 2) continue;
    const vus = new Set<string>(),
      liens = [
        ...suite(n),
        ...Array.from({ length: hasard(9) }, () => ({ de: `s${hasard(n)}`, vers: `s${hasard(n)}` }))
      ]
        .filter(l => l.de !== l.vers && !vus.has(l.de + l.vers) && !vus.has(l.vers + l.de) && !!vus.add(l.de + l.vers));
    juste(tracer({ cases: livre(cols, 5), liens, par: 1 + hasard(5) }), `essai ${k}`);
  }
});
test('les blocs ne se touchent pas, et suivent l’ordre du livre', () => {
  const d = tracer({ cases: livre([9, 7], 5), liens: suite(16), par: 3 }), l = [...d.poses.values()];
  for (const a of l) for (const b of l) if (a !== b)
    assert.ok(a.x + LARGE < b.x || b.x + LARGE < a.x || a.y + a.h < b.y || b.y + b.h < a.y);
  assert.deepEqual([d.poses.get('s0')!.rang, d.poses.get('s3')!.rang, d.poses.get('s9')!.g], [0, 1, 3]);
});
test('un mot sur une flèche droite élargit son passage', () => {
  const cases = livre([2]),
    x = (large: number) => tracer({ cases, liens: [{ de: 's0', vers: 's1', large }], par: 2 }).poses.get('s1')!.x;
  assert.ok(x(90) > x(0) + 40);
});
test('un mot ne tombe jamais sur un bloc', () => {
  for (let k = 0; k < 200; k++) {
    const n = 4 + hasard(9), vus = new Set(suite(n).map(l => l.de + l.vers)),
      liens = [
        ...suite(n),
        ...Array.from({ length: 1 + hasard(3) }, () => ({ de: `s${hasard(n)}`, vers: `s${hasard(n)}` }))
          .filter(l => l.de !== l.vers && !vus.has(l.de + l.vers) && !!vus.add(l.de + l.vers))
      ]
        .map(l => ({ ...l, large: hasard(2) ? 40 + hasard(120) : 0 })),
      d = tracer({ cases: livre([n], 4), liens, par: 1 + hasard(4) });
    d.traits.forEach((t, i) => {
      const l = (liens[i].large - 14) / 2;
      if (l > 0) for (const [s, c] of d.poses) assert.ok(
        t.mx + l <= c.x || t.mx - l >= c.x + LARGE || t.my + 9 <= c.y || t.my - 9 >= c.y + c.h,
        `essai ${k} : le mot de ${t.de}→${t.vers} (${Math.round(l * 2)}) sur ${s}`
      );
    });
  }
});
test('une séparation ne court jamais le long d’une flèche', () => {
  for (let k = 0; k < 200; k++) {
    const cols = Array.from({ length: 2 + hasard(4) }, () => 1 + hasard(7)), n = cols.reduce((a, b) => a + b, 0),
      liens = [
        ...suite(n),
        ...Array.from({ length: hasard(6) }, () => ({ de: `s${hasard(n)}`, vers: `s${hasard(n)}` }))
      ]
        .filter((l, i, t) => l.de !== l.vers && t.findIndex(x => x.de === l.de && x.vers === l.vers) === i)
        .map(l => ({ ...l, large: hasard(3) ? 0 : 50 + hasard(100) })),
      d = tracer({ cases: livre(cols, 4), liens, par: 1 + hasard(4) });
    for (const c of d.colonnes.slice(1)) {
      for (const p of d.poses.values())
        assert.ok(c.trait < p.x - 6 || c.trait > p.x + LARGE + 6, `essai ${k} : sur un bloc`);
      for (const t of d.traits) t.points.slice(1).forEach(([x, y], i) => {
        const [a, b] = t.points[i];
        if (Math.abs(a - x) < 1 && Math.abs(b - y) > 14)
          assert.ok(
            Math.abs(c.trait - x) > 6,
            `essai ${k} : la séparation à ${c.trait} longe ${t.de}→${t.vers} à ${x}`
          );
      });
    }
  }
});
test('deux flèches qui se croisent : un pont', () => {
  // s0→s2 passe au-dessus de s1 ; s4→s1 monte vers lui… et l'une enjambe l'autre quelque part.
  let ponts = 0;
  for (let k = 0; k < 40; k++) {
    const liens = [...suite(9), { de: `s${hasard(9)}`, vers: `s${hasard(9)}` }].filter(l => l.de !== l.vers);
    ponts += tracer({ cases: livre([9]), liens, par: 3 }).traits.filter(t => /A6 6/.test(t.d)).length;
  }
  assert.ok(ponts > 0);
});
test('le livre tient dans la fenêtre', () => {
  const l = 1360, h = 640;
  for (const cols of [[12], [4, 5, 3], [10, 10, 10]]) {
    const cases = livre(cols, 3), par = parRangee(cases, l, h), d = tracer({ cases, liens: suite(3), par });
    assert.ok(Math.min(l / d.l, h / d.h) > .62, `${cols} : ${Math.min(l / d.l, h / d.h).toFixed(2)} par ${par}`);
  }
  const cases = livre([12], 3), p = parRangee(cases, l, h);
  assert.equal(parRangee(cases, l - 30, h, p), p, 'une petite différence ne range pas tout autrement');
});
test('trop de scènes pour tout montrer : jamais plus large que la fenêtre', () => {
  for (const n of [60, 120, 300]) {
    const cases = livre([n], 2), par = parRangee(cases, 1240, 640, 0, .7);
    assert.ok(tracer({ cases, liens: suite(n), par }).l * .7 <= 1240, `${n} scènes, ${par} par rangée`);
    assert.ok(par >= 6, `${n} scènes, ${par} par rangée`);
  }
});
test('cinq cents scènes', () => {
  const t = performance.now(), cases = livre([500], 5);
  tracer({ cases, liens: suite(500), par: parRangee(cases, 1360, 640) });
  assert.ok(performance.now() - t < 400, `${Math.round(performance.now() - t)} ms`);
});
