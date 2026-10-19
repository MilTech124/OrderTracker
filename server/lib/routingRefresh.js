// Decyzja, czy przeliczać pozostałą drogę (OSRM) dla trasy w realizacji. OSRM to najdroższy
// element ścieżki „na żywo”, więc nie pytamy go, gdy kierowca prawie się nie ruszył.
const { haversineMeters } = require('./geometry');

const MIN_INTERVAL_MS = 60_000; // nigdy częściej niż raz na minutę
const IDLE_INTERVAL_MS = 3 * 60_000; // kierowca stoi (np. u klienta) — wystarczy co 3 min
const MOVED_METERS = 300; // przesunięcie, od którego ETA warto przeliczyć

function shouldRefreshRouting({ lastRoutingAt, lastRoutingFrom, location, now = Date.now() }) {
  if (!lastRoutingAt) return true;
  const age = now - new Date(lastRoutingAt).getTime();
  if (!Number.isFinite(age) || age >= IDLE_INTERVAL_MS) return true;
  if (age < MIN_INTERVAL_MS) return false;
  if (!lastRoutingFrom || lastRoutingFrom.lat == null || !location) return true;
  return haversineMeters(lastRoutingFrom, location) >= MOVED_METERS;
}

module.exports = { shouldRefreshRouting, MIN_INTERVAL_MS, IDLE_INTERVAL_MS, MOVED_METERS };
