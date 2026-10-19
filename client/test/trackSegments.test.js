import test from 'node:test';
import assert from 'node:assert/strict';
import { trackSegments } from '../src/lib/trackSegments.js';

const T0 = Date.parse('2026-10-07T10:00:00Z');
const p = (lat, lng, sec) => ({ lat, lng, ts: new Date(T0 + sec * 1000).toISOString() });

test('ciągły ślad to jeden odcinek, bez przerw', () => {
  const { segments, gaps } = trackSegments([p(52, 21, 0), p(52.001, 21, 20), p(52.002, 21, 40)]);
  assert.equal(segments.length, 1);
  assert.equal(segments[0].length, 3);
  assert.deepEqual(gaps, []);
});

test('odstęp > 120 s przerywa ślad i zwraca przerwę zamiast linii na skróty', () => {
  const { segments, gaps } = trackSegments([
    p(52, 21, 0), p(52.001, 21, 30),
    p(52.05, 21.05, 600), p(52.051, 21.05, 630), // po 9,5 min bez danych
  ]);
  assert.equal(segments.length, 2);
  assert.deepEqual(segments[0], [[52, 21], [52.001, 21]]);
  assert.deepEqual(segments[1], [[52.05, 21.05], [52.051, 21.05]]);
  assert.deepEqual(gaps, [[[52.001, 21], [52.05, 21.05]]]);
});

test('własny próg przerwy i odporność na braki danych', () => {
  assert.equal(trackSegments([p(52, 21, 0), p(52.001, 21, 50)], 30_000).segments.length, 2);
  const { segments } = trackSegments([null, { lat: null, lng: 21 }, p(52, 21, 0), { lat: 52.1, lng: 21.1 }]);
  assert.equal(segments.length, 1);
  assert.equal(segments[0].length, 2);
  assert.deepEqual(trackSegments(undefined), { segments: [], gaps: [] });
});
