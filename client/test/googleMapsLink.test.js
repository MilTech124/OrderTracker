import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRouteStages, buildRouteUrls, formatAddress, MAX_STOPS_PER_LINK } from '../src/lib/googleMapsLink.js';
import { hasCoords, haversineMeters } from '../src/lib/geo.js';

const stop = (i, extra = {}) => ({ lat: 52 + i * 0.01, lng: 21 + i * 0.01, title: `S${i}`, ...extra });
const stops = (n) => Array.from({ length: n }, (_, i) => stop(i));

test('hasCoords: null/undefined/pusty napis to brak współrzędnych, nie „0,0”', () => {
  assert.equal(hasCoords({ lat: null, lng: null }), false);
  assert.equal(hasCoords({ lat: 52 }), false);
  assert.equal(hasCoords({ lat: '', lng: '' }), false);
  assert.equal(hasCoords({ lat: 0, lng: 0 }), true);
  assert.equal(hasCoords({ lat: '52.1', lng: '21.2' }), true);
  assert.equal(hasCoords(undefined), false);
});

test('link nie zawiera 0,0 dla siedziby bez współrzędnych ani dla przystanku bez współrzędnych', () => {
  const hqWithoutCoords = { name: 'Siedziba firmy', address: '', city: '', lat: null, lng: null };
  const list = [stop(1), { lat: null, lng: null, address: 'Prosta 5', city: 'Łódź', country: 'pl' }, stop(2)];
  const [stage] = buildRouteStages(list, { origin: hqWithoutCoords });
  assert.ok(!stage.url.includes('0%2C0'), stage.url);
  // pusta siedziba nie jest punktem startu — start to pierwszy przystanek, a nie „0,0”
  assert.ok(stage.url.includes(`origin=${encodeURIComponent('52.01,21.01')}`), stage.url);
  assert.ok(stage.url.includes(encodeURIComponent('Prosta 5, Łódź, Polska')));
});

test('siedziba ze współrzędnymi jest początkiem trasy', () => {
  const [stage] = buildRouteStages(stops(3), { origin: { lat: 51.5, lng: 20.5 } });
  assert.ok(stage.url.includes(`origin=${encodeURIComponent('51.5,20.5')}`));
});

test('do 10 punktów = jeden etap; więcej = łańcuch etapów dzielących ostatni punkt', () => {
  assert.equal(buildRouteStages(stops(10)).length, 1);
  const eleven = buildRouteStages(stops(11));
  assert.equal(eleven.length, 2);
  assert.deepEqual([eleven[0].from, eleven[0].to, eleven[1].from, eleven[1].to], [1, 10, 10, 11]);
  assert.equal(buildRouteStages(stops(100)).length, 11);
});

test('wszystkie przystanki trafiają do któregoś etapu — trasa nie jest przycinana do 10', () => {
  const list = stops(37);
  const stages = buildRouteStages(list, { origin: { lat: 51.5, lng: 20.5 } });
  const covered = new Set();
  stages.forEach((s) => s.stops.forEach((x) => covered.add(x.title)));
  assert.equal(covered.size, 37);
  assert.ok(stages.every((s) => s.stops.length <= MAX_STOPS_PER_LINK));
});

test('maxPoints pozwala zmniejszyć etap (np. dla przeglądarek mobilnych)', () => {
  assert.equal(buildRouteStages(stops(10), { maxPoints: 5 }).length, 3);
  assert.equal(buildRouteUrls(stops(5), { maxPoints: 5 }).length, 1);
});

test('puste dane: brak przystanków lub bez lokalizacji → brak etapów', () => {
  assert.deepEqual(buildRouteStages([]), []);
  assert.deepEqual(buildRouteStages([{ lat: null, lng: null }]), []);
});

test('useCurrentLocation pomija origin (Google użyje pozycji urządzenia)', () => {
  const [stage] = buildRouteStages(stops(3), { useCurrentLocation: true });
  assert.ok(!stage.url.includes('origin='));
  assert.ok(stage.url.includes('waypoints='));
});

test('formatAddress składa adres z krajem', () => {
  assert.equal(formatAddress({ address: 'Prosta 1', postalCode: '00-001', city: 'Warszawa', country: 'pl' }), 'Prosta 1, 00-001, Warszawa, Polska');
});

test('haversineMeters: znana odległość i Infinity bez współrzędnych', () => {
  const km = haversineMeters({ lat: 52.2297, lng: 21.0122 }, { lat: 50.0647, lng: 19.945 }) / 1000;
  assert.ok(km > 250 && km < 255);
  assert.equal(haversineMeters({ lat: null, lng: null }, { lat: 1, lng: 1 }), Infinity);
});

test('returnTo: siedziba jest ostatnim punktem linku, ale nie przystankiem', () => {
  const hq = { lat: 51.5, lng: 20.5 };
  const [stage] = buildRouteStages(stops(3), { origin: hq, returnTo: hq });
  assert.ok(stage.url.includes(`destination=${encodeURIComponent('51.5,20.5')}`), stage.url);
  assert.equal(stage.stops.length, 3);
  assert.equal(stage.to, 3);
  assert.equal(stage.returnsToBase, true);
  // ostatni przystanek jest teraz punktem pośrednim
  assert.ok(stage.url.includes(encodeURIComponent('52.02,21.02')));
});

test('returnTo: powrót wlicza się do limitu punktów, ale tylko ostatni etap wraca do siedziby', () => {
  const hq = { lat: 51.5, lng: 20.5 };
  const stages = buildRouteStages(stops(10), { origin: hq, returnTo: hq });
  assert.equal(stages.length, 2); // 10 przystanków + powrót = 11 punktów > limit 10
  assert.equal(stages[0].returnsToBase, false);
  assert.equal(stages[1].returnsToBase, true);
  assert.equal(stages.at(-1).to, 10);
  assert.deepEqual(stages.flatMap((s) => s.stops).length >= 10, true);
  assert.ok(stages[1].url.includes(`destination=${encodeURIComponent('51.5,20.5')}`));
});

test('returnTo bez współrzędnych i adresu jest pomijany', () => {
  const [stage] = buildRouteStages(stops(2), { returnTo: { lat: null, lng: null } });
  assert.equal(stage.returnsToBase, false);
});
