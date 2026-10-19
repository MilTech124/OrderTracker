// Trwała sesja śledzenia: jedyne źródło prawdy dla zadania w tle i interfejsu. Zapisana w kv (SQLite),
// bo zadanie w tle może działać w osobnym kontekście JS niż ekrany. Zmiany idą jedna po drugiej (łańcuch obietnic),
// żeby równoległe `patch` nie nadpisywały się nawzajem.

const KEY = 'tracking.session';

/**
 * Sesja: { routeId, driverId, startedAt, paused, attempt, nextAttemptAt, lastSentAt, lastError,
 *          lastRecorded, lastFix, lastFixAt, allDoneAt }
 *  - paused: null | 'premium' | 'route-closed' | 'auth' | 'timeout'
 *  - lastError: null | 'offline' | 'server' | 'auth'
 */
export function createSessionStore(kv) {
  const listeners = new Set();
  let chain = Promise.resolve();

  const notify = (session) => listeners.forEach((fn) => fn(session));
  // Błąd jednej zmiany nie może zablokować kolejnych, ale wywołujący go zobaczy.
  const run = (task) => {
    const result = chain.then(task);
    chain = result.catch(() => {});
    return result;
  };

  return {
    get: () => kv.get(KEY),

    /** Zaczyna nową sesję dla trasy (zastępuje poprzednią). */
    start({ routeId, driverId, now }) {
      const session = {
        routeId,
        driverId,
        startedAt: now,
        paused: null,
        attempt: 0,
        nextAttemptAt: 0,
        lastSentAt: null,
        lastError: null,
        lastRecorded: null,
        lastFix: null,
        lastFixAt: null,
        allDoneAt: null,
      };
      return run(async () => {
        await kv.set(KEY, session);
        notify(session);
        return session;
      });
    },

    /** Scala zmiany z bieżącą sesją (obiekt albo funkcja zwracająca obiekt); bez sesji zwraca null. */
    patch(partial) {
      return run(async () => {
        const current = await kv.get(KEY);
        if (!current) return null;
        const next = { ...current, ...(typeof partial === 'function' ? partial(current) : partial) };
        await kv.set(KEY, next);
        notify(next);
        return next;
      });
    },

    clear() {
      return run(async () => {
        await kv.del(KEY);
        notify(null);
      });
    },

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
