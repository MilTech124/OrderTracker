// Wysyłka kolejki pozycji z klasyfikacją błędów zgodną z PWA (WYTYCZNE rozdz. 5):
//   403 PREMIUM_REQUIRED → pauza „premium” (kolejka czyszczona), 404/409 → trasa zamknięta (kolejka czyszczona),
//   401 → pauza „auth” (kolejka zostaje do ponownego logowania), 400 → paczka odrzucona przez serwer (nie ponawiamy),
//   reszta (brak sieci, 5xx, timeout) → ponowienie z wykładniczym backoffem 2 s → 60 s.
// Backoff jest TRWAŁY (attempt/nextAttemptAt w sesji), bo timery w tle są zawodne: kolejna lokalizacja sprawdza, czy próba jest należna.

import { backoffMs } from './recordPolicy.js';
import { BATCH_SIZE, MAX_FLUSH_BATCHES } from './config.js';

/** Decyzja po błędzie wysyłki: 'premium' | 'closed' | 'auth' | 'drop' | 'retry'. */
export function classifySendError(err) {
  const status = err?.status ?? null;
  const code = err?.code ?? null;
  if (status === 403 && code === 'PREMIUM_REQUIRED') return 'premium';
  if (status === 409 || status === 404) return 'closed';
  if (status === 401) return 'auth';
  if (status === 400) return 'drop';
  return 'retry';
}

/**
 * @param {object} deps
 * @param {import('./positionQueue.js').PositionQueue} deps.queue
 * @param {ReturnType<import('./trackingSession.js').createSessionStore>} deps.sessions
 * @param {(routeId: string, points: object[]) => Promise<unknown>} deps.send  rzuca Error z polami status/code
 * @param {(reason: 'premium' | 'closed') => Promise<void> | void} [deps.onStop]  zatrzymanie usługi lokalizacji
 */
export function createFlusher({ queue, sessions, send, onStop = () => {}, now = () => Date.now() }) {
  let flushing = false;

  async function stopWith(paused, reason) {
    await queue.clear((await sessions.get())?.routeId);
    await sessions.patch({ paused, lastError: null, nextAttemptAt: 0 });
    await onStop(reason);
  }

  // Zwraca { sent, remaining, stopped }.
  async function flush({ force = false } = {}) {
    if (flushing) return { sent: 0, stopped: false, skipped: 'busy' };
    const session = await sessions.get();
    if (!session || session.paused) return { sent: 0, stopped: false, skipped: 'inactive' };
    if (!force && session.nextAttemptAt && now() < session.nextAttemptAt) {
      return { sent: 0, stopped: false, skipped: 'backoff' };
    }

    flushing = true;
    let sent = 0;
    try {
      for (let i = 0; i < MAX_FLUSH_BATCHES; i += 1) {
        const batch = await queue.peek(session.routeId, BATCH_SIZE);
        if (!batch.length) break;
        try {
          await send(session.routeId, batch);
        } catch (err) {
          const action = classifySendError(err);
          if (action === 'premium') {
            await stopWith('premium', 'premium');
            return { sent, stopped: true };
          }
          if (action === 'closed') {
            await stopWith('route-closed', 'closed');
            return { sent, stopped: true };
          }
          if (action === 'auth') {
            await sessions.patch({ paused: 'auth', lastError: 'auth' });
            return { sent, stopped: false };
          }
          if (action === 'drop') {
            await queue.ack(session.routeId, batch[batch.length - 1].id);
            continue;
          }
          const fresh = (await sessions.get()) || session;
          const attempt = (fresh.attempt || 0) + 1;
          await sessions.patch({
            attempt,
            nextAttemptAt: now() + backoffMs(attempt),
            lastError: err?.status == null ? 'offline' : 'server',
          });
          return { sent, stopped: false };
        }
        await queue.ack(session.routeId, batch[batch.length - 1].id);
        sent += batch.length;
        await sessions.patch({ attempt: 0, nextAttemptAt: 0, lastError: null, lastSentAt: now() });
      }
      return { sent, stopped: false };
    } finally {
      flushing = false;
    }
  }

  return { flush };
}
