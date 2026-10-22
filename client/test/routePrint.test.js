import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRoutePrintModel, buildPrintStages, stageLabel, formatMoney } from '../src/lib/routePrint.js';

const stop = (n, extra = {}) => ({
  orderId: `o${n}`,
  title: `Dostawa ${n}`,
  firstName: 'Anna',
  lastName: `Nowak${n}`,
  phone: '+48 600 000 00' + n,
  address: `ul. Testowa ${n}`,
  postalCode: '30-001',
  city: 'Kraków',
  country: 'pl',
  lat: 50 + n / 100,
  lng: 19 + n / 100,
  ...extra,
});

const base = {
  title: 'test21',
  plannedDate: '2026-10-22T00:00:00.000Z',
  vehicle: { name: 'Mercedes Sprinter', plate: 'WA 67890' },
  driver: { fullName: 'Adam Miauczynski', phone: '+48 500 100 200' },
  startPoint: { name: 'Baza', address: 'ul. Bazowa 1', city: 'Kraków', lat: 50, lng: 19 },
  returnToBase: true,
  routeDistanceMeters: 1575000,
  routeDurationSec: 21 * 3600 + 33 * 60,
  routeServiceSec: 75 * 60,
  totalAmount: 3476,
  stops: [stop(1, { amount: 120.5, notes: ' Kod do bramy 1234 ', serviceMinutes: 15 }), stop(2)],
};

test('model: numeruje przystanki od 1 i zachowuje kolejność', () => {
  const m = buildRoutePrintModel(base);
  assert.deepEqual(m.stops.map((s) => s.number), [1, 2]);
  assert.equal(m.stops[0].title, 'Dostawa 1');
  assert.equal(m.stops[0].name, 'Anna Nowak1');
  assert.match(m.stops[0].address, /ul\. Testowa 1, 30-001, Kraków/);
});

test('model: uwagi są przycięte, a brak uwag daje pusty tekst (arkusz dorysuje linie)', () => {
  const m = buildRoutePrintModel(base);
  assert.equal(m.stops[0].notes, 'Kod do bramy 1234');
  assert.equal(m.stops[1].notes, '');
});

test('model: kwota tylko dla dodatnich wartości, czas na miejscu gdy podany', () => {
  const m = buildRoutePrintModel(base);
  assert.equal(m.stops[0].amount, formatMoney(120.5));
  assert.equal(m.stops[1].amount, '');
  assert.equal(m.stops[0].serviceTime, '15 min');
  assert.equal(m.stops[1].serviceTime, '');
  assert.equal(m.totalAmount, formatMoney(3476));
});

test('model: podsumowanie liczy razem = jazda + na miejscu i pomija brakujące dane', () => {
  const m = buildRoutePrintModel(base);
  assert.deepEqual(m.stats.map((s) => s.label), ['Dystans', 'Jazda', 'Na miejscu', 'Razem']);
  assert.equal(m.stats[3].value, '22 h 48 min');
  const old = buildRoutePrintModel({ ...base, routeDistanceMeters: null, routeDurationSec: null, routeServiceSec: null });
  assert.deepEqual(old.stats, []);
});

test('model: wiersz powrotu tylko przy returnToBase i znanej siedzibie', () => {
  assert.equal(buildRoutePrintModel(base).returnRow.name, 'Baza');
  assert.equal(buildRoutePrintModel({ ...base, returnToBase: false }).returnRow, null);
  assert.equal(buildRoutePrintModel({ ...base, startPoint: null }).returnRow, null);
  assert.equal(buildRoutePrintModel(base).endLabel, 'Powrót ok.');
  assert.equal(buildRoutePrintModel({ ...base, returnToBase: false }).endLabel, 'Koniec ok.');
});

test('model: pusta trasa nie rzuca wyjątku', () => {
  const m = buildRoutePrintModel({ title: 'x', stops: [] });
  assert.deepEqual(m.stops, []);
  assert.equal(m.vehicle, null);
  assert.equal(m.driver, null);
});

test('etapy QR: trasa z 9 przystankami i powrotem dzieli się według limitu mobilnego', () => {
  const route = { ...base, stops: Array.from({ length: 9 }, (_, i) => stop(i + 1)) };
  const stages = buildPrintStages(route);
  assert.ok(stages.length > 1);
  assert.equal(stages[0].from, 1);
  assert.equal(stages[stages.length - 1].to, 9);
  assert.equal(stages[stages.length - 1].returnsToBase, true);
  for (const s of stages) assert.match(s.url, /^https:\/\/www\.google\.com\/maps\/dir\//);
});

test('etapy QR: krótka trasa to jeden etap, a etykieta opisuje zakres', () => {
  const stages = buildPrintStages({ ...base, returnToBase: false });
  assert.equal(stages.length, 1);
  assert.equal(stageLabel(stages[0], 0), 'Etap 1: przystanki 1–2');
  assert.equal(stageLabel({ from: 3, to: 3, returnsToBase: true }, 1), 'Etap 2: przystanek 3 + powrót');
});
