// Przetwarzanie paczki pozycji GPS (telefon kierowcy lub lokalizator w pojeździe) na JEDNO
// atomowe polecenie aktualizacji trasy. Dzięki temu zapis nie wymaga wczytania i zapisania
// całego dokumentu (brak VersionError przy równoległych odhaczeniach/edycjach), a odpowiedź
// jest mała. Moduł jest czysty — nie dotyka bazy ani OSRM.

const { haversineMeters } = require('./geometry');
const { detectArrivals } = require('./geofence');

const TRACK_MAX = 500;
const MAX_BATCH = 50;
const FUTURE_TOLERANCE_MS = 5 * 60_000;
const MAX_AGE_MS = 6 * 3_600_000;
const MAX_ACCURACY_M = 1000;
const MAX_PLAUSIBLE_SPEED_MPS = 70; // ≈ 250 km/h
const TRACK_MIN_STEP_M = 5;

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

function parseTime(value, now) {
  if (value === undefined || value === null || value === '') return now;
  const ms = typeof value === 'number' ? value : new Date(value).getTime();
  if (!Number.isFinite(ms)) return now;
  return ms > now + FUTURE_TOLERANCE_MS ? now : ms; // zegar urządzenia „do przodu” → czas serwera
}

// Waliduje i normalizuje surowe punkty. Zwraca { points (rosnąco po czasie, bez duplikatów),
// rejected: [{index, reason}] }.
function normalizePoints(rawPoints, now = Date.now()) {
  const points = [];
  const rejected = [];
  (Array.isArray(rawPoints) ? rawPoints : []).slice(0, MAX_BATCH).forEach((raw, index) => {
    if (!raw || typeof raw !== 'object') return rejected.push({ index, reason: 'invalid' });
    const { lat, lng } = raw;
    if (!isNum(lat) || lat < -90 || lat > 90 || !isNum(lng) || lng < -180 || lng > 180) {
      return rejected.push({ index, reason: 'coordinates' });
    }
    const accuracy = raw.accuracy === undefined || raw.accuracy === null ? null : raw.accuracy;
    if (accuracy !== null && (!isNum(accuracy) || accuracy < 0 || accuracy > MAX_ACCURACY_M)) {
      return rejected.push({ index, reason: 'accuracy' });
    }
    const ts = parseTime(raw.ts ?? raw.recordedAt, now);
    if (ts < now - MAX_AGE_MS) return rejected.push({ index, reason: 'too_old' });
    points.push({
      lat,
      lng,
      accuracy,
      ts,
      heading: isNum(raw.heading) && raw.heading >= 0 && raw.heading <= 360 ? raw.heading : null,
      speed: isNum(raw.speed) && raw.speed >= 0 && raw.speed <= 100 ? raw.speed : null,
    });
  });

  points.sort((a, b) => a.ts - b.ts);
  const unique = points.filter((p, i) => i === 0 || p.ts !== points[i - 1].ts || p.lat !== points[i - 1].lat || p.lng !== points[i - 1].lng);
  return { points: unique, rejected };
}

// route — migawka trasy: { currentLocation, stops[{lat,lng,completedAt,arrivedAt}] }.
// Zwraca { update, current, arrivals, accepted, stale, distanceAdded } — gdy nic nie
// zostało przyjęte, `update` jest null.
function planPositionUpdate({ route, points, now = Date.now(), source = 'phone' }) {
  const loc = route.currentLocation || {};
  const prevTs = loc.recordedAt ? new Date(loc.recordedAt).getTime() : null;
  let prev = loc.lat != null && loc.lng != null && prevTs !== null && Number.isFinite(prevTs)
    ? { lat: loc.lat, lng: loc.lng, ts: prevTs, accuracy: loc.accuracy ?? null, speed: loc.speed ?? null }
    : null;
  const initialPrev = prev;

  const accepted = [];
  const trackPoints = [];
  let distanceAdded = 0;
  let stale = 0;

  for (const p of points) {
    // Starsze niż ostatnia znana pozycja (np. równoległe źródło) — nie cofamy „bieżącej”.
    if (prev && p.ts <= prev.ts) {
      stale += 1;
      continue;
    }
    if (prev) {
      const displacement = haversineMeters(prev, p);
      const elapsedSec = Math.max(1, (p.ts - prev.ts) / 1000);
      const plausible = displacement / elapsedSec <= MAX_PLAUSIBLE_SPEED_MPS;
      const noiseThreshold = Math.max(5, Math.min(30, (p.accuracy || 0) * 0.25));
      if (plausible && displacement >= noiseThreshold) distanceAdded += displacement;
      if (displacement >= TRACK_MIN_STEP_M) trackPoints.push({ lat: p.lat, lng: p.lng, ts: new Date(p.ts), speed: p.speed });
    } else {
      trackPoints.push({ lat: p.lat, lng: p.lng, ts: new Date(p.ts), speed: p.speed });
    }
    accepted.push(p);
    prev = p;
  }

  if (!accepted.length) {
    return { update: null, current: null, arrivals: [], accepted: 0, stale, distanceAdded: 0 };
  }

  const last = accepted[accepted.length - 1];
  const current = {
    lat: last.lat,
    lng: last.lng,
    heading: last.heading,
    speed: last.speed,
    accuracy: last.accuracy,
    recordedAt: new Date(last.ts),
    receivedAt: new Date(now),
    source,
  };

  const update = {
    $set: { currentLocation: current, lastPositionAt: new Date(now) },
  };
  if (distanceAdded > 0) update.$inc = { distanceTraveledMeters: Math.round(distanceAdded) };
  if (trackPoints.length) update.$push = { track: { $each: trackPoints, $slice: -TRACK_MAX } };

  const arrivals = detectArrivals({ stops: route.stops || [], fixes: accepted, prev: initialPrev });

  return { update, current, arrivals, accepted: accepted.length, stale, distanceAdded };
}

module.exports = { TRACK_MAX, MAX_BATCH, normalizePoints, planPositionUpdate };
