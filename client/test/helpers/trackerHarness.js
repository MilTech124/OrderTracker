// Atrapy przeglądarki i zegara do testów kontrolera śledzenia (bez prawdziwego GPS i sieci).
import { createTracker } from '../../src/lib/tracking/trackingController.js';

export function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    _map: map,
  };
}

const flushMicrotasks = async () => { for (let i = 0; i < 8; i += 1) await Promise.resolve(); };

export function makeHarness({ storage = memoryStorage(), withWakeLock = true, geolocation = true } = {}) {
  let t = Date.parse('2026-10-07T10:00:00Z');
  const timers = [];
  let nextId = 1;
  const now = () => t;
  const setTimer = (fn, ms) => { const id = nextId++; timers.push({ id, at: t + ms, fn }); return id; };
  const clearTimer = (id) => { const i = timers.findIndex((x) => x.id === id); if (i >= 0) timers.splice(i, 1); };

  const advance = async (ms) => {
    const end = t + ms;
    for (;;) {
      timers.sort((a, b) => a.at - b.at);
      const next = timers[0];
      if (!next || next.at > end) break;
      t = next.at;
      timers.shift();
      next.fn();
      await flushMicrotasks();
    }
    t = end;
    await flushMicrotasks();
  };

  const geo = geolocation ? {
    handlers: null,
    watching: false,
    watchStarts: 0,
    watchPosition(success, error, options) {
      this.handlers = { success, error, options };
      this.watching = true;
      this.watchStarts += 1;
      return 7;
    },
    clearWatch() { this.watching = false; },
    getCurrentPosition(success) {
      success({ coords: { latitude: 52, longitude: 21, accuracy: 10, speed: 0, heading: null }, timestamp: t });
    },
  } : null;

  const sent = [];
  const behavior = { fn: async (routeId, points, opts) => { sent.push({ routeId, points, opts }); } };
  const send = (...args) => behavior.fn(...args);

  const wakeListeners = new Set();
  const wake = withWakeLock ? {
    state: 'off',
    requests: 0,
    releases: 0,
    subscribe(fn) { wakeListeners.add(fn); return () => wakeListeners.delete(fn); },
    async request() { this.requests += 1; this.state = 'on'; wakeListeners.forEach((fn) => fn('on')); },
    async release() { this.releases += 1; this.state = 'off'; wakeListeners.forEach((fn) => fn('off')); },
  } : null;

  const handlers = { win: {}, doc: {} };
  const env = {
    nav: { onLine: true },
    doc: {
      visibilityState: 'visible',
      addEventListener: (type, fn) => { handlers.doc[type] = fn; },
      removeEventListener: (type) => { delete handlers.doc[type]; },
    },
    win: {
      addEventListener: (type, fn) => { handlers.win[type] = fn; },
      removeEventListener: (type) => { delete handlers.win[type]; },
    },
  };
  const vibrations = [];

  const tracker = createTracker({
    send,
    storage,
    geolocation: geo,
    wakeLock: wake,
    env,
    now,
    setTimer,
    clearTimer,
    vibrate: (pattern) => vibrations.push(pattern),
  });

  return {
    tracker,
    geo,
    wake,
    sent,
    storage,
    env,
    handlers,
    vibrations,
    advance,
    flush: flushMicrotasks,
    setSend: (fn) => { behavior.fn = fn; },
    time: () => t,
    // pozycja z GPS „teraz”
    fix(lat, lng, { accuracy = 10, speed = null } = {}) {
      geo.handlers.success({
        coords: { latitude: lat, longitude: lng, accuracy, speed, heading: null },
        timestamp: t,
      });
    },
    geoError(code) { geo.handlers.error({ code }); },
    setVisibility(value) {
      env.doc.visibilityState = value;
      handlers.doc.visibilitychange?.();
    },
  };
}

export const httpError = (status, code) => Object.assign(new Error(`HTTP ${status}`), { status, code });
export const networkError = () => Object.assign(new Error('Network Error'), { status: null, code: null });
