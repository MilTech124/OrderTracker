const test = require('node:test');
const assert = require('node:assert/strict');
const { planRoute, PlanError, resolveServiceMinutes } = require('../lib/planService');
const { estimateLegs } = require('../lib/osrm');

// Podstawiony routing: współrzędne to (x = lng, y = lat) w „kilometrach”; czas = 10 s na jednostkę.
const dist = (a, b) => Math.hypot(a.lat - b.lat, a.lng - b.lng);
const deps = {
  durationMatrix: async (points) => ({
    durations: points.map((a) => points.map((b) => dist(a, b) * 10)),
    distances: points.map((a) => points.map((b) => dist(a, b) * 1000)),
    engine: 'osrm',
    warnings: [],
  }),
  routeThrough: async (points) => ({
    legs: points.slice(1).map((p, i) => ({
      durationSec: Math.round(dist(points[i], p) * 10),
      distanceMeters: Math.round(dist(points[i], p) * 1000),
    })),
    coordinates: points.map((p) => [p.lng, p.lat]),
    skipped: [],
  }),
};

const start = { lat: 0, lng: 0 };
const order = (id, x, extra = {}) => ({ id, lat: 0, lng: x, ...extra });

test('optimize: najkrótsza kolejność na prostej, wynik zawiera odcinki i sumy', async () => {
  const result = await planRoute({
    start,
    orders: [order('c', 30), order('a', 10), order('b', 20)],
    optimize: true,
    defaultServiceMinutes: 10,
    departAt: '2026-10-07T06:00:00.000Z',
  }, deps);
  assert.deepEqual(result.order, ['a', 'b', 'c']);
  assert.equal(result.engine, 'osrm');
  assert.equal(result.totals.driveSec, 300); // 30 jednostek × 10 s
  assert.equal(result.totals.serviceSec, 30 * 60);
  assert.equal(result.totals.totalSec, 300 + 1800);
  assert.equal(result.stops[0].arriveAt, '2026-10-07T06:01:40.000Z'); // 100 s dojazdu
  assert.equal(result.stops[1].legDurationSec, 100);
  assert.equal(result.stops[2].departOffsetSec, 300 + 1800);
});

test('returnToBase: dodaje odcinek powrotu do czasu i dystansu', async () => {
  const withReturn = await planRoute({
    start, orders: [order('a', 10), order('b', 20)], optimize: false, returnToBase: true, defaultServiceMinutes: 0,
  }, deps);
  const without = await planRoute({
    start, orders: [order('a', 10), order('b', 20)], optimize: false, returnToBase: false, defaultServiceMinutes: 0,
  }, deps);
  assert.equal(withReturn.returnLeg.durationSec, 200); // 20 → 0
  assert.equal(without.returnLeg, null);
  assert.equal(withReturn.totals.driveSec, without.totals.driveSec + 200);
  assert.equal(withReturn.totals.distanceMeters, without.totals.distanceMeters + 20000);
});

test('optimize z powrotem: wynik zamkniętej pętli nie jest gorszy od żadnej ręcznej kolejności', async () => {
  const orders = [order('a', 10), order('b', -20), order('c', 30)];
  const best = await planRoute({ start, orders, optimize: true, returnToBase: true, defaultServiceMinutes: 0 }, deps);
  for (const perm of [['a', 'b', 'c'], ['c', 'b', 'a'], ['b', 'a', 'c'], ['c', 'a', 'b']]) {
    const manual = await planRoute({
      start, orders: perm.map((id) => orders.find((o) => o.id === id)), optimize: false, returnToBase: true, defaultServiceMinutes: 0,
    }, deps);
    assert.ok(best.totals.driveSec <= manual.totals.driveSec, perm.join(''));
  }
});

test('bez optymalizacji zachowuje kolejność użytkownika', async () => {
  const result = await planRoute({
    start, orders: [order('c', 30), order('a', 10)], optimize: false,
  }, deps);
  assert.deepEqual(result.order, ['c', 'a']);
  assert.equal(result.method, 'manual');
  assert.equal(result.stops[1].legDurationSec, 200); // 30 → 10
});

test('zamówienia bez pinezki trafiają na koniec i nie wchodzą do sum', async () => {
  const result = await planRoute({
    start,
    orders: [order('x', undefined), { id: 'y', lat: null, lng: null }, order('a', 10)],
    optimize: true,
    defaultServiceMinutes: 5,
  }, deps);
  assert.deepEqual(result.order, ['a', 'x', 'y']);
  assert.deepEqual(result.skipped.map((s) => s.orderId), ['x', 'y']);
  assert.equal(result.stops[1].skipped, true);
  assert.equal(result.totals.serviceSec, 300); // tylko przystanek „a”
  assert.ok(result.warnings.some((w) => /bez pinezki/.test(w)));
});

test('zapis trasy (inPlace): przystanek bez pinezki zostaje na swoim miejscu, a czasy liczone są dla pozostałych', async () => {
  const result = await planRoute({
    start,
    orders: [order('a', 10), order('x', undefined), order('b', 30)],
    optimize: false,
    skippedPlacement: 'inPlace',
    defaultServiceMinutes: 0,
  }, deps);
  assert.deepEqual(result.order, ['a', 'x', 'b']);
  assert.equal(result.stops[1].skipped, true);
  assert.equal(result.stops[0].orderId, 'a');
  assert.equal(result.stops[2].orderId, 'b');
  assert.equal(result.stops[2].legDurationSec, 200); // a(10) → b(30), z pominięciem „x”
});

test('czas pobytu: nadpisanie w trasie > pole zamówienia > ustawienie firmy', () => {
  assert.equal(resolveServiceMinutes({ id: 'a' }, {}, 15), 15);
  assert.equal(resolveServiceMinutes({ id: 'a', serviceMinutes: 90 }, {}, 15), 90);
  assert.equal(resolveServiceMinutes({ id: 'a', serviceMinutes: 90 }, { a: 5 }, 15), 5);
  assert.equal(resolveServiceMinutes({ id: 'a', serviceMinutes: 0 }, {}, 15), 0);
  assert.equal(resolveServiceMinutes({ id: 'a', serviceMinutes: -5 }, {}, 15), 0);
  assert.equal(resolveServiceMinutes({ id: 'a', serviceMinutes: 99999 }, {}, 15), 600);
  assert.equal(resolveServiceMinutes({ id: 'a', serviceMinutes: null }, { a: '' }, 20), 20);
});

test('optimize bez siedziby to błąd NO_START', async () => {
  await assert.rejects(
    () => planRoute({ start: null, orders: [order('a', 1), order('b', 2)], optimize: true }, deps),
    (err) => err instanceof PlanError && err.code === 'NO_START'
  );
});

test('bez siedziby pierwszy przystanek nie ma dojazdu (liczone tylko odcinki między przystankami)', async () => {
  const result = await planRoute({
    start: null, orders: [order('a', 10), order('b', 30)], defaultServiceMinutes: 0,
  }, deps);
  assert.equal(result.stops[0].legDurationSec, 0);
  assert.equal(result.stops[1].legDurationSec, 200);
  assert.equal(result.hasStart, false);
});

test('awaria /route → szacunek w linii prostej z ostrzeżeniem, plan nadal powstaje', async () => {
  const failing = { ...deps, routeThrough: async () => { throw new Error('OSRM HTTP 503'); }, estimateLegs };
  const result = await planRoute({
    start: { lat: 52, lng: 21 },
    orders: [{ id: 'a', lat: 52.1, lng: 21.1 }, { id: 'b', lat: 52.2, lng: 21.2 }],
    optimize: false,
  }, failing);
  assert.equal(result.engine, 'estimate');
  assert.ok(result.warnings.length >= 1);
  assert.ok(result.totals.driveSec > 0);
  assert.equal(result.coordinates, undefined);
});

test('awaria macierzy nie powoduje drugiego, długiego zapytania /route', async () => {
  let routeCalls = 0;
  const failing = {
    durationMatrix: async (points) => ({
      durations: points.map((a) => points.map((b) => dist(a, b))),
      distances: points.map(() => points.map(() => 0)),
      engine: 'estimate',
      failed: true,
      warnings: ['Serwer tras jest chwilowo niedostępny'],
    }),
    routeThrough: async () => { routeCalls += 1; throw new Error('nie powinno być wywołane'); },
    estimateLegs,
  };
  const result = await planRoute({
    start, orders: [order('a', 10), order('b', 20)], optimize: true,
  }, failing);
  assert.equal(routeCalls, 0);
  assert.equal(result.engine, 'estimate');
});

test('duża liczba przystanków (ponad 10) jest planowana bez ograniczeń', async () => {
  const orders = Array.from({ length: 60 }, (_, i) => order(`o${i}`, ((i * 37) % 60) + 1));
  const result = await planRoute({ start, orders, optimize: true, timeBudgetMs: 200 }, deps);
  assert.equal(result.order.length, 60);
  assert.equal(new Set(result.order).size, 60);
  // na prostej optymalna kolejność to rosnąco po x
  const xs = result.order.map((id) => orders.find((o) => o.id === id).lng);
  assert.deepEqual(xs, [...xs].sort((a, b) => a - b));
});
