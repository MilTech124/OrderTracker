const test = require('node:test');
const assert = require('node:assert/strict');
const { solveTour, buildSchedule, pathCost, makeRng } = require('../lib/routeOptimizer');

// Losowa (asymetryczna) macierz czasów: indeks 0 = start.
function randomMatrix(n, seed, asymmetric = true) {
  const rand = makeRng(seed);
  const pts = Array.from({ length: n + 1 }, () => [rand() * 100, rand() * 100]);
  return pts.map((a, i) => pts.map((b, j) => {
    if (i === j) return 0;
    const base = Math.hypot(a[0] - b[0], a[1] - b[1]);
    return asymmetric ? base * (1 + 0.2 * ((i * 7 + j * 3) % 5) / 5) : base;
  }));
}

function permutations(items) {
  if (items.length <= 1) return [items];
  return items.flatMap((x, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((p) => [x, ...p]));
}

function bruteForce(d, closed) {
  const n = d.length - 1;
  let best = Infinity;
  for (const perm of permutations(Array.from({ length: n }, (_, i) => i + 1))) {
    const c = pathCost(d, [0, ...perm], closed);
    if (c < best) best = c;
  }
  return best;
}

test('Held-Karp zgadza się z przeglądem zupełnym (ścieżka otwarta i zamknięta)', () => {
  for (let seed = 1; seed <= 12; seed += 1) {
    const n = 2 + (seed % 5); // 2..6 przystanków
    const d = randomMatrix(n, seed * 17);
    for (const closed of [false, true]) {
      const result = solveTour({ durations: d, returnToStart: closed });
      assert.equal(result.method, 'exact');
      assert.ok(Math.abs(result.cost - bruteForce(d, closed)) < 1e-6, `seed ${seed} closed ${closed}`);
      assert.deepEqual([...result.order].sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i + 1));
    }
  }
});

test('przypadki brzegowe: 0 i 1 przystanek', () => {
  assert.deepEqual(solveTour({ durations: [[0]] }).order, []);
  const one = solveTour({ durations: [[0, 5], [7, 0]], returnToStart: true });
  assert.deepEqual(one.order, [1]);
  assert.equal(one.cost, 12);
});

test('heurystyka zwraca permutację i nie jest gorsza od najbliższego sąsiada', () => {
  const d = randomMatrix(30, 99, false);
  const result = solveTour({ durations: d, timeBudgetMs: 1e9, maxIterations: 30 });
  assert.equal(result.method, 'heuristic');
  assert.deepEqual([...result.order].sort((a, b) => a - b), Array.from({ length: 30 }, (_, i) => i + 1));

  // najbliższy sąsiad jako punkt odniesienia
  const visited = new Set([0]);
  let cur = 0;
  const nn = [0];
  while (visited.size < 31) {
    let best = -1;
    for (let j = 1; j <= 30; j += 1) if (!visited.has(j) && (best < 0 || d[cur][j] < d[cur][best])) best = j;
    visited.add(best);
    nn.push(best);
    cur = best;
  }
  assert.ok(result.cost <= pathCost(d, nn, false) + 1e-6);
});

test('heurystyka (wymuszona) trafia blisko optimum na małych instancjach', () => {
  let exactHits = 0;
  const total = 12;
  for (let seed = 1; seed <= total; seed += 1) {
    const d = randomMatrix(9, seed * 31, false);
    const exact = solveTour({ durations: d, returnToStart: seed % 2 === 0 });
    const heur = solveTour({
      durations: d, returnToStart: seed % 2 === 0, forceHeuristic: true, timeBudgetMs: 1e9, maxIterations: 150,
    });
    assert.ok(heur.cost >= exact.cost - 1e-6, 'heurystyka nie może być lepsza niż optimum');
    assert.ok(heur.cost <= exact.cost * 1.05 + 1e-6, `luka > 5% dla seed ${seed}`);
    if (Math.abs(heur.cost - exact.cost) < 1e-6) exactHits += 1;
  }
  assert.ok(exactHits >= total - 2, `optimum tylko ${exactHits}/${total}`);
});

test('niepoprawne wartości w macierzy (NaN/null) nie zawieszają ani nie psują wyniku', () => {
  const d = randomMatrix(6, 5);
  d[2][3] = NaN;
  d[3][2] = null;
  const result = solveTour({ durations: d });
  assert.equal(result.order.length, 6);
  assert.ok(Number.isFinite(result.cost));
});

test('buildSchedule: czasy przyjazdu, obsługi i powrotu', () => {
  const departAt = '2026-10-07T06:00:00.000Z';
  const schedule = buildSchedule({
    departAt,
    legs: [
      { durationSec: 600, distanceMeters: 5000 },
      { durationSec: 900, distanceMeters: 8000 },
    ],
    serviceSec: [900, 3600],
    returnLeg: { durationSec: 1200, distanceMeters: 10000 },
  });
  assert.equal(schedule.stops[0].arriveOffsetSec, 600);
  assert.equal(schedule.stops[0].departOffsetSec, 1500);
  assert.equal(schedule.stops[1].arriveOffsetSec, 2400);
  assert.equal(schedule.stops[1].departOffsetSec, 6000);
  assert.equal(schedule.stops[0].arriveAt, '2026-10-07T06:10:00.000Z');
  assert.equal(schedule.stops[1].departAt, '2026-10-07T07:40:00.000Z');
  assert.equal(schedule.totals.driveSec, 2700);
  assert.equal(schedule.totals.serviceSec, 4500);
  assert.equal(schedule.totals.totalSec, 7200);
  assert.equal(schedule.totals.distanceMeters, 23000);
  assert.equal(schedule.totals.endsAt, '2026-10-07T08:00:00.000Z');
});

test('buildSchedule bez godziny wyjazdu zwraca tylko przesunięcia', () => {
  const schedule = buildSchedule({ legs: [{ durationSec: 60, distanceMeters: 100 }], serviceSec: [30] });
  assert.equal(schedule.stops[0].arriveAt, null);
  assert.equal(schedule.stops[0].departOffsetSec, 90);
  assert.equal(schedule.totals.endsAt, null);
});
