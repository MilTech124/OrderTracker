const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizePoints, planPositionUpdate, TRACK_MAX, MAX_BATCH } = require('../lib/positionUpdate');
const { detectArrivals, arrivalRadius } = require('../lib/geofence');

const NOW = Date.parse('2026-10-07T10:00:00.000Z');
const at = (sec) => NOW + sec * 1000;
// ~111 m na 0.001° szerokości
const pt = (lat, lng, sec, extra = {}) => ({ lat, lng, ts: at(sec), ...extra });

test('normalizePoints: odrzuca złe współrzędne i dokładność, sortuje i usuwa duplikaty', () => {
  const { points, rejected } = normalizePoints([
    pt(52.001, 21, 30),
    pt(52, 21, 0),
    pt(52, 21, 0), // duplikat
    { lat: 'x', lng: 21 },
    { lat: 52, lng: 181 },
    pt(52, 21, 10, { accuracy: 5000 }),
    null,
  ], NOW + 60_000);
  assert.deepEqual(points.map((p) => p.ts), [at(0), at(30)]);
  assert.deepEqual(rejected.map((r) => r.reason).sort(), ['accuracy', 'coordinates', 'coordinates', 'invalid']);
});

test('normalizePoints: czas z przyszłości zastępowany czasem serwera, zbyt stare punkty odrzucane', () => {
  const now = NOW;
  const { points, rejected } = normalizePoints([
    { lat: 52, lng: 21, ts: new Date(now + 3_600_000).toISOString() },
    { lat: 52, lng: 21, ts: now - 7 * 3_600_000 },
    { lat: 52.1, lng: 21, recordedAt: new Date(now - 1000).toISOString() }, // starsze pole recordedAt
  ], now);
  assert.equal(points.length, 2);
  assert.equal(points[1].ts, now); // przyszłość → teraz
  assert.equal(rejected[0].reason, 'too_old');
});

test('normalizePoints: paczka ograniczona do MAX_BATCH', () => {
  const raw = Array.from({ length: MAX_BATCH + 20 }, (_, i) => pt(52 + i * 0.0001, 21, i));
  assert.equal(normalizePoints(raw, NOW + 3_600_000).points.length, MAX_BATCH);
});

test('planPositionUpdate: pierwsza pozycja ustawia currentLocation i ślad, bez dystansu', () => {
  const { points } = normalizePoints([pt(52, 21, 0, { speed: 10, heading: 90, accuracy: 8 })], NOW);
  const r = planPositionUpdate({ route: { stops: [] }, points, now: NOW, source: 'phone' });
  assert.equal(r.accepted, 1);
  assert.equal(r.update.$set.currentLocation.source, 'phone');
  assert.equal(r.update.$set.currentLocation.heading, 90);
  assert.equal(r.update.$set.lastPositionAt.getTime(), NOW);
  assert.equal(r.update.$inc, undefined);
  assert.equal(r.update.$push.track.$slice, -TRACK_MAX);
  assert.equal(r.update.$push.track.$each.length, 1);
});

test('planPositionUpdate: dystans i ślad liczone między kolejnymi punktami paczki', () => {
  const { points } = normalizePoints([
    pt(52.0, 21, 0), pt(52.001, 21, 10), pt(52.002, 21, 20),
  ], NOW + 60_000);
  const r = planPositionUpdate({ route: { stops: [] }, points, now: NOW + 60_000 });
  // 2 × ≈111 m
  assert.ok(r.distanceAdded > 215 && r.distanceAdded < 230, `dystans ${r.distanceAdded}`);
  assert.equal(r.update.$inc.distanceTraveledMeters, Math.round(r.distanceAdded));
  assert.equal(r.update.$push.track.$each.length, 3);
  assert.equal(r.update.$set.currentLocation.lat, 52.002);
});

test('planPositionUpdate: szum GPS (<5 m) i teleportacja (>70 m/s) nie zwiększają dystansu', () => {
  const route = { stops: [], currentLocation: { lat: 52, lng: 21, recordedAt: new Date(at(0)), accuracy: 10 } };
  const jitter = normalizePoints([pt(52.00002, 21, 10)], NOW + 60_000);
  assert.equal(planPositionUpdate({ route, points: jitter.points, now: NOW + 60_000 }).distanceAdded, 0);
  const jump = normalizePoints([pt(53, 21, 5)], NOW + 60_000); // 111 km w 5 s
  const r = planPositionUpdate({ route, points: jump.points, now: NOW + 60_000 });
  assert.equal(r.distanceAdded, 0);
  assert.equal(r.update.$set.currentLocation.lat, 53); // pozycja i tak jest aktualizowana
});

test('planPositionUpdate: punkty starsze niż bieżąca pozycja nie cofają jej', () => {
  const route = { stops: [], currentLocation: { lat: 52.01, lng: 21, recordedAt: new Date(at(100)) } };
  const { points } = normalizePoints([pt(52, 21, 50), pt(52.0, 21, 100)], NOW + 200_000);
  const r = planPositionUpdate({ route, points, now: NOW + 200_000 });
  assert.equal(r.accepted, 0);
  assert.equal(r.stale, 2);
  assert.equal(r.update, null);
});

test('planPositionUpdate: kolejka offline (starsze punkty, nowsze niż ostatnia pozycja serwera) trafia do śladu w kolejności', () => {
  const route = { stops: [], currentLocation: { lat: 52, lng: 21, recordedAt: new Date(at(0)) } };
  const { points } = normalizePoints([pt(52.003, 21, 90), pt(52.001, 21, 30), pt(52.002, 21, 60)], NOW + 300_000);
  const r = planPositionUpdate({ route, points, now: NOW + 300_000 });
  assert.deepEqual(r.update.$push.track.$each.map((p) => p.lat), [52.001, 52.002, 52.003]);
  assert.equal(r.update.$set.currentLocation.lat, 52.003);
  assert.equal(r.update.$set.currentLocation.recordedAt.getTime(), at(90));
});

test('geofence: dwa fixy ≥15 s w promieniu nieukończonego przystanku → przyjazd (czas wcześniejszego fixu)', () => {
  const stops = [
    { lat: 52.0, lng: 21.0, completedAt: new Date() }, // ukończony — pomijany
    { lat: 52.01, lng: 21.0 },
    { lat: 52.02, lng: 21.0 },
  ];
  const fixes = [
    { lat: 52.0099, lng: 21.0, ts: at(0), accuracy: 10, speed: 0.5 },
    { lat: 52.0100, lng: 21.0, ts: at(20), accuracy: 10, speed: 0 },
  ];
  const arrivals = detectArrivals({ stops, fixes });
  assert.equal(arrivals.length, 1);
  assert.equal(arrivals[0].index, 1);
  assert.equal(arrivals[0].at.getTime(), at(0));
});

test('geofence: przejazd obok (szybko) i pojedynczy fix nie są przyjazdem', () => {
  const stops = [{ lat: 52.01, lng: 21.0 }];
  const driveBy = [
    { lat: 52.0099, lng: 21.0, ts: at(0), accuracy: 10, speed: 12 },
    { lat: 52.0101, lng: 21.0, ts: at(20), accuracy: 10, speed: 12 },
  ];
  assert.equal(detectArrivals({ stops, fixes: driveBy }).length, 0);
  assert.equal(detectArrivals({ stops, fixes: [driveBy[0]] }).length, 0);
  const tooQuick = [
    { lat: 52.0099, lng: 21.0, ts: at(0), accuracy: 10, speed: 0 },
    { lat: 52.01, lng: 21.0, ts: at(5), accuracy: 10, speed: 0 },
  ];
  assert.equal(detectArrivals({ stops, fixes: tooQuick }).length, 0, 'odstęp < 15 s');
});

test('geofence: poprzednia pozycja z serwera (prev) liczy się jako pierwszy fix; przystanek z arrivedAt jest pomijany', () => {
  const stops = [{ lat: 52.01, lng: 21.0 }, { lat: 52.01, lng: 21.0, arrivedAt: new Date() }];
  const prev = { lat: 52.0099, lng: 21.0, ts: at(0), accuracy: 10, speed: 0 };
  const fixes = [{ lat: 52.0100, lng: 21.0, ts: at(30), accuracy: 10, speed: 0 }];
  const arrivals = detectArrivals({ stops, fixes, prev });
  assert.deepEqual(arrivals.map((a) => a.index), [0]);
});

test('geofence: promień rośnie z niedokładnością GPS, ale ma górną granicę', () => {
  assert.equal(arrivalRadius(10), 75);
  assert.equal(arrivalRadius(100), 150);
  assert.equal(arrivalRadius(900), 200);
  assert.equal(arrivalRadius(null), 75);
});

test('planPositionUpdate zwraca przyjazdy z geofence dla paczki', () => {
  const route = { stops: [{ lat: 52.01, lng: 21.0 }] };
  const { points } = normalizePoints([
    pt(52.0099, 21.0, 0, { speed: 0, accuracy: 10 }),
    pt(52.01, 21.0, 25, { speed: 0, accuracy: 10 }),
  ], NOW + 60_000);
  const r = planPositionUpdate({ route, points, now: NOW + 60_000 });
  assert.deepEqual(r.arrivals.map((a) => a.index), [0]);
});
