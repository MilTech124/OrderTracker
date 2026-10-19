import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseHHMM, roundUpMinutes, defaultDepartAt, workdayOverflowMin, toDateTimeLocal, fromDateTimeLocal,
  serviceOverridesPayload, planKey,
} from '../src/lib/planning.js';
import { stopNavUrl, NAV_APPS, getNavApp } from '../src/lib/navigation.js';

const local = (y, mo, d, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi, 0, 0);

test('parseHHMM: poprawne i błędne wartości', () => {
  assert.deepEqual(parseHHMM('07:45'), { h: 7, m: 45 });
  assert.deepEqual(parseHHMM('25:00'), { h: 8, m: 0 });
  assert.deepEqual(parseHHMM(undefined), { h: 8, m: 0 });
});

test('roundUpMinutes zaokrągla w górę do 5 minut', () => {
  assert.equal(roundUpMinutes(local(2026, 10, 7, 9, 3)).getMinutes(), 5);
  assert.equal(roundUpMinutes(local(2026, 10, 7, 9, 10)).getMinutes(), 10);
  const wrap = roundUpMinutes(local(2026, 10, 7, 9, 58));
  assert.equal(wrap.getHours(), 10);
  assert.equal(wrap.getMinutes(), 0);
});

test('defaultDepartAt: początek dnia pracy; dziś po tej godzinie → teraz zaokrąglone', () => {
  const planning = { workdayStart: '08:00' };
  const tomorrow = defaultDepartAt(planning, { date: '2026-10-08', now: local(2026, 10, 7, 14, 0) });
  assert.deepEqual([tomorrow.getDate(), tomorrow.getHours(), tomorrow.getMinutes()], [8, 8, 0]);

  const later = defaultDepartAt(planning, { now: local(2026, 10, 7, 6, 30) });
  assert.deepEqual([later.getHours(), later.getMinutes()], [8, 0]);

  const afterStart = defaultDepartAt(planning, { now: local(2026, 10, 7, 9, 12) });
  assert.deepEqual([afterStart.getHours(), afterStart.getMinutes()], [9, 15]);

  const todayByDate = defaultDepartAt(planning, { date: '2026-10-07', now: local(2026, 10, 7, 9, 12) });
  assert.deepEqual([todayByDate.getHours(), todayByDate.getMinutes()], [9, 15]);
});

test('workdayOverflowMin: mieści się = 0, inaczej liczba minut ponad koniec dnia', () => {
  const depart = local(2026, 10, 7, 8, 0);
  assert.equal(workdayOverflowMin(depart, local(2026, 10, 7, 15, 59), '16:00'), 0);
  assert.equal(workdayOverflowMin(depart, local(2026, 10, 7, 17, 20), '16:00'), 80);
  assert.equal(workdayOverflowMin(depart, null, '16:00'), 0);
});

test('toDateTimeLocal / fromDateTimeLocal są odwrotne', () => {
  const d = local(2026, 10, 7, 8, 5);
  const text = toDateTimeLocal(d);
  assert.equal(text, '2026-10-07T08:05');
  assert.equal(fromDateTimeLocal(text).getTime(), d.getTime());
  assert.equal(fromDateTimeLocal(''), null);
  assert.equal(toDateTimeLocal('nie-data'), '');
});

test('planKey zmienia się przy zmianie wejść planu, nie przy kolejności kluczy nadpisań', () => {
  const base = { orderIds: ['a', 'b'], returnToBase: false, departAt: local(2026, 10, 7, 8), overrides: { a: 30 } };
  assert.equal(planKey(base), planKey({ ...base }));
  assert.notEqual(planKey(base), planKey({ ...base, orderIds: ['b', 'a'] }));
  assert.notEqual(planKey(base), planKey({ ...base, returnToBase: true }));
  assert.notEqual(planKey(base), planKey({ ...base, overrides: { a: 45 } }));
  assert.deepEqual(serviceOverridesPayload({ a: 10, b: NaN, c: undefined }), { a: 10 });
});

test('stopNavUrl: współrzędne mają pierwszeństwo, a każda aplikacja dostaje swój format', () => {
  const stop = { lat: 52.1, lng: 21.2, address: 'Prosta 1', city: 'Warszawa' };
  assert.match(stopNavUrl(stop, 'google'), /destination=52\.1%2C21\.2/);
  assert.match(stopNavUrl(stop, 'google'), /dir_action=navigate/);
  assert.equal(stopNavUrl(stop, 'waze'), 'https://waze.com/ul?ll=52.1,21.2&navigate=yes');
  assert.match(stopNavUrl(stop, 'apple'), /^https:\/\/maps\.apple\.com\/\?daddr=52\.1%2C21\.2/);
  const byAddress = { lat: null, lng: null, address: 'Prosta 1', city: 'Warszawa', country: 'pl' };
  assert.match(stopNavUrl(byAddress, 'google'), /Prosta%201/);
  assert.match(stopNavUrl(byAddress, 'waze'), /q=Prosta/);
  assert.equal(stopNavUrl({ lat: null, lng: null }, 'google'), null);
  assert.equal(NAV_APPS.length, 3);
  assert.equal(getNavApp(), 'google'); // bez localStorage (Node) → domyślnie Google
});
