// Kontroler śledzenia GPS w telefonie kierowcy (PWA). Niezależny od Reacta i przeglądarki —
// zależności (geolokalizacja, wysyłka, pamięć, zegar) są wstrzykiwane, dzięki czemu cała logika
// jest testowana bez urządzenia.
//
// Co robi:
//  - czyta pozycję (watchPosition), odrzuca niedokładne fixy i dobiera częstotliwość zapisu
//    (w ruchu co ≥15 s lub 30 m, na postoju raz na minutę),
//  - zapisuje pozycje w kolejce w pamięci telefonu i wysyła je paczkami (z ponawianiem i
//    wykładniczym backoffem), więc brak zasięgu nie powoduje „dziur” w śladzie,
//  - pilnuje blokady wygaszania ekranu (Wake Lock) i sygnału GPS (watchdog) oraz reaguje na
//    zmianę widoczności strony (powrót z nawigacji) i zamknięcie karty (pagehide),
//  - zatrzymuje się, gdy serwer odrzuci śledzenie (trasa zakończona / brak planu Premium).
//
// Ograniczenie platformy: zwykła strona nie dostaje pozycji, gdy ekran jest zablokowany albo
// aplikacja jest w tle — luki w śladzie są wtedy nieuniknione (pełne rozwiązanie to aplikacja
// natywna albo lokalizator w aucie).

import { PositionQueue } from './positionQueue.js';
import { POLICY, shouldRecord, backoffMs } from './recordPolicy.js';

export const WEAK_ACCURACY_M = POLICY.maxAccuracyM;
export const LOST_AFTER_MS = 45_000; // bez poprawnego fixu dłużej niż tyle = „brak sygnału GPS”
export const WATCHDOG_MS = 10_000;
export const RESTART_WATCH_AFTER_MS = 90_000;
const BATCH_SIZE = 50;

export const MESSAGES = {
  denied: 'Brak zgody na lokalizację. Włącz ją w ustawieniach przeglądarki (ikona kłódki przy adresie strony).',
  unsupported: 'To urządzenie lub przeglądarka nie obsługuje GPS.',
  unavailable: 'Nie można ustalić pozycji. Sprawdź, czy lokalizacja jest włączona w telefonie.',
  offline: 'Brak połączenia z internetem — pozycje czekają w telefonie i zostaną wysłane po powrocie zasięgu.',
  server: 'Serwer chwilowo nie odpowiada — pozycje czekają w telefonie i zostaną wysłane ponownie.',
  auth: 'Sesja wygasła. Zaloguj się ponownie — zapisane pozycje zostaną wysłane.',
};

const initialState = () => ({
  active: false,
  routeId: null,
  paused: null, // 'premium' | 'route-closed' | 'auth' | null
  permission: 'unknown', // 'unknown' | 'prompt' | 'granted' | 'denied' | 'unsupported'
  gps: 'idle', // 'idle' | 'acquiring' | 'ok' | 'weak' | 'lost'
  lastFix: null,
  lastFixAt: null,
  lastSentAt: null,
  queued: 0,
  sending: false,
  online: true,
  wakeLock: 'off', // 'on' | 'off' | 'unsupported'
  resumedAfterMs: null, // jak długo aplikacja była w tle (do komunikatu o przerwie w śladzie)
  error: '',
});

export function createTracker({
  send,
  storage = null,
  geolocation = null,
  permissions = null,
  wakeLock = null,
  env = {},
  now = () => Date.now(),
  setTimer = setTimeout,
  clearTimer = clearTimeout,
  vibrate = null,
  policy = POLICY,
} = {}) {
  const queue = new PositionQueue(storage);
  const listeners = new Set();
  let state = initialState();

  let watchId = null;
  let routeId = null;
  let lastRecorded = null;
  let attempt = 0;
  let flushing = false;
  let flushTimer = null;
  let watchdogTimer = null;
  let resumedTimer = null;
  let hiddenAt = null;
  let startedAt = 0;
  let lastWatchStartAt = 0;
  let permissionStatus = null;
  let unsubscribeWake = null;
  let envBound = false;

  const emit = () => listeners.forEach((fn) => fn(state));
  function patch(partial) {
    state = { ...state, ...partial };
    emit();
  }

  const isVisible = () => !env.doc || env.doc.visibilityState !== 'hidden';
  const isOnline = () => env.nav?.onLine !== false;

  // ── Pozycje ────────────────────────────────────────────────────────────────

  function normalize(pos) {
    const c = pos.coords || pos;
    return {
      lat: c.latitude ?? c.lat,
      lng: c.longitude ?? c.lng,
      accuracy: Number.isFinite(c.accuracy) ? c.accuracy : null,
      speed: Number.isFinite(c.speed) ? c.speed : null,
      heading: Number.isFinite(c.heading) ? c.heading : null,
      ts: Number.isFinite(pos.timestamp) ? pos.timestamp : now(),
    };
  }

  function record(fix) {
    const point = {
      lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy, speed: fix.speed, heading: fix.heading, ts: fix.ts,
    };
    queue.push(point);
    lastRecorded = point;
    patch({ queued: queue.size });
    scheduleFlush(0);
  }

  function onFix(pos) {
    const fix = normalize(pos);
    if (!Number.isFinite(fix.lat) || !Number.isFinite(fix.lng)) return;
    const weak = fix.accuracy !== null && fix.accuracy > WEAK_ACCURACY_M;
    patch({
      lastFix: fix,
      lastFixAt: now(),
      gps: weak ? 'weak' : 'ok',
      permission: 'granted',
      error: state.error === MESSAGES.unavailable ? '' : state.error,
    });
    if (!weak && shouldRecord(lastRecorded, fix, policy)) record(fix);
  }

  function onGeoError(err) {
    if (err?.code === 1) {
      stopWatch();
      patch({ permission: 'denied', gps: 'idle', error: MESSAGES.denied });
    } else if (err?.code === 2) {
      patch({ gps: 'lost', error: MESSAGES.unavailable });
    }
    // code 3 (timeout) — czekamy dalej, pilnuje tego watchdog
  }

  function startWatch() {
    if (!geolocation || watchId !== null) return;
    lastWatchStartAt = now();
    watchId = geolocation.watchPosition(onFix, onGeoError, {
      enableHighAccuracy: true,
      maximumAge: 5_000,
      timeout: 30_000,
    });
  }

  function stopWatch() {
    if (watchId !== null && geolocation) geolocation.clearWatch(watchId);
    watchId = null;
  }

  function restartWatch() {
    stopWatch();
    if (state.active && state.permission !== 'denied') startWatch();
  }

  // ── Wysyłka ────────────────────────────────────────────────────────────────

  function scheduleFlush(delay) {
    if (flushTimer !== null) clearTimer(flushTimer);
    flushTimer = setTimer(() => {
      flushTimer = null;
      flush();
    }, delay);
  }

  function pause(reason, { clearQueue = false } = {}) {
    stopWatch();
    stopTimers();
    if (clearQueue) {
      queue.clear();
      patch({ queued: 0 });
    }
    if (wakeLock) wakeLock.release();
    patch({ active: false, paused: reason, gps: 'idle', sending: false });
  }

  function handleSendError(err, batch) {
    const status = err?.status ?? null;
    const code = err?.code ?? null;
    if (status === 403 && code === 'PREMIUM_REQUIRED') return pause('premium', { clearQueue: true });
    if (status === 409 || status === 404) return pause('route-closed', { clearQueue: true });
    if (status === 401) {
      stopTimers();
      patch({ error: MESSAGES.auth, paused: 'auth', sending: false });
      return undefined;
    }
    if (status === 400) {
      // serwer odrzucił te dane jako nieprawidłowe — nie ponawiamy w nieskończoność
      queue.ack(batch.length);
      patch({ queued: queue.size });
      return scheduleFlush(0);
    }
    attempt += 1;
    patch({
      online: isOnline() && status !== null,
      error: isOnline() ? MESSAGES.server : MESSAGES.offline,
      sending: false,
    });
    return scheduleFlush(backoffMs(attempt));
  }

  async function flush({ keepalive = false } = {}) {
    if (flushing || !routeId || state.paused) return;
    if (queue.size === 0) {
      if (state.sending) patch({ sending: false });
      return;
    }
    if (!isOnline()) {
      patch({ online: false, error: MESSAGES.offline });
      return;
    }
    flushing = true;
    patch({ sending: true });
    const batch = queue.peek(BATCH_SIZE);
    try {
      await send(routeId, batch, { keepalive });
      queue.ack(batch.length);
      attempt = 0;
      patch({ lastSentAt: now(), queued: queue.size, error: '', online: true, sending: false });
      flushing = false;
      if (queue.size > 0) scheduleFlush(0);
    } catch (err) {
      flushing = false;
      handleSendError(err, batch);
    }
  }

  // ── Pilnowanie sygnału i cyklu życia strony ────────────────────────────────

  function tick() {
    if (!state.active) return;
    const reference = state.lastFixAt ?? startedAt;
    const age = now() - reference;
    if (isVisible() && state.permission !== 'denied' && age > LOST_AFTER_MS) {
      if (state.gps !== 'lost') {
        patch({ gps: 'lost' });
        if (vibrate) vibrate([200, 100, 200]);
      }
      if (age > RESTART_WATCH_AFTER_MS && now() - lastWatchStartAt > RESTART_WATCH_AFTER_MS) restartWatch();
    }
  }

  function startTimers() {
    if (watchdogTimer !== null) return;
    const loop = () => {
      tick();
      watchdogTimer = setTimer(loop, WATCHDOG_MS);
    };
    watchdogTimer = setTimer(loop, WATCHDOG_MS);
  }

  function stopTimers() {
    if (flushTimer !== null) clearTimer(flushTimer);
    if (watchdogTimer !== null) clearTimer(watchdogTimer);
    if (resumedTimer !== null) clearTimer(resumedTimer);
    flushTimer = null;
    watchdogTimer = null;
    resumedTimer = null;
  }

  const onOnline = () => {
    attempt = 0;
    patch({ online: true });
    scheduleFlush(0);
  };
  const onOffline = () => patch({ online: false });
  const onPageHide = () => { flush({ keepalive: true }); };
  function onVisibility() {
    if (!env.doc) return;
    if (env.doc.visibilityState === 'hidden') {
      hiddenAt = now();
      // Strona może zostać zamrożona (przełączenie do Google Maps, blokada ekranu) — wyślij, co mamy.
      flush({ keepalive: true });
      return;
    }
    if (!state.active) return;
    const gap = hiddenAt ? now() - hiddenAt : 0;
    hiddenAt = null;
    restartWatch(); // część przeglądarek po powrocie z tła nie wznawia watchPosition
    scheduleFlush(0);
    if (gap > 30_000) {
      patch({ resumedAfterMs: gap });
      if (resumedTimer !== null) clearTimer(resumedTimer);
      resumedTimer = setTimer(() => { resumedTimer = null; patch({ resumedAfterMs: null }); }, 20_000);
    }
  }

  function bindEnv() {
    if (envBound) return;
    envBound = true;
    env.win?.addEventListener?.('online', onOnline);
    env.win?.addEventListener?.('offline', onOffline);
    env.win?.addEventListener?.('pagehide', onPageHide);
    env.doc?.addEventListener?.('visibilitychange', onVisibility);
  }
  function unbindEnv() {
    if (!envBound) return;
    envBound = false;
    env.win?.removeEventListener?.('online', onOnline);
    env.win?.removeEventListener?.('offline', onOffline);
    env.win?.removeEventListener?.('pagehide', onPageHide);
    env.doc?.removeEventListener?.('visibilitychange', onVisibility);
  }

  function watchPermission() {
    if (!permissions?.query) return;
    permissions.query({ name: 'geolocation' }).then((status) => {
      permissionStatus = status;
      patch({ permission: status.state === 'denied' ? 'denied' : state.permission === 'granted' ? 'granted' : status.state });
      if (status.state === 'denied') patch({ error: MESSAGES.denied });
      status.onchange = () => {
        patch({ permission: status.state });
        if (status.state === 'granted' && state.active) {
          patch({ error: state.error === MESSAGES.denied ? '' : state.error });
          restartWatch();
        }
      };
    }).catch(() => {});
  }

  // ── API ────────────────────────────────────────────────────────────────────

  async function start(id) {
    if (state.active && routeId === id) {
      // ponowne wywołanie (np. po kliknięciu) — spróbuj odzyskać blokadę ekranu i wznowić GPS
      if (wakeLock) wakeLock.request();
      if (state.permission !== 'denied') restartWatch();
      return;
    }
    if (state.active) await stop({ flushRemaining: false });

    routeId = id;
    startedAt = now();
    attempt = 0;
    const restored = queue.load(id, now());
    lastRecorded = restored ? queue.peek(restored).at(-1) : null;
    state = {
      ...initialState(),
      active: true,
      routeId: id,
      queued: queue.size,
      online: isOnline(),
      wakeLock: wakeLock ? wakeLock.state : 'unsupported',
    };
    emit();

    if (!geolocation) {
      patch({ permission: 'unsupported', gps: 'idle', error: MESSAGES.unsupported });
      return;
    }
    patch({ gps: 'acquiring' });
    if (wakeLock) {
      unsubscribeWake = wakeLock.subscribe((s) => patch({ wakeLock: s }));
      wakeLock.request();
    }
    bindEnv();
    watchPermission();
    startWatch();
    startTimers();
    if (queue.size > 0) scheduleFlush(0);
  }

  async function stop({ flushRemaining = true } = {}) {
    if (!state.active && !routeId) return;
    if (flushRemaining && state.active && queue.size > 0) {
      try { await flush(); } catch { /* ignoruj */ }
    }
    stopWatch();
    stopTimers();
    unbindEnv();
    if (permissionStatus) permissionStatus.onchange = null;
    if (unsubscribeWake) unsubscribeWake();
    unsubscribeWake = null;
    if (wakeLock) await wakeLock.release();
    routeId = null;
    lastRecorded = null;
    state = { ...initialState(), permission: state.permission, lastSentAt: state.lastSentAt };
    emit();
  }

  // Natychmiastowy raport: zapisuje ostatnią znaną pozycję niezależnie od polityki częstotliwości.
  function sendNow() {
    if (!state.active) return;
    if (state.lastFix && state.gps !== 'weak') {
      record({ ...state.lastFix, ts: now() });
    } else if (geolocation) {
      geolocation.getCurrentPosition(
        (pos) => { onFix(pos); if (state.lastFix) record({ ...state.lastFix, ts: now() }); },
        onGeoError,
        { enableHighAccuracy: true, maximumAge: 5_000, timeout: 15_000 },
      );
    }
    scheduleFlush(0);
  }

  // Ponowna próba po odmowie zgody lub utracie sygnału (przycisk „Spróbuj ponownie”).
  function retry() {
    if (!state.active) return;
    patch({ error: '', gps: 'acquiring', permission: state.permission === 'denied' ? 'prompt' : state.permission });
    restartWatch();
    scheduleFlush(0);
  }

  return {
    getState: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    start,
    stop,
    sendNow,
    retry,
    flush,
    // do testów
    _tick: tick,
  };
}
