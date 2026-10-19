// Źródło: client/src/lib/geo.js — kopia dla aplikacji natywnej; zmiany w PWA odzwierciedlaj tutaj.
// Współdzielone funkcje geograficzne po stronie klienta.

const EARTH_RADIUS_M = 6371000;
const toRad = (deg) => (deg * Math.PI) / 180;

// null/undefined/'' to „brak”, a nie 0 (Number(null) === 0 był źródłem linków z punktem 0,0).
const toNum = (v) => (v === null || v === undefined || v === '' ? NaN : Number(v));

/** Punkt ma poprawne współrzędne. */
export function hasCoords(point) {
  return !!point && Number.isFinite(toNum(point.lat)) && Number.isFinite(toNum(point.lng));
}

/** Odległość haversine w metrach; Infinity, gdy któryś punkt nie ma współrzędnych. */
export function haversineMeters(a, b) {
  if (!hasCoords(a) || !hasCoords(b)) return Infinity;
  const dLat = toRad(toNum(b.lat) - toNum(a.lat));
  const dLng = toRad(toNum(b.lng) - toNum(a.lng));
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(toNum(a.lat))) * Math.cos(toRad(toNum(b.lat))) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}
