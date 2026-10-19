import test from 'node:test';
import assert from 'node:assert/strict';
import { stopNavUrl, navAppsFor, followingTarget, isNavApp } from '../src/lib/navigation.js';
import { formatAddress, hasAddress } from '../src/lib/address.js';
import { deriveBanner, deriveTrackingState } from '../src/tracking/bannerModel.js';
import { isPremium } from '../src/lib/plan.js';
import { plural } from '../src/lib/pl.js';
import { formatDistance, formatDuration } from '../src/lib/format.js';

const stop = (o = {}) => ({ title: 'A', address: 'Marszałkowska 1', postalCode: '00-001', city: 'Warszawa', country: 'pl', lat: 52.2, lng: 21, completedAt: null, ...o });

test('stopNavUrl: Google, Waze i Apple Maps z współrzędnymi, a bez nich z adresem', () => {
  assert.equal(
    stopNavUrl(stop(), 'google'),
    'https://www.google.com/maps/dir/?api=1&travelmode=driving&dir_action=navigate&destination=52.2%2C21',
  );
  assert.equal(stopNavUrl(stop(), 'waze'), 'https://waze.com/ul?ll=52.2,21&navigate=yes');
  assert.equal(stopNavUrl(stop(), 'apple'), 'https://maps.apple.com/?daddr=52.2%2C21&dirflg=d');
  const noCoords = stop({ lat: null, lng: null });
  assert.match(stopNavUrl(noCoords, 'waze'), /^https:\/\/waze\.com\/ul\?q=Marsza%C5%82kowska/);
  assert.match(stopNavUrl(noCoords, 'google'), /destination=Marsza%C5%82kowska/);
  assert.equal(stopNavUrl({ title: 'bez celu', country: 'pl' }, 'google'), null);
});

test('Apple Maps tylko na iOS', () => {
  assert.deepEqual(navAppsFor('android').map((a) => a.id), ['google', 'waze']);
  assert.deepEqual(navAppsFor('ios').map((a) => a.id), ['google', 'waze', 'apple']);
  assert.equal(isNavApp('apple', 'android'), false);
});

test('followingTarget: następny nieukończony z celem, na końcu siedziba, inaczej null', () => {
  const stops = [stop({ title: '1' }), stop({ title: '2', completedAt: 'T' }), stop({ title: '3', lat: 53, lng: 22 })];
  const base = { name: 'Siedziba', lat: 52, lng: 20 };
  assert.equal(followingTarget(stops, 0, base).target.title, '3', 'pomija ukończony');
  const last = followingTarget(stops, 2, base);
  assert.equal(last.isBase, true);
  assert.equal(followingTarget(stops, 2, null), null);
  assert.equal(followingTarget(stops, -1, base), null);
});

test('formatAddress i hasAddress: sam kraj to nie adres', () => {
  assert.equal(formatAddress(stop()), 'Marszałkowska 1, 00-001, Warszawa, Polska');
  assert.equal(hasAddress({ country: 'pl' }), false);
  assert.equal(hasAddress({ city: 'Łódź' }), true);
});

test('isPremium: brak planu = pełny dostęp, basic = nie', () => {
  assert.equal(isPremium(null), true);
  assert.equal(isPremium('premium'), true);
  assert.equal(isPremium('basic'), false);
});

test('formatery po polsku', () => {
  assert.equal(plural(2, 'trasę', 'trasy', 'tras'), 'trasy');
  assert.equal(plural(5, 'trasę', 'trasy', 'tras'), 'tras');
  assert.equal(formatDistance(850), '850 m');
  assert.equal(formatDuration(9300), '2 h 35 min');
});

// ── pasek stanu śledzenia ────────────────────────────────────────────────────

const NOW = 10_000_000;
const session = (o = {}) => ({
  routeId: 'r1', startedAt: NOW - 5_000, paused: null, lastError: null, lastFix: { lat: 52, lng: 21, accuracy: 10 },
  lastFixAt: NOW - 1_000, lastSentAt: NOW - 2_000, ...o,
});
const banner = (s, env = {}, opts = { premium: true, routeActive: true }) =>
  deriveBanner(deriveTrackingState(s, { now: NOW, taskRunning: true, permission: 'granted', ...env }), opts);

test('banner: plan basic nie pokazuje paska śledzenia', () => {
  assert.equal(banner(session(), {}, { premium: false, routeActive: true }), null);
});

test('banner: aktywne śledzenie, brak GPS, słaby sygnał, szukanie', () => {
  assert.equal(banner(session()).tone, 'ok');
  assert.equal(banner(session()).title, 'Śledzenie aktywne');
  const lost = banner(session({ lastFixAt: NOW - 60_000 }));
  assert.equal(lost.tone, 'bad');
  assert.equal(lost.title, 'Brak sygnału GPS');
  assert.equal(lost.hint.action.type, 'battery');
  assert.equal(banner(session({ lastFix: { accuracy: 400 } })).title, 'Słaby sygnał GPS (±400 m)');
  assert.equal(banner(session({ lastFix: null, lastFixAt: null })).title, 'Szukam sygnału GPS…');
});

test('banner: pauzy (premium, trasa zamknięta, sesja, limit) i brak działającej usługi', () => {
  assert.equal(banner(session({ paused: 'premium' })).title, 'Śledzenie wyłączone');
  assert.equal(banner(session({ paused: 'route-closed' })).tone, 'neutral');
  assert.equal(banner(session({ paused: 'auth' })).action.type, 'login');
  assert.equal(banner(session({ paused: 'timeout' })).title, 'Śledzenie zatrzymane');
  const stopped = banner(session(), { taskRunning: false });
  assert.equal(stopped.title, 'Śledzenie GPS nie działa');
  assert.equal(stopped.action.type, 'start');
  assert.equal(banner(null, { taskRunning: false }, { premium: true, routeActive: false }), null);
});

test('banner: uprawnienia i sieć', () => {
  assert.equal(banner(session(), { permission: 'denied' }).action.type, 'settings');
  assert.equal(banner(session(), { permission: 'foreground-only' }).title, 'Śledzenie tylko przy włączonej aplikacji');
  const offline = banner(session({ lastError: 'offline' }), { queued: 7, online: false });
  assert.equal(offline.tone, 'warn');
  assert.match(offline.title, /\(7\)/);
});
