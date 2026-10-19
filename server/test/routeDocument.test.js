// Testy dokumentu trasy bez bazy danych: schemat Mongoose (walidacja, rzutowanie operatorów
// aktualizacji) oraz zapis harmonogramu do dokumentu przy użyciu zamockowanego OSRM.
process.env.OSRM_BASE_URL = 'http://osrm.test';
process.env.OSRM_RETRIES = '0';
process.env.ROUTE_SIMPLIFY_M = '0'; // współliniowe punkty atrapy OSRM nie mogą się „zwinąć”
process.env.JWT_SECRET = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const routeSchema = require('../models/routeSchema');
const { planPositionUpdate, normalizePoints } = require('../lib/positionUpdate');
const { statusChangeSet } = require('../lib/routeLifecycle');
const { purgeFilter, purgeUpdate } = require('../lib/retention');
const routes = require('../routes/plannedRoutes.routes');
const { applyPlanToRoute, serializeRoute, orderToStop, sanitizeServiceOverrides } = routes.__test;

const Route = mongoose.model('RoutesDocumentTest', routeSchema, 'routes_document_test');
const oid = () => new mongoose.Types.ObjectId();
const realFetch = globalThis.fetch;
test.afterEach(() => { globalThis.fetch = realFetch; });

// OSRM: odcinek = 600 s i 5 km, geometria = punkty wejściowe
function mockOsrm() {
  globalThis.fetch = async (url) => {
    const coords = String(url).split('/route/v1/driving/')[1].split('?')[0].split(';').map((c) => c.split(',').map(Number));
    return {
      ok: true,
      status: 200,
      json: async () => ({
        code: 'Ok',
        routes: [{
          distance: (coords.length - 1) * 5000,
          duration: (coords.length - 1) * 600,
          legs: coords.slice(1).map(() => ({ distance: 5000, duration: 600 })),
          geometry: { coordinates: coords },
        }],
      }),
    };
  };
}

const stop = (i, extra = {}) => ({
  orderId: oid(), title: `S${i}`, address: `Ulica ${i}`, city: 'Warszawa', lat: 52 + i * 0.01, lng: 21 + i * 0.01, ...extra,
});
const hq = { name: 'Siedziba', lat: 52, lng: 21 };

test('schemat: nowe pola trasy i przystanków przechodzą walidację, a stara trasa bez nich też jest poprawna', () => {
  const full = new Route({
    title: 'T',
    startPoint: hq,
    stops: [stop(1, { serviceMinutes: 30, legDistanceMeters: 5000, legDurationSec: 600, plannedArrivalAt: new Date(), arrivedAt: new Date() })],
    plannedStartAt: new Date(),
    returnToBase: true,
    planEngine: 'osrm',
    remainingLegs: [{ durationSec: 100, distanceMeters: 500 }],
    currentLocation: { lat: 52, lng: 21, source: 'device' },
  });
  assert.equal(full.validateSync(), undefined);

  const legacy = new Route({ title: 'Stara', stops: [{ title: 'x', lat: 1, lng: 2 }] });
  assert.equal(legacy.validateSync(), undefined);
  assert.equal(legacy.stops[0].serviceMinutes, null);
  assert.equal(legacy.returnToBase, false);
  assert.equal(legacy.currentLocation.source, null);

  const bad = new Route({ title: 'T', planEngine: 'magic', currentLocation: { source: 'satellite' } });
  assert.ok(bad.validateSync());
});

test('applyPlanToRoute: zapisuje czas pobytu, odcinki, ETA, sumy i geometrię w dokumencie trasy', async () => {
  mockOsrm();
  const route = new Route({
    title: 'T',
    startPoint: hq,
    stops: [stop(1), stop(2, { serviceMinutes: 60 }), stop(3)],
  });
  const startAt = new Date('2026-10-07T06:00:00Z');
  await applyPlanToRoute(route, {
    company: { planning: { serviceMinutes: 20 } },
    serviceOverrides: { [String(route.stops[0].orderId)]: 5 },
    returnToBase: true,
    plannedStartAt: startAt,
  });

  assert.deepEqual(route.stops.map((s) => s.serviceMinutes), [5, 60, 20]); // nadpisanie > zamówienie > domyślny
  assert.deepEqual(route.stops.map((s) => s.legDurationSec), [600, 600, 600]);
  assert.equal(route.stops[0].plannedArrivalAt.toISOString(), '2026-10-07T06:10:00.000Z');
  // przystanek 2: wyjazd z 1 o 06:15 + 600 s = 06:25
  assert.equal(route.stops[1].plannedArrivalAt.toISOString(), '2026-10-07T06:25:00.000Z');
  assert.equal(route.routeServiceSec, (5 + 60 + 20) * 60);
  assert.equal(route.routeDurationSec, 4 * 600); // 3 dojazdy + powrót
  assert.equal(route.routeDistanceMeters, 4 * 5000);
  assert.equal(route.returnToBase, true);
  assert.equal(route.returnLegDurationSec, 600);
  assert.equal(route.returnLegDistanceMeters, 5000);
  assert.equal(route.planEngine, 'osrm');
  assert.equal(route.plannedRouteCoordinates.length, 5); // siedziba + 3 przystanki + powrót
  assert.equal(route.plannedStartAt.toISOString(), startAt.toISOString());
  assert.equal(route.plannedEndAt.toISOString(), new Date(startAt.getTime() + (2400 + 5100) * 1000).toISOString());
  assert.equal(route.validateSync(), undefined);
});

test('applyPlanToRoute: długa trasa (60 przystanków) — bez limitu 10, geometria sklejona z paczek', async () => {
  mockOsrm();
  const route = new Route({ title: 'Długa', startPoint: hq, stops: Array.from({ length: 60 }, (_, i) => stop(i + 1)) });
  await applyPlanToRoute(route, { company: null, returnToBase: false, plannedStartAt: null });
  assert.equal(route.stops.length, 60);
  assert.ok(route.stops.every((s) => s.legDurationSec === 600));
  assert.equal(route.plannedRouteCoordinates.length, 61);
  assert.equal(route.plannedStartAt, null);
  assert.equal(route.stops[0].plannedArrivalAt, null, 'bez godziny wyjazdu nie ma ETA, są tylko czasy');
  assert.equal(route.routeDurationSec, 60 * 600);
});

test('applyPlanToRoute: awaria OSRM → szacunek w linii prostej zamiast utraty harmonogramu', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 503, json: async () => ({}) });
  const route = new Route({ title: 'T', startPoint: hq, stops: [stop(1), stop(2)] });
  await applyPlanToRoute(route, { company: null, returnToBase: false, plannedStartAt: new Date('2026-10-07T06:00:00Z') });
  assert.equal(route.planEngine, 'estimate');
  assert.ok(route.routeDurationSec > 0);
  assert.deepEqual(route.plannedRouteCoordinates.toObject?.() ?? [...route.plannedRouteCoordinates], []);
  assert.ok(route.stops[0].plannedArrivalAt instanceof Date);
});

test('applyPlanToRoute: przystanek bez pinezki zostaje na swoim miejscu i nie dostaje ETA', async () => {
  mockOsrm();
  const route = new Route({ title: 'T', startPoint: hq, stops: [stop(1), stop(2, { lat: null, lng: null }), stop(3)] });
  await applyPlanToRoute(route, { company: null, returnToBase: false, plannedStartAt: new Date('2026-10-07T06:00:00Z') });
  assert.equal(route.stops[1].plannedArrivalAt, null);
  assert.equal(route.stops[1].legDurationSec, null);
  assert.equal(route.stops[2].legDurationSec, 600); // 1 → 3 (pominięcie bez pinezki)
  assert.equal(route.stops[2].title, 'S3');
});

test('serializeRoute: lista jest „chuda”, szczegóły (detail) dokładają geometrię, a ślad tylko dla Premium', async () => {
  mockOsrm();
  const route = new Route({
    title: 'T', startPoint: hq, status: 'w_realizacji', stops: [stop(1)],
    track: [{ lat: 52, lng: 21, ts: new Date(), speed: 5 }],
    currentLocation: { lat: 52.5, lng: 21.5, recordedAt: new Date() },
    remainingRouteCoordinates: [[21, 52], [21.1, 52.1]],
  });
  await applyPlanToRoute(route, { company: null, returnToBase: false, plannedStartAt: new Date() });

  const list = serializeRoute(route);
  assert.equal(list.plannedRouteCoordinates, undefined);
  assert.equal(list.currentLocation, undefined);
  assert.equal(list.routeTotalSec, route.routeDurationSec + route.routeServiceSec);
  assert.equal(list.stops[0].serviceMinutes, 15);

  const basicDetail = serializeRoute(route, {}, { detail: true, premium: false });
  assert.ok(basicDetail.plannedRouteCoordinates.length > 0);
  assert.equal(basicDetail.currentLocation, undefined, 'plan basic nie dostaje danych śledzenia');

  const premiumDetail = serializeRoute(route, {}, { detail: true, premium: true });
  assert.equal(premiumDetail.currentLocation.lat, 52.5);
  assert.equal(premiumDetail.trackLength, 1);
  assert.equal(premiumDetail.remainingRouteCoordinates.length, 2);
});

test('orderToStop przenosi nadpisanie czasu pobytu z zamówienia, sanitizeServiceOverrides odrzuca śmieci', () => {
  const order = { _id: oid(), title: 'Z', location: { coordinates: [21.5, 52.5] }, serviceMinutes: 90 };
  const s = orderToStop(order);
  assert.equal(s.serviceMinutes, 90);
  assert.equal(s.lat, 52.5);
  assert.equal(s.lng, 21.5);
  assert.equal(orderToStop({ _id: oid(), title: 'B' }).lat, null);

  assert.deepEqual(sanitizeServiceOverrides({ a: 10, b: '30', c: 'x', d: null, e: -5, f: 9999, g: '' }), { a: 10, b: 30, e: 0, f: 600 });
  assert.deepEqual(sanitizeServiceOverrides([1, 2]), {});
  assert.deepEqual(sanitizeServiceOverrides(null), {});
});

test('operatory aktualizacji pozycji GPS poprawnie rzutują się na schemat (atomowy zapis paczki)', () => {
  const now = Date.now();
  const { points } = normalizePoints([
    { lat: 52, lng: 21, ts: now - 20_000, speed: 8, heading: 90, accuracy: 10 },
    { lat: 52.001, lng: 21, ts: now - 10_000, speed: 9, heading: 90, accuracy: 10 },
  ], now);
  const route = { stops: [], currentLocation: {} };
  const { update } = planPositionUpdate({ route, points, now, source: 'phone' });

  const query = Route.updateOne({ _id: oid(), status: 'w_realizacji' }, update);
  const cast = query._castUpdate(query._update);
  assert.equal(cast.$set.currentLocation.source, 'phone');
  assert.equal(cast.$set.currentLocation.lat, 52.001);
  assert.ok(cast.$set.currentLocation.recordedAt instanceof Date);
  assert.equal(cast.$push.track.$slice, -500);
  assert.equal(cast.$push.track.$each.length, 2);
  assert.ok(cast.$inc.distanceTraveledMeters > 0);
});

test('aktualizacje cyklu życia i retencji rzutują się na schemat', () => {
  const start = Route.updateOne({ _id: oid() }, { $set: statusChangeSet('w_realizacji') });
  assert.ok(start._castUpdate(start._update).$set.startedAt instanceof Date);

  const arrival = Route.updateOne({ _id: oid(), 'stops.2.arrivedAt': null }, { $set: { 'stops.2.arrivedAt': new Date() } });
  const castArrival = arrival._castUpdate(arrival._update);
  assert.ok(castArrival.$set['stops.2.arrivedAt'] instanceof Date);

  const complete = Route.updateOne({ _id: oid() }, { $set: { 'stops.0.completedAt': new Date(), lastRoutingAt: null, remainingLegs: [] } });
  assert.deepEqual(complete._castUpdate(complete._update).$set.remainingLegs, []);

  const purge = Route.updateMany(purgeFilter(new Date()), purgeUpdate(), { timestamps: false });
  const castPurge = purge._castUpdate(purge._update);
  assert.deepEqual(castPurge.$set.track, []);
  assert.equal(castPurge.$set.currentLocation.lat, null);
});
