import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveBanner } from '../src/lib/tracking/bannerModel.js';

const base = {
  active: true, paused: null, permission: 'granted', gps: 'ok', queued: 0, online: true, error: '',
  wakeLock: 'on', lastFix: { accuracy: 8 }, lastSentAt: Date.parse('2026-10-07T10:05:00'), resumedAfterMs: null,
};
const banner = (patch, ctx = { premium: true, routeActive: true }) => deriveBanner({ ...base, ...patch }, ctx);

test('plan basic: brak paska (osobny panel Premium)', () => {
  assert.equal(banner({}, { premium: false, routeActive: true }), null);
});

test('wszystko w porządku: zielony pasek z godziną ostatniej wysyłki', () => {
  const b = banner({});
  assert.equal(b.tone, 'ok');
  assert.match(b.detail, /wysłano 10:05/);
  assert.equal(b.hint, null);
});

test('trasa w realizacji, ale śledzenie nie działa: komunikat z przyciskiem wznowienia', () => {
  const b = banner({ active: false, gps: 'idle' });
  assert.equal(b.tone, 'wait');
  assert.equal(b.action.type, 'start');
  assert.equal(banner({ active: false }, { premium: true, routeActive: false }), null, 'bez aktywnej trasy brak paska');
});

test('odmowa zgody, brak GPS i utrata sygnału to czerwone komunikaty z akcją „spróbuj ponownie”', () => {
  assert.equal(banner({ permission: 'denied' }).tone, 'bad');
  assert.equal(banner({ permission: 'denied' }).action.type, 'retry');
  assert.equal(banner({ permission: 'unsupported' }).tone, 'bad');
  const lost = banner({ gps: 'lost' });
  assert.equal(lost.tone, 'bad');
  assert.equal(lost.title, 'Brak sygnału GPS');
});

test('brak internetu pokazuje liczbę pozycji w kolejce', () => {
  const b = banner({ online: false, queued: 12, error: 'x' });
  assert.equal(b.tone, 'warn');
  assert.match(b.title, /12/);
});

test('słaby sygnał podaje dokładność, szukanie sygnału jest informacją', () => {
  const weak = banner({ gps: 'weak', lastFix: { accuracy: 240 } });
  assert.equal(weak.tone, 'warn');
  assert.match(weak.title, /±240 m/);
  assert.equal(banner({ gps: 'acquiring' }).tone, 'wait');
});

test('powrót z tła: ostrzeżenie o przerwie w śladzie z czasem trwania', () => {
  const b = banner({ resumedAfterMs: 5 * 60_000 });
  assert.equal(b.tone, 'warn');
  assert.match(b.detail, /5 min/);
});

test('brak blokady ekranu dodaje podpowiedź z akcją, a stan „unsupported” — bez akcji', () => {
  const off = banner({ wakeLock: 'off' });
  assert.equal(off.hint.action.type, 'wake');
  const unsupported = banner({ wakeLock: 'unsupported' });
  assert.equal(unsupported.hint.action, null);
});

test('zatrzymanie przez serwer: brak Premium, trasa zamknięta, sesja wygasła', () => {
  assert.equal(banner({ active: false, paused: 'premium' }).tone, 'bad');
  assert.equal(banner({ active: false, paused: 'route-closed' }).tone, 'neutral');
  assert.equal(banner({ active: false, paused: 'auth' }).title, 'Sesja wygasła');
});
