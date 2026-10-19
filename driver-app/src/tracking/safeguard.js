// Zabezpieczenie przed zapomnieniem „Zakończ trasę” (WYTYCZNE rozdz. 6): lokalizacja nie może lecieć w nieskończoność.
// Zadanie w tle zatrzymuje się samo po twardym limicie od startu albo po zadanym czasie od odhaczenia ostatniego przystanku.

import { AFTER_ALL_DONE_MS, MAX_TRACKING_MS } from './config.js';

/** Zwraca powód zatrzymania ('max-duration' | 'after-all-done') albo null. */
export function autoStopReason(session, now = Date.now(), limits = {}) {
  if (!session) return null;
  const maxMs = limits.maxTrackingMs ?? MAX_TRACKING_MS;
  const doneMs = limits.afterAllDoneMs ?? AFTER_ALL_DONE_MS;
  if (session.startedAt != null && now - session.startedAt > maxMs) return 'max-duration';
  if (session.allDoneAt != null && now - session.allDoneAt > doneMs) return 'after-all-done';
  return null;
}
