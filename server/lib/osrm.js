// Dwa źródła dystansu:
// 1. OSRM — realny dystans/czas po drogach dla całej trasy (wywoływane raz).
// 2. Haversine — przyrost przebytego dystansu między kolejnymi punktami GPS (lokalnie, bez API).
//
// OSRM_BASE_URL pozwala podmienić publiczny serwer na własny kontener Docker.

const OSRM_BASE_URL = process.env.OSRM_BASE_URL || 'https://router.project-osrm.org';
const OSRM_TIMEOUT_MS = Number(process.env.OSRM_TIMEOUT_MS) || 12_000;

// Odległość haversine (metry) między dwoma punktami {lat,lng}.
function haversineMeters(a, b) {
  if (!a || !b || a.lat == null || a.lng == null || b.lat == null || b.lng == null) return 0;
  const R = 6371000; // m
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Wywołuje OSRM i zwraca { distanceMeters, durationSec } dla sekwencji przystanków.
// Rzuca błąd, gdy OSRM niedostępny — wywołujący powinien obsłużyć (fallback = null).
async function computeRouteDistance(stops, { includeGeometry = false } = {}) {
  const coords = (stops || [])
    .filter((s) => s && s.lat != null && s.lng != null)
    .map((s) => `${s.lng},${s.lat}`);
  if (coords.length < 2) return { distanceMeters: 0, durationSec: 0 };

  const geometryParams = includeGeometry ? 'overview=full&geometries=geojson' : 'overview=false';
  const url = `${OSRM_BASE_URL}/route/v1/driving/${coords.join(';')}?${geometryParams}`;
  const resp = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(OSRM_TIMEOUT_MS),
  });
  if (!resp.ok) {
    throw new Error(`OSRM HTTP ${resp.status}`);
  }
  const data = await resp.json();
  if (data.code !== 'Ok' || !data.routes?.length) {
    throw new Error(`OSRM code: ${data.code || 'unknown'}`);
  }
  const route = data.routes[0];
  return {
    distanceMeters: Math.round(route.distance || 0),
    durationSec: Math.round(route.duration || 0),
    coordinates: includeGeometry ? (route.geometry?.coordinates || []) : undefined,
  };
}

module.exports = { haversineMeters, computeRouteDistance, OSRM_BASE_URL };
