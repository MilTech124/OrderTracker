const test = require('node:test');
const assert = require('node:assert/strict');
const {
  freshness, computeEtas, computeReturnEta, nextStop, buildRouteEntry, buildDeviceEntry, LIVE_MS, STALE_MS,
} = require('../lib/fleet');

const NOW = Date.parse('2026-10-07T10:00:00.000Z');
const ago = (sec) => new Date(NOW - sec * 1000);
const plus = (min) => new Date(NOW + min * 60_000);

test('freshness: na żywo ≤2 min, nieaktualna ≤10 min, potem brak sygnału', () => {
  assert.equal(freshness(ago(30), NOW), 'live');
  assert.equal(freshness(new Date(NOW - LIVE_MS), NOW), 'live');
  assert.equal(freshness(ago(5 * 60), NOW), 'stale');
  assert.equal(freshness(new Date(NOW - STALE_MS - 1000), NOW), 'offline');
  assert.equal(freshness(null, NOW), 'none');
});

const stop = (extra = {}) => ({ title: 'Klient', address: 'Prosta 1', postalCode: '00-001', city: 'Warszawa', lat: 52, lng: 21, ...extra });

test('computeEtas: sumuje odcinki i czas pobytu, ETA pierwszego przystanku nie jest w przeszłości', () => {
  const route = {
    lastRoutingAt: ago(30),
    remainingLegs: [{ durationSec: 600 }, { durationSec: 300 }],
    stops: [
      stop({ completedAt: ago(3600) }), // ukończony — pomijany
      stop({ serviceMinutes: 10, plannedArrivalAt: plus(5) }),
      stop({ serviceMinutes: 20, plannedArrivalAt: plus(30) }),
    ],
  };
  const etas = computeEtas(route, NOW);
  assert.equal(etas[0].etaAt, null);
  // baza = 30 s temu; dojazd 600 s → +9,5 min od teraz
  assert.equal(Math.round((etas[1].etaAt - NOW) / 1000), 570);
  // + 10 min pobytu + 300 s dojazdu
  assert.equal(Math.round((etas[2].etaAt - NOW) / 1000), 570 + 600 + 300);
  assert.equal(etas[1].delayMin, 5); // 9,5 min vs plan +5 min = ~+5 (zaokrąglenie 4,5 → 5)
});

test('computeEtas: kierowca na miejscu — pierwszy przystanek trwa do końca pobytu, dalsze liczone od odjazdu', () => {
  const route = {
    lastRoutingAt: ago(10),
    remainingLegs: [{ durationSec: 0 }, { durationSec: 600 }],
    stops: [
      stop({ serviceMinutes: 30, arrivedAt: ago(600) }), // przyjechał 10 min temu, pobyt 30 min
      stop({ serviceMinutes: 15 }),
    ],
  };
  const etas = computeEtas(route, NOW);
  assert.equal(etas[0].etaAt.getTime(), NOW - 600_000);
  // odjazd = 20 min od teraz; + 600 s dojazdu
  assert.equal(Math.round((etas[1].etaAt - NOW) / 1000), 20 * 60 + 600);
});

test('computeEtas: brak świeżych odcinków (stare lub niedopasowana liczba) → bez ETA, ale przyjazd z geofence jest widoczny', () => {
  const stale = {
    lastRoutingAt: new Date(NOW - 11 * 60_000),
    remainingLegs: [{ durationSec: 100 }],
    stops: [stop({ arrivedAt: ago(60), plannedArrivalAt: ago(300) })],
  };
  const e1 = computeEtas(stale, NOW);
  assert.equal(e1[0].etaAt.getTime(), NOW - 60_000);
  assert.equal(e1[0].delayMin, 4); // 4 min po planie

  const mismatch = { lastRoutingAt: ago(5), remainingLegs: [], stops: [stop(), stop()] };
  assert.ok(computeEtas(mismatch, NOW).every((e) => e.etaAt === null));
});

test('nextStop: pierwszy nieukończony przystanek; null gdy wszystko zrobione', () => {
  const route = {
    lastRoutingAt: ago(5),
    remainingLegs: [{ durationSec: 120 }],
    stops: [stop({ completedAt: ago(100), title: 'A' }), stop({ title: 'B' })],
  };
  const next = nextStop(route, NOW);
  assert.equal(next.index, 1);
  assert.equal(next.title, 'B');
  assert.equal(next.address, 'Prosta 1, 00-001 Warszawa');
  assert.ok(next.etaAt > new Date(NOW));
  assert.equal(nextStop({ stops: [stop({ completedAt: ago(1) })] }, NOW), null);
});

test('buildRouteEntry: bierze nowszą pozycję (lokalizator vs telefon), liczy postęp i świeżość', () => {
  const route = {
    _id: 'r1',
    title: 'Trasa 1',
    status: 'w_realizacji',
    currentLocation: { lat: 52, lng: 21, recordedAt: ago(200), receivedAt: ago(195), source: 'phone' },
    stops: [stop({ completedAt: ago(500) }), stop(), stop()],
  };
  const vehicle = {
    _id: 'v1', name: 'Master', plate: 'WX 12345',
    lastPosition: { lat: 52.5, lng: 21.5, ts: ago(20), receivedAt: ago(19), speed: 8, heading: 90 },
  };
  const entry = buildRouteEntry({ route, vehicle, driver: { _id: 'd1', fullName: 'Jan', phone: '500' }, now: NOW });
  assert.equal(entry.position.source, 'device');
  assert.equal(entry.position.lat, 52.5);
  assert.equal(entry.freshness, 'live');
  assert.deepEqual(entry.progress, { done: 1, total: 3 });
  assert.equal(entry.vehicle.plate, 'WX 12345');
  assert.equal(entry.driver.fullName, 'Jan');

  const phoneOnly = buildRouteEntry({ route, vehicle: { ...vehicle, lastPosition: { lat: null } }, now: NOW });
  assert.equal(phoneOnly.position.source, 'phone');
  assert.equal(phoneOnly.freshness, 'stale'); // 200 s > 2 min
});

test('buildRouteEntry: trasa bez żadnej pozycji → freshness none, position null', () => {
  const entry = buildRouteEntry({ route: { _id: 'r', title: 'T', status: 'w_realizacji', stops: [] }, now: NOW });
  assert.equal(entry.position, null);
  assert.equal(entry.freshness, 'none');
});

test('buildDeviceEntry: pojazd z lokalizatorem bez trasy; brak pozycji → null', () => {
  const vehicle = {
    _id: 'v2', name: 'Boxer', plate: 'KR 1',
    lastPosition: { lat: 50, lng: 19, ts: ago(30 * 60), ignition: false },
  };
  const entry = buildDeviceEntry({ vehicle, now: NOW });
  assert.equal(entry.kind, 'vehicle');
  assert.equal(entry.freshness, 'offline');
  assert.equal(entry.position.ignition, false);
  assert.equal(buildDeviceEntry({ vehicle: { _id: 'v', name: 'x', plate: 'y', lastPosition: {} }, now: NOW }), null);
});

test('computeReturnEta: koniec pobytu na ostatnim przystanku + odcinek powrotu', () => {
  const route = {
    returnToBase: true,
    lastRoutingAt: ago(30),
    remainingLegs: [{ durationSec: 600 }],
    remainingReturnLeg: { durationSec: 900, distanceMeters: 10000 },
    stops: [stop({ completedAt: ago(3600) }), stop({ serviceMinutes: 10 })],
  };
  // przyjazd +570 s, pobyt 10 min, powrót 15 min
  assert.equal(Math.round((computeReturnEta(route, NOW) - NOW) / 1000), 570 + 600 + 900);
});

test('computeReturnEta: wszystkie przystanki odhaczone — liczone od ostatniej pozycji', () => {
  const route = {
    returnToBase: true,
    lastRoutingAt: ago(60),
    remainingLegs: [],
    remainingReturnLeg: { durationSec: 900, distanceMeters: 10000 },
    stops: [stop({ completedAt: ago(120) })],
  };
  assert.equal(Math.round((computeReturnEta(route, NOW) - NOW) / 1000), 840);
  assert.equal(buildRouteEntry({ route, now: NOW }).returning, true);
});

test('computeReturnEta: brak powrotu albo nieświeże odcinki = null', () => {
  const stops = [stop({ completedAt: ago(10) })];
  assert.equal(computeReturnEta({ returnToBase: false, stops, remainingReturnLeg: { durationSec: 1 }, lastRoutingAt: ago(5) }, NOW), null);
  assert.equal(computeReturnEta({ returnToBase: true, stops, remainingReturnLeg: { durationSec: 1 }, lastRoutingAt: ago(3600) }, NOW), null);
  assert.equal(computeReturnEta({ returnToBase: true, stops, remainingReturnLeg: null, lastRoutingAt: ago(5) }, NOW), null);
});
