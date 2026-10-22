import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRoutePrintModel, buildPrintQr, qrCaption, formatMoney, stopHeading, printAddress,
} from '../src/lib/routePrint.js';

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
  plannedStartAt: '2026-10-22T11:35:00',
  stops: [stop(1, { amount: 120.5, notes: ' Kod do bramy 1234 ' }), stop(2)],
};

test('model: numeruje przystanki od 1 i zachowuje kolejność', () => {
  const m = buildRoutePrintModel(base);
  assert.deepEqual(m.stops.map((s) => s.number), [1, 2]);
  assert.equal(m.stops[0].heading, 'Dostawa 1 — Anna Nowak1');
  assert.equal(m.stops[0].address, 'ul. Testowa 1, 30-001 Kraków');
});

test('model: bez godzin planowanych i czasu na miejscu przy przystankach', () => {
  const m = buildRoutePrintModel({ ...base, stops: [stop(1, { plannedArrivalAt: '2026-10-22T13:12:00', serviceMinutes: 15 })] });
  assert.deepEqual(Object.keys(m.stops[0]).sort(), ['address', 'amount', 'heading', 'notes', 'number', 'phone']);
  assert.equal('departure' in m, false);
  assert.equal('arrival' in m.returnRow, false);
});

test('stopHeading: zwija powtórzony człon tytułu i nie dubluje odbiorcy', () => {
  const real = { title: 'Dostawa Zakopane — Paweł Kamiński — Paweł Kamiński', firstName: 'Paweł', lastName: 'Kamiński' };
  assert.equal(stopHeading(real), 'Dostawa Zakopane — Paweł Kamiński');
  assert.equal(stopHeading({ title: 'Montaż', firstName: 'Jan', lastName: 'Kot' }), 'Montaż — Jan Kot');
  assert.equal(stopHeading({ title: '', firstName: 'Jan', lastName: 'Kot' }), 'Jan Kot');
  assert.equal(stopHeading({ title: 'Montaż' }), 'Montaż');
});

test('printAddress: pomija domyślny kraj, dopisuje obcy', () => {
  assert.equal(printAddress({ address: 'ul. A 1', postalCode: '34-500', city: 'Zakopane', country: 'pl' }), 'ul. A 1, 34-500 Zakopane');
  assert.match(printAddress({ address: 'Str. 2', postalCode: '10115', city: 'Berlin', country: 'de' }), /Berlin, /);
});

test('model: uwagi są przycięte, a brak uwag daje pusty tekst (arkusz dorysuje linie)', () => {
  const m = buildRoutePrintModel(base);
  assert.equal(m.stops[0].notes, 'Kod do bramy 1234');
  assert.equal(m.stops[1].notes, '');
});

test('model: kwota tylko dla dodatnich wartości', () => {
  const m = buildRoutePrintModel(base);
  assert.equal(m.stops[0].amount, formatMoney(120.5));
  assert.equal(m.stops[1].amount, '');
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
});

test('model: pusta trasa nie rzuca wyjątku', () => {
  const m = buildRoutePrintModel({ title: 'x', stops: [] });
  assert.deepEqual(m.stops, []);
  assert.equal(m.vehicle, null);
  assert.equal(m.driver, null);
});

test('QR: krótka trasa to jeden pełny link, bez adnotacji o zakresie', () => {
  const qr = buildPrintQr(base);
  assert.match(qr.url, /^https:\/\/www\.google\.com\/maps\/dir\//);
  assert.equal(qr.partial, false);
  assert.equal(qrCaption(qr), 'Nawigacja — Google Maps');
});

test('QR: długa trasa daje jeden kod na pierwsze przystanki i mówi, które', () => {
  const route = { ...base, stops: Array.from({ length: 14 }, (_, i) => stop(i + 1)) };
  const qr = buildPrintQr(route);
  assert.equal(qr.partial, true);
  assert.equal(qr.from, 1);
  assert.equal(qr.to, 10);
  assert.equal(qrCaption(qr), 'Nawigacja — przystanki 1–10');
});

test('QR: brak przystanków z adresem to brak kodu', () => {
  assert.equal(buildPrintQr({ ...base, stops: [] }), null);
});
