const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseTimestamp, fromGeneric, fromTraccar, parseGenericBody, parseTraccarBody, KNOT_TO_MS,
} = require('../lib/gpsIngest');

// Przykładowy ładunek Traccar (forward.type=json) — pola jak w dokumentacji Traccar.
const traccarSample = {
  position: {
    id: 12345,
    attributes: { batteryLevel: 85, distance: 15.4, motion: true, ignition: true },
    deviceId: 10,
    protocol: 'teltonika',
    serverTime: '2026-10-07T10:00:05.000+00:00',
    deviceTime: '2026-10-07T10:00:00.000+00:00',
    fixTime: '2026-10-07T09:59:58.000+00:00',
    valid: true,
    latitude: 52.2297,
    longitude: 21.0122,
    altitude: 110,
    speed: 20, // węzły
    course: 365, // poza zakresem — normalizacja do 0–360
    accuracy: 0,
  },
  device: { id: 10, name: 'Renault Master', uniqueId: '356307042441013', model: 'FMC920' },
};

test('Traccar: węzły → m/s, kurs, ignition i czas fixu', () => {
  const item = fromTraccar(traccarSample);
  assert.equal(item.deviceId, '356307042441013');
  assert.equal(item.point.lat, 52.2297);
  assert.equal(item.point.lng, 21.0122);
  assert.ok(Math.abs(item.point.speed - 20 * KNOT_TO_MS) < 1e-9);
  assert.equal(item.point.heading, 5);
  assert.equal(item.point.accuracy, null); // 0 = brak informacji
  assert.equal(item.point.ts, Date.parse('2026-10-07T09:59:58.000Z'));
  assert.equal(item.ignition, true);
});

test('Traccar: valid=false (brak fixu GPS) i brak urządzenia są ignorowane, tablica jest obsługiwana', () => {
  assert.equal(fromTraccar({ ...traccarSample, position: { ...traccarSample.position, valid: false } }), null);
  assert.equal(fromTraccar({ position: traccarSample.position, device: {} }), null);
  const { items, invalid } = parseTraccarBody([traccarSample, { position: { valid: false }, device: { uniqueId: 'x' } }]);
  assert.equal(items.length, 1);
  assert.equal(invalid, 1);
});

test('generyczny JSON: prędkość w km/h, różne nazwy pól, czas jako ISO/sekundy/milisekundy', () => {
  const a = fromGeneric({ imei: 123456789012345, lat: 50, lon: 19, speed: 36, bearing: 90, ts: '2026-10-07T10:00:00Z', ignition: false });
  assert.equal(a.deviceId, '123456789012345');
  assert.equal(a.point.lng, 19);
  assert.ok(Math.abs(a.point.speed - 10) < 1e-9); // 36 km/h = 10 m/s
  assert.equal(a.point.heading, 90);
  assert.equal(a.ignition, false);

  const secs = fromGeneric({ deviceId: 'a', lat: 1, lng: 2, ts: 1790000000 });
  const ms = fromGeneric({ deviceId: 'a', lat: 1, lng: 2, ts: 1790000000000 });
  assert.equal(secs.point.ts, ms.point.ts);
  assert.equal(fromGeneric({ deviceId: 'a', lat: 1, lng: 2 }).point.ts, undefined);
});

test('generyczny JSON: wymaga deviceId i współrzędnych, tekstowe liczby są akceptowane', () => {
  assert.equal(fromGeneric({ lat: 1, lng: 2 }), null);
  assert.equal(fromGeneric({ deviceId: 'a', lat: 'x', lng: 2 }), null);
  assert.equal(fromGeneric({ deviceId: 'a', lat: '52.1', lng: '21.2' }).point.lat, 52.1);
  assert.equal(fromGeneric(null), null);
});

test('parseGenericBody: pojedynczy obiekt, tablica i { positions } oraz limit liczby wpisów', () => {
  const one = { deviceId: 'a', lat: 1, lng: 2 };
  assert.equal(parseGenericBody(one).items.length, 1);
  assert.equal(parseGenericBody([one, one]).items.length, 2);
  assert.equal(parseGenericBody({ positions: [one, { nonsense: true }] }).invalid, 1);
  assert.equal(parseGenericBody(Array.from({ length: 500 }, () => one)).items.length, 200);
  assert.deepEqual(parseGenericBody(undefined).items, []);
});

test('parseTimestamp: nieprawidłowe wartości → undefined', () => {
  assert.equal(parseTimestamp('nie-data'), undefined);
  assert.equal(parseTimestamp(null), undefined);
  assert.equal(parseTimestamp(0), undefined);
  assert.equal(parseTimestamp('2026-10-07T10:00:00Z'), Date.parse('2026-10-07T10:00:00Z'));
});
