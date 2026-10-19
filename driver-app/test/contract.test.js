// Test zgodności z serwerem: ładunki z aplikacji przechodzą przez PRAWDZIWY kod walidacji serwera
// (server/lib/positionUpdate.js), a endpointy, które woła aplikacja, istnieją w routerach serwera.
// Nie dotyka bazy ani sieci.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { toPoint } from '../src/tracking/engine.js';
import { toWire } from '../src/tracking/wire.js';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const serverDir = path.resolve(here, '../../server');
const { normalizePoints, planPositionUpdate, MAX_BATCH } = require(path.join(serverDir, 'lib/positionUpdate.js'));
const { BATCH_SIZE } = await import('../src/tracking/config.js');

const NOW = Date.now();

test('rozmiar paczki z aplikacji nie przekracza limitu serwera', () => {
  assert.ok(BATCH_SIZE <= MAX_BATCH);
});

test('punkty z expo-location (także z wartościami „brak”) przechodzą normalizePoints bez odrzuceń', () => {
  const locations = [
    { coords: { latitude: 52.2297, longitude: 21.0122, accuracy: 6.5, speed: 13.4, heading: 182 }, timestamp: NOW - 20_000 },
    { coords: { latitude: 52.2301, longitude: 21.0125, accuracy: 9, speed: -1, heading: -1 }, timestamp: NOW - 10_000 },
    { coords: { latitude: 52.2305, longitude: 21.013, accuracy: null, speed: null, heading: null }, timestamp: NOW },
  ];
  const wire = locations.map((l) => toWire(toPoint(l, NOW)));
  const { points, rejected } = normalizePoints(wire, NOW);
  assert.deepEqual(rejected, []);
  assert.equal(points.length, 3);
  assert.equal(points[1].speed, null);
  assert.equal(points[1].heading, null);
  assert.equal(points[0].ts, NOW - 20_000, 'ts w ms jest zachowany');
});

test('planPositionUpdate przyjmuje pozycje z aplikacji i wykrywa postój na przystanku', () => {
  const stop = { lat: 52.23, lng: 21.0125, completedAt: null, arrivedAt: null };
  const base = { currentLocation: null, stops: [stop] };
  const wire = [0, 20_000, 40_000].map((dt) => toWire(toPoint(
    { coords: { latitude: 52.23, longitude: 21.0125, accuracy: 8, speed: 0, heading: 90 }, timestamp: NOW - 60_000 + dt },
    NOW,
  )));
  const { points } = normalizePoints(wire, NOW);
  const result = planPositionUpdate({ route: base, points, now: NOW, source: 'phone' });
  assert.equal(result.accepted, 3);
  assert.equal(result.arrivals.length, 1, 'geofence „na miejscu”: ≥2 punkty w odstępie ≥15 s przy prędkości ≤3 m/s');
  assert.equal(result.arrivals[0].index, 0);
});

test('punkty niedokładne lub spoza zakresu są odrzucane przez serwer (aplikacja ich nie wysyła)', () => {
  const { rejected } = normalizePoints([
    { lat: 95, lng: 21, ts: NOW },
    { lat: 52, lng: 21, accuracy: 5000, ts: NOW },
  ], NOW);
  assert.equal(rejected.length, 2);
});

// ── endpointy ────────────────────────────────────────────────────────────────

const read = (rel) => fs.readFileSync(path.join(serverDir, rel), 'utf8');

test('endpointy wołane przez aplikację istnieją w routerach serwera', () => {
  const tracking = read('routes/driverTracking.routes.js');
  const auth = read('routes/driverAuth.routes.js');
  const index = read('index.js');
  assert.match(index, /app\.use\('\/api\/driver-auth', driverAuthRoutes\)/);
  assert.match(index, /app\.use\('\/api\/driver', driverTrackingRoutes\)/);
  assert.match(auth, /router\.post\('\/login'/);
  assert.match(auth, /router\.get\('\/me'/);
  assert.match(auth, /router\.post\('\/ack-tracking-notice'/);
  assert.match(tracking, /router\.get\('\/routes',/);
  assert.match(tracking, /router\.get\('\/routes\/:id',/);
  assert.match(tracking, /router\.post\('\/routes\/:id\/start'/);
  assert.match(tracking, /router\.post\('\/routes\/:id\/finish'/);
  assert.match(tracking, /router\.post\('\/routes\/:id\/positions'/);
  assert.match(tracking, /router\.patch\('\/routes\/:id\/stop\/:stopIndex\/complete'/);
});

test('aplikacja woła dokładnie te ścieżki (api/driver.js)', () => {
  const src = fs.readFileSync(path.join(here, '../src/api/driver.js'), 'utf8');
  for (const needle of [
    "'/driver-auth/login'", "'/driver-auth/me'", "'/driver-auth/ack-tracking-notice'", "'/driver/routes'",
    '`/driver/routes/${id}`', '`/driver/routes/${id}/start`', '`/driver/routes/${id}/finish`',
    '`/driver/routes/${routeId}/stop/${stopIndex}/complete`', '`/driver/routes/${routeId}/positions`',
  ]) assert.ok(src.includes(needle), `brak ${needle}`);
});

test('kody błędów, na które reaguje aplikacja, są zwracane przez serwer', () => {
  const tracking = read('routes/driverTracking.routes.js');
  const plan = read('middleware/plan.js');
  for (const code of ['ANOTHER_ROUTE_ACTIVE', 'ROUTE_NOT_PLANNED', 'ROUTE_NOT_ACTIVE', 'STOPS_PENDING']) {
    assert.ok(tracking.includes(code), `serwer nie zwraca ${code}`);
  }
  assert.ok(plan.includes('PREMIUM_REQUIRED'));
});

// ── dowód dostawy ────────────────────────────────────────────────────────────

test('endpointy dowodu dostawy istnieją w routerach serwera i są wołane przez aplikację', () => {
  const tracking = read('routes/driverTracking.routes.js');
  const planned = read('routes/plannedRoutes.routes.js');
  assert.match(tracking, /router\.post\('\/routes\/:id\/stop\/:stopIndex\/photos'/);
  assert.match(tracking, /router\.delete\('\/routes\/:id\/stop\/:stopIndex\/photos\/:photoId'/);
  assert.match(tracking, /router\.put\('\/routes\/:id\/stop\/:stopIndex\/signature'/);
  assert.match(planned, /router\.get\('\/:id\/stop\/:stopIndex\/photos\/:photoId'/);

  const api = fs.readFileSync(path.join(here, '../src/api/proof.js'), 'utf8');
  assert.ok(api.includes('/signature`'));
  assert.ok(api.includes('/photos/${photoId}`'));
  const files = fs.readFileSync(path.join(here, '../src/proof/files.js'), 'utf8');
  assert.ok(files.includes('/stop/${stopIndex}/photos`'));
  for (const header of ['X-Upload-Id', 'X-Taken-At']) assert.ok(files.includes(header), `brak nagłówka ${header}`);
});

test('kody błędów dowodu, na które reaguje aplikacja, zwraca serwer', () => {
  const tracking = read('routes/driverTracking.routes.js');
  for (const code of ['PHOTO_LIMIT', 'INVALID_IMAGE', 'INVALID_UPLOAD_ID', 'INVALID_SIGNATURE', 'ROUTE_NOT_ACTIVE']) {
    assert.ok(tracking.includes(code), `serwer nie zwraca ${code}`);
  }
});

test('limit zdjęć w aplikacji zgadza się z serwerem', async () => {
  const { MAX_PHOTOS: serverMax } = require(path.join(serverDir, 'lib/proof.js'));
  const src = fs.readFileSync(path.join(here, '../src/routes/useProofDraft.js'), 'utf8');
  assert.match(src, new RegExp(`MAX_PHOTOS = ${serverMax};`));
});
