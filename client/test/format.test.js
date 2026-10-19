import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDistance, formatDuration, formatMinutes, formatClock, formatDelay, relativeTime,
} from '../src/lib/format.js';
import { plural } from '../src/lib/pl.js';

test('formatDistance', () => {
  assert.equal(formatDistance(850), '850 m');
  assert.equal(formatDistance(9800), '9,8 km');
  assert.equal(formatDistance(124300), '124 km');
  assert.equal(formatDistance(null), '—');
  assert.equal(formatDistance(undefined), '—');
});

test('formatDuration i formatMinutes', () => {
  assert.equal(formatDuration(0), '0 min');
  assert.equal(formatDuration(90), '2 min');
  assert.equal(formatDuration(9300), '2 h 35 min');
  assert.equal(formatDuration(7200), '2 h');
  assert.equal(formatDuration(null), '—');
  assert.equal(formatMinutes(90), '1 h 30 min');
  assert.equal(formatMinutes(15), '15 min');
});

test('formatClock zwraca HH:MM i kreskę dla pustych/nieprawidłowych wartości', () => {
  assert.match(formatClock('2026-10-07T08:05:00'), /^08:05$/);
  assert.equal(formatClock(null), '—');
  assert.equal(formatClock('nie-data'), '—');
});

test('formatDelay: tolerancja ±2 min, znak i godziny', () => {
  assert.equal(formatDelay(0), 'zgodnie z planem');
  assert.equal(formatDelay(2), 'zgodnie z planem');
  assert.equal(formatDelay(12), '+12 min');
  assert.equal(formatDelay(-7), '−7 min');
  assert.equal(formatDelay(75), '+1 h 15 min');
  assert.equal(formatDelay(null), '');
});

test('relativeTime', () => {
  const now = Date.parse('2026-10-07T10:00:00Z');
  assert.equal(relativeTime(null, now), 'nigdy');
  assert.equal(relativeTime(now - 10_000, now), 'przed chwilą');
  assert.equal(relativeTime(now - 5 * 60_000, now), '5 min temu');
  assert.equal(relativeTime(now - 3 * 3_600_000, now), '3 godz. temu');
});

test('plural: poprawna odmiana także dla 22–24 (wcześniej błędnie „przystanków”)', () => {
  const w = (n) => plural(n, 'przystanek', 'przystanki', 'przystanków');
  assert.equal(w(1), 'przystanek');
  assert.equal(w(2), 'przystanki');
  assert.equal(w(5), 'przystanków');
  assert.equal(w(12), 'przystanków');
  assert.equal(w(22), 'przystanki');
  assert.equal(w(25), 'przystanków');
});
