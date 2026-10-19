// Konfiguracja czytana przy ładowaniu modułu — ustawiamy ją przed require.
process.env.OSRM_BASE_URL = 'http://osrm.test';
process.env.OSRM_MAX_COORDS = '4';
process.env.OSRM_MAX_TABLE = '5';
process.env.OSRM_RETRIES = '1';
process.env.OSRM_USER_AGENT = 'order-tracker-test';

const test = require('node:test');
const assert = require('node:assert/strict');
const osrm = require('../lib/osrm');

const realFetch = globalThis.fetch;
test.afterEach(() => {
  globalThis.fetch = realFetch;
  osrm.clearCaches();
});

function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

function mockFetch(handler) {
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    return handler(String(url), calls.length);
  };
  return calls;
}

// Odpowiedź /route: odcinek = 100 s i 1000 m, geometria = punkty wejściowe.
function routeHandler(url) {
  const coords = url.split('/route/v1/driving/')[1].split('?')[0].split(';').map((c) => c.split(',').map(Number));
  return jsonResponse({
    code: 'Ok',
    routes: [{
      distance: (coords.length - 1) * 1000,
      duration: (coords.length - 1) * 100,
      legs: coords.slice(1).map(() => ({ distance: 1000, duration: 100 })),
      geometry: { coordinates: coords },
    }],
  });
}

const pts = (n) => Array.from({ length: n }, (_, i) => ({ lat: 52 + i * 0.01, lng: 21 + i * 0.01 }));

test('routeThrough: długa trasa dzielona na paczki, odcinki i geometria sklejone', async () => {
  const calls = mockFetch(routeHandler);
  const result = await osrm.routeThrough(pts(10), { geometry: true, simplifyMeters: 0 });
  assert.equal(calls.length, 3); // 4 + 4 + 4 punkty z zakładką po 1
  assert.equal(result.legs.length, 9);
  assert.equal(result.distanceMeters, 9000);
  assert.equal(result.durationSec, 900);
  assert.equal(result.coordinates.length, 10); // bez dublowania punktów łączących paczki
  assert.deepEqual(result.legs.map((l) => [l.fromIndex, l.toIndex]).slice(0, 4), [[0, 1], [1, 2], [2, 3], [3, 4]]);
  assert.deepEqual(result.skipped, []);
  assert.equal(calls[0].options.headers['User-Agent'], 'order-tracker-test');
});

test('routeThrough: punkty bez współrzędnych są pomijane (nie 0,0), indeksy odcinków zgodne z wejściem', async () => {
  const calls = mockFetch(routeHandler);
  const points = pts(4);
  points[1] = { lat: null, lng: null };
  const result = await osrm.routeThrough(points);
  assert.deepEqual(result.skipped, [1]);
  assert.equal(calls.length, 1);
  assert.ok(!calls[0].url.includes('null'));
  assert.deepEqual(result.legs.map((l) => [l.fromIndex, l.toIndex]), [[0, 2], [2, 3]]);
});

test('routeThrough: mniej niż dwa punkty = brak zapytań', async () => {
  const calls = mockFetch(routeHandler);
  const result = await osrm.routeThrough(pts(1));
  assert.equal(calls.length, 0);
  assert.deepEqual(result.legs, []);
  assert.equal(result.distanceMeters, 0);
});

test('routeThrough: ponawia przy 503 i przy błędzie sieci, nie ponawia przy 400', async () => {
  let calls = mockFetch((url, n) => (n === 1 ? jsonResponse({}, 503) : routeHandler(url)));
  const ok = await osrm.routeThrough(pts(3));
  assert.equal(calls.length, 2);
  assert.equal(ok.legs.length, 2);

  calls = mockFetch((url, n) => {
    if (n === 1) throw new TypeError('fetch failed');
    return routeHandler(url);
  });
  osrm.clearCaches();
  await osrm.routeThrough(pts(3));
  assert.equal(calls.length, 2);

  osrm.clearCaches();
  calls = mockFetch(() => jsonResponse({ code: 'InvalidQuery' }, 400));
  await assert.rejects(() => osrm.routeThrough(pts(3)), /400/);
  assert.equal(calls.length, 1);
});

test('routeThrough: kod NoRoute z OSRM kończy się błędem bez ponawiania', async () => {
  const calls = mockFetch(() => jsonResponse({ code: 'NoRoute', routes: [] }));
  await assert.rejects(() => osrm.routeThrough(pts(3)), /NoRoute/);
  assert.equal(calls.length, 1);
});

test('computeRouteDistance (wrapper wsteczny) zwraca dystans, czas i geometrię', async () => {
  mockFetch(routeHandler);
  const r = await osrm.computeRouteDistance(pts(3), { includeGeometry: true });
  assert.equal(r.distanceMeters, 2000);
  assert.equal(r.durationSec, 200);
  assert.ok(Array.isArray(r.coordinates));
});

test('durationMatrix: pobiera macierz z OSRM, braki (null) uzupełnia szacunkiem, wynik jest cache’owany', async () => {
  const calls = mockFetch(() => jsonResponse({
    code: 'Ok',
    durations: [[0, 60, null], [70, 0, 80], [90, 100, 0]],
    distances: [[0, 600, 900], [700, 0, 800], [900, 1000, 0]],
  }));
  const points = pts(3);
  const m = await osrm.durationMatrix(points);
  assert.equal(m.engine, 'osrm');
  assert.equal(m.durations[0][1], 60);
  assert.ok(m.durations[0][2] > 0); // null zastąpiony szacunkiem
  assert.equal(m.distances[1][2], 800);
  assert.ok(calls[0].url.includes('/table/v1/driving/'));
  assert.ok(calls[0].url.includes('annotations=duration,distance'));

  await osrm.durationMatrix(points);
  assert.equal(calls.length, 1, 'drugie wywołanie powinno trafić w cache');
});

test('durationMatrix: awaria OSRM → szacunek z flagą failed, bez rzucania', async () => {
  mockFetch(() => jsonResponse({}, 503));
  const m = await osrm.durationMatrix(pts(3));
  assert.equal(m.engine, 'estimate');
  assert.equal(m.failed, true);
  assert.ok(m.warnings.length > 0);
  assert.ok(m.durations[0][1] > 0 && m.durations[0][0] === 0);
});

test('durationMatrix: powyżej OSRM_MAX_TABLE nie odpytuje serwera, tylko szacuje', async () => {
  const calls = mockFetch(() => jsonResponse({}));
  const m = await osrm.durationMatrix(pts(6));
  assert.equal(calls.length, 0);
  assert.equal(m.engine, 'estimate');
  assert.ok(!m.failed);
  assert.equal(m.durations.length, 6);
});

test('durationMatrix: punkt bez współrzędnych to błąd programisty (nie cicho 0,0)', async () => {
  const points = pts(3);
  points[1] = { lat: null, lng: 21 };
  await assert.rejects(() => osrm.durationMatrix(points), /współrzędne/);
});

test('routeThrough: te same punkty drugi raz biorą wynik z cache (bez zapytania do OSRM)', async () => {
  const calls = mockFetch(routeHandler);
  const a = await osrm.routeThrough(pts(3), { geometry: true });
  const b = await osrm.routeThrough(pts(3), { geometry: true });
  assert.equal(calls.length, 1);
  assert.deepEqual(a, b);
  b.legs.length = 0; // modyfikacja kopii nie psuje cache
  assert.equal((await osrm.routeThrough(pts(3), { geometry: true })).legs.length, 2);
});
