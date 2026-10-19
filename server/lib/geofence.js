// Wykrywanie „kierowca jest na miejscu” (geofence) na podstawie kolejnych pozycji GPS.
// Czysty moduł — przyjmuje przystanki i pozycje, zwraca wykryte przyjazdy.

const { haversineMeters, isCoord } = require('./geometry');

const ARRIVAL_MIN_RADIUS_M = 75;
const ARRIVAL_MAX_RADIUS_M = 200;
const ARRIVAL_ACCURACY_FACTOR = 1.5;
const ARRIVAL_MIN_GAP_S = 15; // dwa fixy w promieniu, odległe od siebie o co najmniej tyle
const ARRIVAL_MAX_SPEED_MPS = 3; // ≈ 11 km/h — szybsza jazda to przejazd obok, nie postój

// Promień „na miejscu” rośnie z niedokładnością GPS (w mieście dokładność bywa 30–50 m).
function arrivalRadius(accuracy) {
  const a = Number.isFinite(accuracy) && accuracy > 0 ? accuracy : 0;
  return Math.min(ARRIVAL_MAX_RADIUS_M, Math.max(ARRIVAL_MIN_RADIUS_M, a * ARRIVAL_ACCURACY_FACTOR));
}

const isMoving = (fix) => Number.isFinite(fix.speed) && fix.speed > ARRIVAL_MAX_SPEED_MPS;

// stops — [{lat,lng,completedAt,arrivedAt}] (kolejność jak w trasie),
// fixes — [{lat,lng,ts(ms),accuracy,speed}] rosnąco po czasie,
// prev  — ostatni fix sprzed tej paczki (albo null).
// Przyjazd = dwa kolejne fixy (≥15 s odstępu) w promieniu nieukończonego przystanku, w którym
// kierowca stoi lub jedzie wolno. Zwraca [{ index, at: Date }] — pierwszy przyjazd na przystanek;
// czas przyjazdu to czas wcześniejszego z dwóch fixów.
function detectArrivals({ stops, fixes, prev = null }) {
  const arrivals = new Map();
  let last = prev;
  for (const fix of fixes) {
    if (last && (fix.ts - last.ts) / 1000 >= ARRIVAL_MIN_GAP_S && !isMoving(fix) && !isMoving(last)) {
      const radius = arrivalRadius(Math.max(fix.accuracy || 0, last.accuracy || 0));
      for (let i = 0; i < stops.length; i += 1) {
        const stop = stops[i];
        if (arrivals.has(i) || stop.completedAt || stop.arrivedAt || !isCoord(stop)) continue;
        if (haversineMeters(stop, fix) <= radius && haversineMeters(stop, last) <= radius) {
          arrivals.set(i, new Date(last.ts));
        }
      }
    }
    last = fix;
  }
  return [...arrivals.entries()].map(([index, at]) => ({ index, at }));
}

module.exports = {
  ARRIVAL_MIN_RADIUS_M,
  ARRIVAL_MAX_RADIUS_M,
  ARRIVAL_MIN_GAP_S,
  arrivalRadius,
  detectArrivals,
};
