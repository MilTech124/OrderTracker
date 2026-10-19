const test = require('node:test');
const assert = require('node:assert/strict');
const { haversineMeters, isCoord, simplifyPath } = require('../lib/geometry');

test('haversineMeters: znana odległość Warszawa–Kraków ≈ 252 km', () => {
  const km = haversineMeters({ lat: 52.2297, lng: 21.0122 }, { lat: 50.0647, lng: 19.945 }) / 1000;
  assert.ok(km > 250 && km < 255, `km=${km}`);
});

test('haversineMeters zwraca 0 bez współrzędnych (a nie dystans do 0,0)', () => {
  assert.equal(haversineMeters({ lat: null, lng: null }, { lat: 52, lng: 21 }), 0);
  assert.equal(haversineMeters(undefined, { lat: 52, lng: 21 }), 0);
});

test('isCoord odrzuca null i napisy (Number(null) === 0 był źródłem błędu 0,0)', () => {
  assert.equal(isCoord({ lat: null, lng: 21 }), false);
  assert.equal(isCoord({ lat: '52', lng: 21 }), false);
  assert.equal(isCoord({ lat: 0, lng: 0 }), true);
});

test('simplifyPath: współliniowe punkty zostają zredukowane do końców', () => {
  const line = Array.from({ length: 50 }, (_, i) => [21 + i * 0.0001, 52 + i * 0.0001]);
  const out = simplifyPath(line, 5);
  assert.deepEqual(out, [line[0], line[49]]);
});

test('simplifyPath: zachowuje zakręt', () => {
  const path = [[21, 52], [21.001, 52], [21.002, 52], [21.002, 52.001], [21.002, 52.002]];
  const out = simplifyPath(path, 5);
  assert.deepEqual(out, [[21, 52], [21.002, 52], [21.002, 52.002]]);
});

test('simplifyPath: tolerancja 0 i krótkie linie zwracają kopię', () => {
  const path = [[1, 1], [2, 2], [3, 1]];
  assert.deepEqual(simplifyPath(path, 0), path);
  assert.notEqual(simplifyPath(path, 0), path);
  assert.deepEqual(simplifyPath([[1, 1]], 5), [[1, 1]]);
  assert.deepEqual(simplifyPath(undefined, 5), []);
});

test('simplifyPath: bardzo długa trasa (60 tys. punktów) liczy się szybko i bez rekurencji', () => {
  const n = 60000;
  const path = Array.from({ length: n }, (_, i) => [
    21 + i * 0.00002,
    52 + Math.sin(i / 300) * 0.01,
  ]);
  const t = Date.now();
  const out = simplifyPath(path, 5);
  assert.ok(Date.now() - t < 2000, 'zbyt wolno');
  assert.ok(out.length < n / 5, `za mało uproszczeń: ${out.length}`);
  assert.deepEqual(out[0], path[0]);
  assert.deepEqual(out[out.length - 1], path[n - 1]);
});
