// Funkcje geograficzne używane przez routing, optymalizator i śledzenie GPS.
// Moduł jest czysty (bez I/O) — łatwo go testować i współdzielić.

const EARTH_RADIUS_M = 6371000;

function isCoord(point) {
  return !!point && Number.isFinite(point.lat) && Number.isFinite(point.lng);
}

// Odległość haversine (metry) między dwoma punktami {lat,lng}.
// Zwraca 0, gdy któryś punkt nie ma współrzędnych (zachowanie z poprzedniej wersji).
function haversineMeters(a, b) {
  if (!isCoord(a) || !isCoord(b)) return 0;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

// Uproszczenie linii [[lng,lat],...] algorytmem Douglasa-Peuckera (wersja iteracyjna,
// bez rekurencji — długie trasy mają dziesiątki tysięcy punktów). Tolerancja w metrach.
// Pierwszy i ostatni punkt zawsze zostają. Kształt trasy nie zmienia się w sposób
// widoczny na mapie, a rozmiar dokumentu spada kilkukrotnie.
function simplifyPath(coords, toleranceMeters = 5) {
  const n = Array.isArray(coords) ? coords.length : 0;
  if (n <= 2 || !(toleranceMeters > 0)) return Array.isArray(coords) ? coords.slice() : [];

  // Rzut równoprostokątny wokół pierwszego punktu — wystarczający dla odcinków trasy.
  const lat0 = (coords[0][1] * Math.PI) / 180;
  const kx = 111320 * Math.cos(lat0);
  const ky = 110540;
  const xs = new Float64Array(n);
  const ys = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    xs[i] = coords[i][0] * kx;
    ys[i] = coords[i][1] * ky;
  }

  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const tol2 = toleranceMeters * toleranceMeters;
  const stack = [[0, n - 1]];

  while (stack.length) {
    const [a, b] = stack.pop();
    if (b - a < 2) continue;
    const ax = xs[a];
    const ay = ys[a];
    const dx = xs[b] - ax;
    const dy = ys[b] - ay;
    const len2 = dx * dx + dy * dy;
    let maxD2 = 0;
    let idx = -1;
    for (let i = a + 1; i < b; i++) {
      let d2;
      if (len2 === 0) {
        const ex = xs[i] - ax;
        const ey = ys[i] - ay;
        d2 = ex * ex + ey * ey;
      } else {
        let t = ((xs[i] - ax) * dx + (ys[i] - ay) * dy) / len2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = xs[i] - (ax + t * dx);
        const ey = ys[i] - (ay + t * dy);
        d2 = ex * ex + ey * ey;
      }
      if (d2 > maxD2) {
        maxD2 = d2;
        idx = i;
      }
    }
    if (idx !== -1 && maxD2 > tol2) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }

  const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(coords[i]);
  return out;
}

module.exports = { EARTH_RADIUS_M, isCoord, haversineMeters, simplifyPath };
