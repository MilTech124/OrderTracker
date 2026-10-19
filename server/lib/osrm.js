// Routing drogowy (OSRM) dla planowania tras i śledzenia kierowców.
//
// - routeThrough()   — trasa przez listę punktów: dystans, czas, czasy poszczególnych odcinków
//                      (legs) i geometria. Długie trasy są dzielone na paczki, więc liczba
//                      przystanków nie jest ograniczona limitem jednego zapytania.
// - durationMatrix() — macierz czasów/dystansów (do optymalizacji kolejności). Gdy OSRM jest
//                      niedostępny lub punktów jest za dużo, zwraca szacunek w linii prostej.
// - haversineMeters  — dystans w linii prostej (lokalnie, bez API).
//
// OSRM_BASE_URL pozwala podmienić publiczny serwer demonstracyjny na własną instancję.
// Uwaga: publiczny router.project-osrm.org jest przeznaczony do niekomercyjnego, lekkiego użytku
// (≤1 zapytanie/s, bez gwarancji dostępności) — produkcyjnie warto uruchomić własny OSRM.

const { haversineMeters, isCoord, simplifyPath } = require('./geometry');
const { TtlCache } = require('./ttlCache');

const intEnv = (name, fallback, min = 1) => {
  const n = Math.floor(Number(process.env[name]));
  return Number.isFinite(n) && n >= min ? n : fallback;
};

const OSRM_BASE_URL = (process.env.OSRM_BASE_URL || 'https://router.project-osrm.org').replace(/\/+$/, '');
const OSRM_TIMEOUT_MS = intEnv('OSRM_TIMEOUT_MS', 8000);
const OSRM_MAX_COORDS = intEnv('OSRM_MAX_COORDS', 80, 3); // punkty w jednym zapytaniu /route
const OSRM_MAX_TABLE = intEnv('OSRM_MAX_TABLE', 100, 3); // punkty w jednym zapytaniu /table
const OSRM_RETRIES = intEnv('OSRM_RETRIES', 1, 0);
const OSRM_CONCURRENCY = intEnv('OSRM_CONCURRENCY', 2);
const OSRM_USER_AGENT = process.env.OSRM_USER_AGENT || 'order-tracker/1.0 (route planning)';
const ROUTE_SIMPLIFY_M = Number(process.env.ROUTE_SIMPLIFY_M) >= 0 ? Number(process.env.ROUTE_SIMPLIFY_M) : 5;

// Szacunek, gdy OSRM nie odpowiada: linia prosta × współczynnik objazdu, stała prędkość.
const ESTIMATE_DETOUR = 1.3;
const ESTIMATE_SPEED_MPS = 45 / 3.6;

class OsrmError extends Error {
  constructor(message, { status = null, code = null, retryable } = {}) {
    super(message);
    this.name = 'OsrmError';
    this.status = status;
    this.code = code;
    if (retryable !== undefined) this.retryable = retryable;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Ograniczenie współbieżności zapytań do OSRM (per instancja).
let activeRequests = 0;
const waiting = [];
async function withSlot(task) {
  if (activeRequests >= OSRM_CONCURRENCY) await new Promise((resolve) => waiting.push(resolve));
  activeRequests += 1;
  try {
    return await task();
  } finally {
    activeRequests -= 1;
    const next = waiting.shift();
    if (next) next();
  }
}

async function fetchOsrm(path) {
  let lastErr;
  for (let attempt = 0; attempt <= OSRM_RETRIES; attempt += 1) {
    try {
      const resp = await fetch(`${OSRM_BASE_URL}${path}`, {
        headers: { Accept: 'application/json', 'User-Agent': OSRM_USER_AGENT },
        signal: AbortSignal.timeout(OSRM_TIMEOUT_MS),
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data.code && data.code !== 'Ok') {
          throw new OsrmError(`OSRM code: ${data.code}`, { code: data.code, retryable: false });
        }
        return data;
      }
      let code = null;
      try {
        code = (await resp.json())?.code || null;
      } catch {
        // brak ciała JSON — zostaje sam status HTTP
      }
      throw new OsrmError(`OSRM HTTP ${resp.status}${code ? ` (${code})` : ''}`, {
        status: resp.status,
        code,
        retryable: resp.status >= 500 || resp.status === 429,
      });
    } catch (err) {
      lastErr = err;
      const retryable = err.retryable !== undefined
        ? err.retryable
        : err.name === 'TimeoutError' || err.name === 'AbortError' || err instanceof TypeError;
      if (!retryable || attempt === OSRM_RETRIES) break;
      await sleep(300 * (attempt + 1));
    }
  }
  throw lastErr;
}

const toCoordString = (points) => points.map((p) => `${p.lng},${p.lat}`).join(';');

// ── Trasa przez punkty ────────────────────────────────────────────────────────

async function routeChunk(chunk, geometry) {
  const query = geometry ? 'overview=full&geometries=geojson&steps=false' : 'overview=false&steps=false';
  const data = await withSlot(() => fetchOsrm(
    `/route/v1/driving/${toCoordString(chunk.map((c) => c.p))}?${query}`
  ));
  const route = data.routes?.[0];
  if (!route) throw new OsrmError('OSRM: brak trasy', { code: 'NoRoute', retryable: false });
  return {
    distance: route.distance || 0,
    duration: route.duration || 0,
    legs: (route.legs || []).map((l) => ({
      distanceMeters: Math.round(l.distance || 0),
      durationSec: Math.round(l.duration || 0),
    })),
    coordinates: geometry ? (route.geometry?.coordinates || []) : undefined,
  };
}

// Zwraca:
//   { distanceMeters, durationSec, legs:[{distanceMeters,durationSec,fromIndex,toIndex}],
//     coordinates (gdy geometry), skipped:[indeksy punktów bez współrzędnych] }
// Indeksy w legs/skipped odnoszą się do tablicy wejściowej `points`.
// Punkty bez współrzędnych są pomijane (a nie traktowane jako 0,0). Rzuca błąd, gdy OSRM
// jest niedostępny — wywołujący powinien obsłużyć (np. przejść na szacunek).
async function routeThroughUncached(points, { geometry = false, simplifyMeters = ROUTE_SIMPLIFY_M } = {}) {
  const valid = [];
  const skipped = [];
  (points || []).forEach((p, index) => {
    if (isCoord(p)) valid.push({ p, index });
    else skipped.push(index);
  });

  if (valid.length < 2) {
    return {
      distanceMeters: 0,
      durationSec: 0,
      legs: [],
      coordinates: geometry ? [] : undefined,
      skipped,
    };
  }

  // Paczki po OSRM_MAX_COORDS punktów, kolejna zaczyna się w ostatnim punkcie poprzedniej.
  const chunks = [];
  for (let start = 0; start < valid.length - 1;) {
    const end = Math.min(start + OSRM_MAX_COORDS - 1, valid.length - 1);
    chunks.push(valid.slice(start, end + 1));
    start = end;
  }

  const parts = await Promise.all(chunks.map((chunk) => routeChunk(chunk, geometry)));

  const legs = [];
  let coordinates = [];
  let distance = 0;
  let duration = 0;
  parts.forEach((part, idx) => {
    distance += part.distance;
    duration += part.duration;
    part.legs.forEach((leg) => legs.push(leg));
    if (geometry) {
      // pierwszy punkt kolejnej paczki to ten sam punkt, w którym skończyła się poprzednia
      coordinates = coordinates.concat(idx === 0 ? part.coordinates : part.coordinates.slice(1));
    }
  });
  legs.forEach((leg, k) => {
    leg.fromIndex = valid[k]?.index ?? null;
    leg.toIndex = valid[k + 1]?.index ?? null;
  });

  return {
    distanceMeters: Math.round(distance),
    durationSec: Math.round(duration),
    legs,
    coordinates: geometry ? simplifyPath(coordinates, simplifyMeters) : undefined,
    skipped,
  };
}

// Zgodny wstecznie wrapper: { distanceMeters, durationSec, coordinates? }.
// Rzuca błąd, gdy OSRM niedostępny — wywołujący powinien obsłużyć (fallback = null).
async function computeRouteDistance(stops, { includeGeometry = false } = {}) {
  const result = await routeThrough(stops, { geometry: includeGeometry });
  return {
    distanceMeters: result.distanceMeters,
    durationSec: result.durationSec,
    coordinates: includeGeometry ? result.coordinates : undefined,
    legs: result.legs,
  };
}

// ── Szacunek w linii prostej ──────────────────────────────────────────────────

function estimateLeg(a, b) {
  const meters = haversineMeters(a, b) * ESTIMATE_DETOUR;
  return { distanceMeters: Math.round(meters), durationSec: Math.round(meters / ESTIMATE_SPEED_MPS) };
}

// Odcinki między kolejnymi punktami (wszystkie muszą mieć współrzędne).
function estimateLegs(points) {
  const legs = [];
  for (let i = 0; i < points.length - 1; i += 1) legs.push(estimateLeg(points[i], points[i + 1]));
  return legs;
}

function estimateMatrix(points) {
  const n = points.length;
  const durations = [];
  const distances = [];
  for (let i = 0; i < n; i += 1) {
    durations.push(new Array(n).fill(0));
    distances.push(new Array(n).fill(0));
    for (let j = 0; j < n; j += 1) {
      if (i === j) continue;
      const leg = estimateLeg(points[i], points[j]);
      durations[i][j] = leg.durationSec;
      distances[i][j] = leg.distanceMeters;
    }
  }
  return { durations, distances };
}

// ── Macierz czasów ────────────────────────────────────────────────────────────

async function routeThrough(points, options = {}) {
  const valid = (points || []).filter(isCoord);
  if (valid.length < 2) return routeThroughUncached(points, options);
  const key = [
    options.geometry ? 'g' : 'n', options.simplifyMeters ?? ROUTE_SIMPLIFY_M,
    ...(points || []).map((p) => (isCoord(p) ? `${Number(p.lat).toFixed(5)},${Number(p.lng).toFixed(5)}` : 'x')),
  ].join('|');
  const hit = routeCache.get(key);
  if (hit) return structuredClone(hit);
  const result = await routeThroughUncached(points, options);
  routeCache.set(key, structuredClone(result));
  return result;
}

// Trasa z manewrami (turn-by-turn) do mini-nawigacji kierowcy: pozycja → jeden przystanek.
// Nie przechodzi przez routeThrough (cache po punktach start nie ma sensu — pozycja ciągle się zmienia).
// Zwraca { distanceMeters, durationSec, coordinates:[[lng,lat]], steps:[{type,modifier,exit,name,distance,location}] }.
async function routeSteps(from, to) {
  if (!isCoord(from) || !isCoord(to)) throw new OsrmError('OSRM: brak współrzędnych', { code: 'InvalidQuery', retryable: false });
  const data = await withSlot(() => fetchOsrm(
    `/route/v1/driving/${toCoordString([from, to])}?overview=full&geometries=geojson&steps=true`
  ));
  const route = data.routes?.[0];
  if (!route) throw new OsrmError('OSRM: brak trasy', { code: 'NoRoute', retryable: false });
  const steps = (route.legs || []).flatMap((leg) => leg.steps || []).map((s) => ({
    type: s.maneuver?.type || 'turn',
    modifier: s.maneuver?.modifier || null,
    exit: s.maneuver?.exit ?? null,
    name: s.name || '',
    distance: Math.round(s.distance || 0),
    location: s.maneuver?.location || null, // [lng, lat] — gdzie manewr się zaczyna
  }));
  return {
    distanceMeters: Math.round(route.distance || 0),
    durationSec: Math.round(route.duration || 0),
    coordinates: simplifyPath(route.geometry?.coordinates || [], ROUTE_SIMPLIFY_M),
    steps,
  };
}

const matrixCache = new TtlCache({ ttlMs: 10 * 60_000, max: 50 });
// Wyniki /route dla tych samych punktów (ponowne przeliczenia w planerze, odświeżanie szczegółów trasy).
const routeCache = new TtlCache({ ttlMs: 10 * 60_000, max: 100 });

// points: tablica {lat,lng} (wszystkie muszą mieć współrzędne).
// Zwraca { durations[n][n] (s), distances[n][n] (m), engine:'osrm'|'estimate', warnings[] }.
async function durationMatrix(points) {
  if (!points.every(isCoord)) {
    throw new Error('durationMatrix: wszystkie punkty muszą mieć współrzędne');
  }
  const n = points.length;
  if (n === 0) return { durations: [], distances: [], engine: 'osrm', warnings: [] };
  if (n === 1) return { durations: [[0]], distances: [[0]], engine: 'osrm', warnings: [] };

  const key = points.map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(';');
  const cached = matrixCache.get(key);
  if (cached) return cached;

  if (n > OSRM_MAX_TABLE) {
    return {
      ...estimateMatrix(points),
      engine: 'estimate',
      warnings: [
        `Punktów jest więcej niż ${OSRM_MAX_TABLE} — kolejność ustalono na podstawie odległości w linii prostej (szacunek).`,
      ],
    };
  }

  try {
    const data = await withSlot(() => fetchOsrm(
      `/table/v1/driving/${toCoordString(points)}?annotations=duration,distance`
    ));
    if (!Array.isArray(data.durations) || data.durations.length !== n) {
      throw new OsrmError('OSRM: nieprawidłowa macierz czasów', { retryable: false });
    }
    const est = estimateMatrix(points);
    const pick = (matrix, fallback) => matrix.map((row, i) => row.map((v, j) => (
      i === j ? 0 : Number.isFinite(v) ? v : fallback[i][j]
    )));
    const result = {
      durations: pick(data.durations, est.durations),
      distances: Array.isArray(data.distances) ? pick(data.distances, est.distances) : est.distances,
      engine: 'osrm',
      warnings: [],
    };
    matrixCache.set(key, result);
    return result;
  } catch (err) {
    console.warn('OSRM /table niedostępny, używam szacunku:', err.message);
    return {
      ...estimateMatrix(points),
      engine: 'estimate',
      failed: true,
      warnings: ['Serwer tras jest chwilowo niedostępny — czasy i kolejność są szacunkowe (linia prosta).'],
    };
  }
}

function clearCaches() {
  matrixCache.clear();
  routeCache.clear();
}

module.exports = {
  haversineMeters,
  computeRouteDistance,
  routeThrough,
  routeSteps,
  durationMatrix,
  estimateMatrix,
  estimateLegs,
  estimateLeg,
  clearCaches,
  OsrmError,
  OSRM_BASE_URL,
  OSRM_MAX_COORDS,
  OSRM_MAX_TABLE,
};
