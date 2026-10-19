// Świeżość sygnału GPS pojazdu — te same progi co na serwerze (server/lib/fleet.js).
export const LIVE_MS = 2 * 60_000; // młodszy niż 2 min = „na żywo”
export const STALE_MS = 10 * 60_000; // do 10 min = „nieaktualny”, powyżej = „brak sygnału”

/** 'live' | 'stale' | 'offline' | 'none' (brak jakiejkolwiek pozycji). */
export function freshnessOf(timestamp, now = Date.now()) {
  if (!timestamp) return 'none';
  const age = now - new Date(timestamp).getTime();
  if (!Number.isFinite(age)) return 'none';
  if (age <= LIVE_MS) return 'live';
  if (age <= STALE_MS) return 'stale';
  return 'offline';
}

export const FRESHNESS_LABEL = {
  live: 'na żywo',
  stale: 'nieaktualny',
  offline: 'brak sygnału',
  none: 'brak pozycji',
};
