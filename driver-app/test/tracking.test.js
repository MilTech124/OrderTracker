import test from 'node:test';
import assert from 'node:assert/strict';
import { PositionQueue } from '../src/tracking/positionQueue.js';
import { createSessionStore } from '../src/tracking/trackingSession.js';
import { createFlusher, classifySendError } from '../src/tracking/sender.js';
import { createEngine, toPoint } from '../src/tracking/engine.js';
import { autoStopReason } from '../src/tracking/safeguard.js';
import { shouldRecord, backoffMs, POLICY } from '../src/tracking/recordPolicy.js';
import { createMemoryKv, createMemoryQueueStore } from '../src/storage/memoryStores.js';

const err = (status, code = null) => Object.assign(new Error(`HTTP ${status}`), { status, code });
const LAT = (i) => 52 + i * 0.001; // ~111 m na 0.001° szerokości

function setup({ send } = {}) {
  const clock = { t: 1_000_000 };
  const now = () => clock.t;
  const kv = createMemoryKv();
  const sessions = createSessionStore(kv);
  const queue = new PositionQueue(createMemoryQueueStore(), { now });
  const sent = [];
  const stops = [];
  let sendFn = send || (async (routeId, points) => { sent.push({ routeId, points }); });
  const flusher = createFlusher({ queue, sessions, send: (...a) => sendFn(...a), onStop: (r) => stops.push(r), now });
  const engine = createEngine({ sessions, queue, flusher, onStop: (r) => stops.push(r), now });
  return { clock, now, sessions, queue, sent, stops, flusher, engine, setSend: (fn) => { sendFn = fn; } };
}

const loc = (lat, ts, extra = {}) => ({
  coords: { latitude: lat, longitude: 21, accuracy: 8, speed: 10, heading: 90, ...extra },
  timestamp: ts,
});

// ── polityka zapisu (te same przypadki co w PWA) ─────────────────────────────

test('shouldRecord: pierwszy fix tak, zbyt niedokładny nie', () => {
  assert.equal(shouldRecord(null, { lat: 52, lng: 21, ts: 0, accuracy: 10 }), true);
  assert.equal(shouldRecord(null, { lat: 52, lng: 21, ts: 0, accuracy: POLICY.maxAccuracyM + 1 }), false);
});

test('shouldRecord: w ruchu co ≥15 s lub 30 m, na postoju raz na minutę', () => {
  const last = { lat: 52, lng: 21, ts: 0 };
  const moving = (lat, ts) => ({ lat, lng: 21, ts, speed: 10, accuracy: 8 });
  assert.equal(shouldRecord(last, moving(52.0001, 2_000)), false);
  assert.equal(shouldRecord(last, moving(52.0005, 5_000)), true);
  assert.equal(shouldRecord(last, moving(52.00005, 16_000)), true);
  const still = (ts) => ({ lat: 52, lng: 21, ts, speed: 0, accuracy: 8 });
  assert.equal(shouldRecord(last, still(30_000)), false);
  assert.equal(shouldRecord(last, still(61_000)), true);
});

test('backoffMs: 2 s, 4 s, 8 s ... maksymalnie 60 s', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(backoffMs), [2000, 4000, 8000, 16000, 32000, 60000, 60000]);
});

// ── konwersja lokalizacji na punkt serwera ───────────────────────────────────

test('toPoint: wartości ujemne z systemu („brak”) stają się null, ts w ms', () => {
  const p = toPoint({ coords: { latitude: 52, longitude: 21, accuracy: 5, speed: -1, heading: -1 }, timestamp: 1700000000000 });
  assert.deepEqual(p, { lat: 52, lng: 21, accuracy: 5, speed: null, heading: null, ts: 1700000000000 });
  assert.equal(toPoint({ coords: { latitude: null, longitude: 21 } }), null);
  assert.equal(toPoint({ coords: { latitude: 52, longitude: 21 } }, 123).ts, 123, 'brak timestampu → teraz');
});

// ── kolejka ──────────────────────────────────────────────────────────────────

test('PositionQueue: kolejność, limit pojemności, osobno dla trasy, porzucanie starych', async () => {
  const clock = { t: 10 * 3_600_000 };
  const q = new PositionQueue(createMemoryQueueStore(), { max: 3, now: () => clock.t });
  for (let i = 1; i <= 4; i += 1) await q.push('r1', { lat: i, lng: i, ts: clock.t });
  await q.push('r2', { lat: 9, lng: 9, ts: clock.t });
  assert.equal(await q.size('r1'), 3);
  assert.deepEqual((await q.peek('r1', 2)).map((p) => p.lat), [2, 3], 'najstarsza odrzucona');
  assert.equal(await q.size('r2'), 1);

  await q.push('r1', { lat: 5, lng: 5, ts: clock.t - 7 * 3_600_000 }); // starsza niż 6 h
  assert.equal((await q.peek('r1', 10)).some((p) => p.lat === 5), false);

  await q.clearOthers('r2');
  assert.equal(await q.size('r1'), 0);
  assert.equal(await q.size('r2'), 1);
});

// ── klasyfikacja błędów ──────────────────────────────────────────────────────

test('classifySendError: kody jak w tabeli z wytycznych', () => {
  assert.equal(classifySendError(err(403, 'PREMIUM_REQUIRED')), 'premium');
  assert.equal(classifySendError(err(403)), 'retry', '403 bez kodu Premium to nie pauza');
  assert.equal(classifySendError(err(409, 'ROUTE_NOT_ACTIVE')), 'closed');
  assert.equal(classifySendError(err(404)), 'closed');
  assert.equal(classifySendError(err(401)), 'auth');
  assert.equal(classifySendError(err(400)), 'drop');
  assert.equal(classifySendError(err(500)), 'retry');
  assert.equal(classifySendError(err(null)), 'retry');
});

// ── wysyłka ──────────────────────────────────────────────────────────────────

test('flush: paczki po 50 w kolejności, potwierdzenie usuwa z kolejki', async () => {
  const s = setup();
  await s.sessions.start({ routeId: 'r1', driverId: 'd1', now: s.now() });
  for (let i = 0; i < 120; i += 1) await s.queue.push('r1', { lat: LAT(i), lng: 21, ts: s.now() + i });
  const res = await s.flusher.flush();
  assert.equal(res.sent, 120);
  assert.deepEqual(s.sent.map((b) => b.points.length), [50, 50, 20]);
  assert.equal(await s.queue.size('r1'), 0);
  assert.ok((await s.sessions.get()).lastSentAt);
});

test('brak internetu: pozycje zostają, backoff 2 s → 4 s, po powrocie sieci wszystko idzie', async () => {
  const s = setup();
  s.setSend(async () => { throw err(null); });
  await s.sessions.start({ routeId: 'r1', driverId: 'd1', now: s.now() });
  await s.queue.push('r1', { lat: 52, lng: 21, ts: s.now() });

  await s.flusher.flush();
  let session = await s.sessions.get();
  assert.equal(session.attempt, 1);
  assert.equal(session.nextAttemptAt, s.now() + 2000);
  assert.equal(session.lastError, 'offline');
  assert.equal(await s.queue.size('r1'), 1);

  assert.equal((await s.flusher.flush()).skipped, 'backoff', 'przed upływem backoffu nie próbujemy');
  s.clock.t += 2000;
  await s.flusher.flush();
  session = await s.sessions.get();
  assert.equal(session.attempt, 2);
  assert.equal(session.nextAttemptAt, s.now() + 4000);

  const delivered = [];
  s.setSend(async (routeId, points) => { delivered.push(...points); });
  s.clock.t += 4000;
  await s.flusher.flush();
  assert.equal(delivered.length, 1);
  session = await s.sessions.get();
  assert.equal(session.attempt, 0);
  assert.equal(session.lastError, null);
});

test('403 PREMIUM_REQUIRED: pauza, kolejka wyczyszczona, usługa zatrzymana', async () => {
  const s = setup({ send: async () => { throw err(403, 'PREMIUM_REQUIRED'); } });
  await s.sessions.start({ routeId: 'r1', driverId: 'd1', now: s.now() });
  await s.queue.push('r1', { lat: 52, lng: 21, ts: s.now() });
  const res = await s.flusher.flush();
  assert.equal(res.stopped, true);
  assert.equal((await s.sessions.get()).paused, 'premium');
  assert.equal(await s.queue.size('r1'), 0);
  assert.deepEqual(s.stops, ['premium']);
});

test('409/404: trasa zamknięta — pauza i czyszczenie kolejki', async () => {
  for (const status of [409, 404]) {
    const s = setup({ send: async () => { throw err(status); } });
    await s.sessions.start({ routeId: 'r1', driverId: 'd1', now: s.now() });
    await s.queue.push('r1', { lat: 52, lng: 21, ts: s.now() });
    await s.flusher.flush();
    assert.equal((await s.sessions.get()).paused, 'route-closed');
    assert.equal(await s.queue.size('r1'), 0);
    assert.deepEqual(s.stops, ['closed']);
  }
});

test('401: pauza „auth”, kolejka ZOSTAJE (wysyłka wraca po zalogowaniu)', async () => {
  const s = setup({ send: async () => { throw err(401); } });
  await s.sessions.start({ routeId: 'r1', driverId: 'd1', now: s.now() });
  await s.queue.push('r1', { lat: 52, lng: 21, ts: s.now() });
  await s.flusher.flush();
  assert.equal((await s.sessions.get()).paused, 'auth');
  assert.equal(await s.queue.size('r1'), 1);
  assert.deepEqual(s.stops, []);

  // po zalogowaniu: zdjęcie pauzy i wysyłka wymuszona
  s.setSend(async () => {});
  await s.sessions.patch({ paused: null, lastError: null });
  await s.flusher.flush({ force: true });
  assert.equal(await s.queue.size('r1'), 0);
});

test('400: paczka odrzucona przez serwer jest porzucana, bez pętli ponowień', async () => {
  let calls = 0;
  const s = setup({ send: async () => { calls += 1; throw err(400); } });
  await s.sessions.start({ routeId: 'r1', driverId: 'd1', now: s.now() });
  await s.queue.push('r1', { lat: 52, lng: 21, ts: s.now() });
  await s.flusher.flush();
  assert.equal(calls, 1);
  assert.equal(await s.queue.size('r1'), 0);
  assert.equal((await s.sessions.get()).paused, null);
});

// ── silnik ───────────────────────────────────────────────────────────────────

test('silnik: pierwszy fix jest zapisany i wysłany, niedokładny nie trafia do kolejki', async () => {
  const s = setup();
  await s.sessions.start({ routeId: 'r1', driverId: 'd1', now: s.now() });
  await s.engine.handleLocations([loc(LAT(0), s.now(), { accuracy: 400 })]);
  assert.equal(s.sent.length, 0);
  assert.equal((await s.sessions.get()).lastFix.accuracy, 400, 'UI widzi słaby fix');

  await s.engine.handleLocations([loc(LAT(0), s.now() + 1000)]);
  assert.equal(s.sent.length, 1);
  assert.equal(s.sent[0].routeId, 'r1');
  assert.equal(s.sent[0].points.length, 1);
});

test('silnik: dziesiątki fixów w ruchu dają zapis co ≥15 s lub ≥30 m', async () => {
  const s = setup();
  await s.sessions.start({ routeId: 'r1', driverId: 'd1', now: s.now() });
  for (let i = 0; i < 60; i += 1) { // 60 s jazdy, fix co sekundę, ok. 10 m/s
    s.clock.t += 1000;
    await s.engine.handleLocations([loc(LAT(0) + i * 0.00009, s.now())]);
  }
  const total = s.sent.reduce((n, b) => n + b.points.length, 0);
  assert.ok(total >= 12 && total <= 30, `wysłano ${total} pozycji (oczekiwano ~20)`);
});

test('silnik: bez sesji lub po pauzie „premium” nic się nie dzieje', async () => {
  const s = setup();
  assert.equal((await s.engine.handleLocations([loc(LAT(0), s.now())])).inactive, true);
  await s.sessions.start({ routeId: 'r1', driverId: 'd1', now: s.now() });
  await s.sessions.patch({ paused: 'premium' });
  await s.engine.handleLocations([loc(LAT(0), s.now())]);
  assert.equal(await s.queue.size('r1'), 0);
});

test('silnik: zabezpieczenie zatrzymuje śledzenie po limicie czasu', async () => {
  const s = setup();
  await s.sessions.start({ routeId: 'r1', driverId: 'd1', now: s.now() });
  s.clock.t += 17 * 3_600_000;
  const res = await s.engine.handleLocations([loc(LAT(0), s.now())]);
  assert.equal(res.stopped, true);
  assert.deepEqual(s.stops, ['max-duration']);
  assert.equal((await s.sessions.get()).paused, 'timeout');
});

test('autoStopReason: 16 h od startu albo 2 h po odhaczeniu ostatniego przystanku', () => {
  const t0 = 0;
  assert.equal(autoStopReason({ startedAt: t0 }, 15 * 3_600_000), null);
  assert.equal(autoStopReason({ startedAt: t0 }, 17 * 3_600_000), 'max-duration');
  assert.equal(autoStopReason({ startedAt: t0, allDoneAt: 1000 }, 1000 + 3_600_000), null);
  assert.equal(autoStopReason({ startedAt: t0, allDoneAt: 1000 }, 1000 + 2 * 3_600_000 + 1), 'after-all-done');
  assert.equal(autoStopReason(null), null);
});
