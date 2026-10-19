import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHarness, memoryStorage, httpError, networkError } from './helpers/trackerHarness.js';
import { PositionQueue, QUEUE_MAX, QUEUE_KEY } from '../src/lib/tracking/positionQueue.js';
import { shouldRecord, backoffMs, POLICY } from '../src/lib/tracking/recordPolicy.js';
import { MESSAGES, LOST_AFTER_MS } from '../src/lib/tracking/trackingController.js';

// ~111 m na 0.001° szerokości
const LAT = (i) => 52 + i * 0.001;

// ── polityka zapisu i kolejka ────────────────────────────────────────────────

test('shouldRecord: pierwszy fix tak, zbyt niedokładny nie', () => {
  assert.equal(shouldRecord(null, { lat: 52, lng: 21, ts: 0, accuracy: 10 }), true);
  assert.equal(shouldRecord(null, { lat: 52, lng: 21, ts: 0, accuracy: POLICY.maxAccuracyM + 1 }), false);
});

test('shouldRecord: w ruchu co ≥15 s lub 30 m, na postoju raz na minutę', () => {
  const last = { lat: 52, lng: 21, ts: 0 };
  const moving = (lat, ts) => ({ lat, lng: 21, ts, speed: 10, accuracy: 8 });
  assert.equal(shouldRecord(last, moving(52.0001, 2_000)), false); // 11 m po 2 s
  assert.equal(shouldRecord(last, moving(52.0005, 5_000)), true); // 55 m po 5 s
  assert.equal(shouldRecord(last, moving(52.00005, 16_000)), true); // 16 s
  const still = (ts) => ({ lat: 52, lng: 21, ts, speed: 0, accuracy: 8 });
  assert.equal(shouldRecord(last, still(30_000)), false);
  assert.equal(shouldRecord(last, still(61_000)), true);
  assert.equal(shouldRecord(last, { lat: 52, lng: 21, ts: -5 }), false, 'fix starszy od ostatniego');
});

test('backoffMs: 2 s, 4 s, 8 s ... maksymalnie 60 s', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(backoffMs), [2000, 4000, 8000, 16000, 32000, 60000, 60000, 60000]);
});

test('PositionQueue: kolejność, limit pojemności, zapis i odczyt dla tej samej trasy', () => {
  const storage = memoryStorage();
  const q = new PositionQueue(storage, { max: 3 });
  q.load('r1');
  [1, 2, 3, 4].forEach((i) => q.push({ lat: i, lng: i, ts: Date.now() }));
  assert.equal(q.size, 3);
  assert.deepEqual(q.peek(2).map((p) => p.lat), [2, 3]); // najstarsza odrzucona

  const q2 = new PositionQueue(storage, { max: 3 });
  assert.equal(q2.load('r1'), 3); // ta sama trasa — odtworzona
  assert.equal(new PositionQueue(storage).load('r2'), 0); // inna trasa — porzucona
  assert.equal(storage.getItem(QUEUE_KEY), null);
  assert.ok(QUEUE_MAX >= 500);
});

test('PositionQueue: ack usuwa najstarsze, stare i uszkodzone wpisy są odrzucane przy wczytaniu', () => {
  const storage = memoryStorage();
  const now = Date.now();
  storage.setItem(QUEUE_KEY, JSON.stringify({
    routeId: 'r1',
    items: [
      { lat: 1, lng: 1, ts: now - 7 * 3_600_000 }, // za stare
      { lat: 'x', lng: 1, ts: now },
      { lat: 2, lng: 2, ts: now },
    ],
  }));
  const q = new PositionQueue(storage);
  assert.equal(q.load('r1', now), 1);
  q.ack(1);
  assert.equal(q.size, 0);
  assert.equal(new PositionQueue({ getItem() { throw new Error('x'); } }).load('r1'), 0);
});

// ── kontroler ────────────────────────────────────────────────────────────────

test('start: uruchamia GPS i blokadę ekranu, pierwszy fix jest zapisany i wysłany', async () => {
  const h = makeHarness();
  await h.tracker.start('r1');
  assert.equal(h.geo.watching, true);
  assert.equal(h.wake.requests, 1);
  assert.equal(h.tracker.getState().gps, 'acquiring');

  h.fix(LAT(0), 21);
  await h.advance(1);
  assert.equal(h.tracker.getState().gps, 'ok');
  assert.equal(h.sent.length, 1);
  assert.equal(h.sent[0].routeId, 'r1');
  assert.equal(h.sent[0].points.length, 1);
  assert.equal(h.tracker.getState().queued, 0);
  assert.ok(h.tracker.getState().lastSentAt);
});

test('niedokładny fix (>100 m) nie trafia do kolejki, a status to „słaby sygnał”', async () => {
  const h = makeHarness();
  await h.tracker.start('r1');
  h.fix(LAT(0), 21, { accuracy: 400 });
  await h.advance(1);
  assert.equal(h.tracker.getState().gps, 'weak');
  assert.equal(h.sent.length, 0);
});

test('częstotliwość: dziesiątki fixów na sekundę w ruchu dają zapis co ≥15 s lub ≥30 m', async () => {
  const h = makeHarness();
  await h.tracker.start('r1');
  for (let i = 0; i < 60; i += 1) { // 60 s jazdy, fix co sekundę, ok. 10 m/s
    h.fix(LAT(0) + i * 0.00009, 21, { speed: 10 });
    await h.advance(1000);
  }
  const total = h.sent.reduce((n, s) => n + s.points.length, 0);
  assert.ok(total >= 12 && total <= 30, `wysłano ${total} pozycji (oczekiwano ~20)`);
});

test('brak internetu: pozycje czekają w kolejce, ponawianie z backoffem, po powrocie zasięgu wszystko idzie w kolejności', async () => {
  const h = makeHarness();
  h.setSend(async () => { throw networkError(); });
  await h.tracker.start('r1');
  for (let i = 0; i < 5; i += 1) {
    h.fix(LAT(i * 2), 21, { speed: 10 }); // każdy fix dalej niż 30 m
    await h.advance(1000);
  }
  assert.equal(h.tracker.getState().queued, 5);
  assert.match(h.tracker.getState().error, /czekają w telefonie/);
  assert.equal(JSON.parse(h.storage.getItem(QUEUE_KEY)).items.length, 5, 'kolejka jest zapisana w pamięci telefonu');

  const delivered = [];
  h.setSend(async (routeId, points) => { delivered.push(...points); });
  await h.advance(70_000); // wystarczy na kolejne próby po backoffie
  assert.equal(h.tracker.getState().queued, 0);
  assert.equal(delivered.length, 5);
  assert.deepEqual(delivered.map((p) => p.lat), delivered.map((p) => p.lat).slice().sort((a, b) => a - b), 'kolejność zachowana');
  assert.equal(h.tracker.getState().error, '');
  assert.equal(h.storage.getItem(QUEUE_KEY), null);
});

test('większa kolejka wysyłana paczkami po 50', async () => {
  const storage = memoryStorage();
  const now = Date.parse('2026-10-07T10:00:00Z');
  storage.setItem(QUEUE_KEY, JSON.stringify({
    routeId: 'r1',
    items: Array.from({ length: 120 }, (_, i) => ({ lat: 52 + i * 0.0001, lng: 21, ts: now - (120 - i) * 1000 })),
  }));
  const h = makeHarness({ storage });
  await h.tracker.start('r1');
  await h.advance(10);
  assert.deepEqual(h.sent.map((s) => s.points.length), [50, 50, 20]);
});

test('403 PREMIUM_REQUIRED zatrzymuje śledzenie i czyści kolejkę', async () => {
  const h = makeHarness();
  h.setSend(async () => { throw httpError(403, 'PREMIUM_REQUIRED'); });
  await h.tracker.start('r1');
  h.fix(LAT(0), 21);
  await h.advance(5);
  const s = h.tracker.getState();
  assert.equal(s.active, false);
  assert.equal(s.paused, 'premium');
  assert.equal(h.geo.watching, false);
  assert.equal(h.storage.getItem(QUEUE_KEY), null);
  assert.equal(h.wake.releases >= 1, true);
});

test('409 (trasa nie jest w realizacji) zatrzymuje śledzenie', async () => {
  const h = makeHarness();
  h.setSend(async () => { throw httpError(409, 'ROUTE_NOT_ACTIVE'); });
  await h.tracker.start('r1');
  h.fix(LAT(0), 21);
  await h.advance(5);
  assert.equal(h.tracker.getState().paused, 'route-closed');
});

test('401 wstrzymuje wysyłkę, ale zachowuje kolejkę do ponownego zalogowania', async () => {
  const h = makeHarness();
  h.setSend(async () => { throw httpError(401); });
  await h.tracker.start('r1');
  h.fix(LAT(0), 21);
  await h.advance(5);
  const s = h.tracker.getState();
  assert.equal(s.paused, 'auth');
  assert.equal(s.error, MESSAGES.auth);
  assert.equal(s.queued, 1);
});

test('400 (nieprawidłowe dane) odrzuca paczkę zamiast ponawiać w nieskończoność', async () => {
  const h = makeHarness();
  h.setSend(async () => { throw httpError(400, 'NO_VALID_POINTS'); });
  await h.tracker.start('r1');
  h.fix(LAT(0), 21);
  await h.advance(5);
  assert.equal(h.tracker.getState().queued, 0);
  assert.equal(h.tracker.getState().active, true);
});

test('watchdog: brak fixu dłużej niż 45 s = „brak sygnału” + wibracja, a po fixie wraca „ok”', async () => {
  const h = makeHarness();
  await h.tracker.start('r1');
  h.fix(LAT(0), 21);
  await h.advance(LOST_AFTER_MS + 12_000);
  assert.equal(h.tracker.getState().gps, 'lost');
  assert.equal(h.vibrations.length, 1);
  h.fix(LAT(0), 21);
  assert.equal(h.tracker.getState().gps, 'ok');
});

test('odmowa zgody na lokalizację: stan „denied”, ponowna próba restartuje GPS', async () => {
  const h = makeHarness();
  await h.tracker.start('r1');
  h.geoError(1);
  const s = h.tracker.getState();
  assert.equal(s.permission, 'denied');
  assert.equal(s.error, MESSAGES.denied);
  assert.equal(h.geo.watching, false);
  h.tracker.retry();
  assert.equal(h.geo.watching, true);
});

test('powrót z nawigacji: wysyłka przy ukryciu strony, po powrocie restart GPS i informacja o przerwie', async () => {
  const h = makeHarness();
  await h.tracker.start('r1');
  h.fix(LAT(0), 21);
  await h.advance(1);
  const starts = h.geo.watchStarts;

  h.setVisibility('hidden');
  await h.advance(120_000); // 2 minuty w Google Maps
  h.setVisibility('visible');
  await h.advance(1);
  assert.equal(h.geo.watchStarts, starts + 1, 'GPS wznowiony po powrocie');
  const s = h.tracker.getState();
  assert.ok(s.resumedAfterMs >= 120_000);
  await h.advance(21_000);
  assert.equal(h.tracker.getState().resumedAfterMs, null, 'komunikat o przerwie znika po chwili');
});

test('zamknięcie karty (pagehide) wysyła kolejkę z flagą keepalive', async () => {
  const h = makeHarness();
  h.setSend(async () => { throw networkError(); });
  await h.tracker.start('r1');
  h.fix(LAT(0), 21);
  await h.advance(5);
  const calls = [];
  h.setSend(async (routeId, points, opts) => { calls.push(opts); });
  h.handlers.win.pagehide();
  await h.flush();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].keepalive, true);
});

test('stop: wysyła resztę kolejki, zwalnia GPS i blokadę ekranu', async () => {
  const h = makeHarness();
  h.setSend(async () => { throw networkError(); });
  await h.tracker.start('r1');
  h.fix(LAT(0), 21);
  await h.advance(5);
  h.setSend(async (routeId, points) => { h.sent.push({ routeId, points }); });
  await h.tracker.stop();
  assert.equal(h.sent.length, 1);
  assert.equal(h.geo.watching, false);
  assert.equal(h.tracker.getState().active, false);
  assert.ok(h.wake.releases >= 1);
  assert.equal(h.handlers.win.pagehide, undefined, 'nasłuchy zdjęte');
});

test('kolejka z poprzedniej trasy nie trafia do nowej', async () => {
  const storage = memoryStorage();
  const h1 = makeHarness({ storage });
  h1.setSend(async () => { throw networkError(); });
  await h1.tracker.start('r1');
  h1.fix(LAT(0), 21);
  await h1.advance(5);
  assert.equal(h1.tracker.getState().queued, 1);

  const h2 = makeHarness({ storage });
  await h2.tracker.start('r2');
  await h2.advance(5);
  assert.equal(h2.tracker.getState().queued, 0);
  assert.equal(h2.sent.length, 0);
});

test('brak obsługi geolokalizacji: czytelny komunikat, bez wyjątków', async () => {
  const h = makeHarness({ geolocation: false });
  await h.tracker.start('r1');
  const s = h.tracker.getState();
  assert.equal(s.permission, 'unsupported');
  assert.equal(s.error, MESSAGES.unsupported);
});

test('sendNow zapisuje ostatnią pozycję niezależnie od polityki częstotliwości', async () => {
  const h = makeHarness();
  await h.tracker.start('r1');
  h.fix(LAT(0), 21);
  await h.advance(1);
  assert.equal(h.sent.length, 1);
  h.tracker.sendNow();
  await h.advance(1);
  assert.equal(h.sent.length, 2);
});
