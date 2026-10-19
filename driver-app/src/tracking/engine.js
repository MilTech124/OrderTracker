// Silnik obsługi lokalizacji w aplikacji natywnej: wywoływany przez zadanie w tle (i testy) dla każdej paczki
// pozycji z systemu. Zastępuje część `onFix` + `shouldRecord` + `record` z kontrolera PWA (te same reguły).
// Niezależny od Reacta i modułów natywnych — zależności są wstrzykiwane.

import { POLICY, shouldRecord } from './recordPolicy.js';
import { autoStopReason } from './safeguard.js';

const finite = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/**
 * Zamienia lokalizację z expo-location na punkt w formacie serwera (normalizePoints):
 * ts w ms, speed w m/s (≥ 0), heading 0–360. Wartości ujemne (−1 = „brak”) zamieniamy na null.
 */
export function toPoint(location, now = Date.now()) {
  const c = location?.coords || location || {};
  const lat = finite(c.latitude ?? c.lat);
  const lng = finite(c.longitude ?? c.lng);
  if (lat === null || lng === null) return null;
  const speed = finite(c.speed);
  const heading = finite(c.heading);
  const accuracy = finite(c.accuracy);
  return {
    lat,
    lng,
    accuracy: accuracy !== null && accuracy >= 0 ? accuracy : null,
    speed: speed !== null && speed >= 0 ? speed : null,
    heading: heading !== null && heading >= 0 && heading <= 360 ? heading : null,
    ts: finite(location?.timestamp) ?? now,
  };
}

/**
 * @param {object} deps
 * @param {import('./trackingSession.js').createSessionStore extends (...a: any) => infer R ? R : never} deps.sessions
 * @param {import('./positionQueue.js').PositionQueue} deps.queue
 * @param {{ flush: Function }} deps.flusher
 * @param {(reason: string) => Promise<void> | void} deps.onStop  zatrzymanie usługi lokalizacji
 */
export function createEngine({ sessions, queue, flusher, onStop, now = () => Date.now(), policy = POLICY }) {
  /** Przetwarza paczkę lokalizacji; zwraca { recorded, stopped }. */
  async function handleLocations(locations) {
    const session = await sessions.get();
    if (!session || session.paused === 'premium' || session.paused === 'route-closed' || session.paused === 'timeout') {
      return { recorded: 0, stopped: false, inactive: true };
    }

    const reason = autoStopReason(session, now());
    if (reason) {
      await sessions.patch({ paused: 'timeout' });
      await onStop(reason);
      return { recorded: 0, stopped: true, reason };
    }

    const points = (locations || [])
      .map((l) => toPoint(l, now()))
      .filter(Boolean)
      .sort((a, b) => a.ts - b.ts);

    let lastRecorded = session.lastRecorded;
    let lastFix = session.lastFix;
    let recorded = 0;
    for (const point of points) {
      lastFix = point;
      if (shouldRecord(lastRecorded, point, policy)) {
        await queue.push(session.routeId, point);
        lastRecorded = point;
        recorded += 1;
      }
    }
    if (points.length) {
      await sessions.patch({ lastFix, lastFixAt: now(), lastRecorded });
    }

    const result = await flusher.flush();
    return { recorded, stopped: !!result.stopped };
  }

  return { handleLocations };
}
