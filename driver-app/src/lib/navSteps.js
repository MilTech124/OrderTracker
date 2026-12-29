// Mini-nawigacja w aplikacji: teksty manewrów po polsku i czysta logika postępu (bez React/Expo — testowalna).
// Dane (kroki OSRM) przychodzą z GET /api/driver/routes/:id/navigation. Źródło tekstów: client/src/lib/navSteps.js.

import { haversineMeters } from './geo.js';

export const OFF_ROUTE_M = 80; // dalej od trasy niż tyle → przeliczamy
export const MANEUVER_PASSED_M = 30; // bliżej manewru niż tyle → uznajemy go za wykonany
export const ARRIVED_M = 60; // bliżej przystanku niż tyle → „jesteś na miejscu”

const MODIFIER_PL = {
  left: 'w lewo',
  right: 'w prawo',
  'slight left': 'lekko w lewo',
  'slight right': 'lekko w prawo',
  'sharp left': 'ostro w lewo',
  'sharp right': 'ostro w prawo',
};

const ROUNDABOUT_TYPES = new Set(['roundabout', 'rotary', 'roundabout turn', 'exit rotary', 'exit roundabout']);

/** Ikona manewru: 'up' | 'upLeft' | 'upRight' | 'left' | 'right' | 'uturn' | 'roundabout' | 'arrive'. */
export function stepIcon(step) {
  if (!step) return 'up';
  if (step.type === 'arrive') return 'arrive';
  if (ROUNDABOUT_TYPES.has(step.type)) return 'roundabout';
  switch (step.modifier) {
    case 'left':
    case 'sharp left': return 'left';
    case 'right':
    case 'sharp right': return 'right';
    case 'slight left': return 'upLeft';
    case 'slight right': return 'upRight';
    case 'uturn': return 'uturn';
    default: return 'up';
  }
}

export function stepText(step) {
  if (!step) return '';
  const mod = MODIFIER_PL[step.modifier];
  const street = step.name ? ` w ${step.name}` : '';
  if (ROUNDABOUT_TYPES.has(step.type)) {
    return step.exit ? `Na rondzie zjedź ${step.exit}. zjazdem` : 'Wjedź na rondo';
  }
  switch (step.type) {
    case 'depart': return 'Ruszaj';
    case 'arrive':
      if (step.modifier === 'left') return 'Cel po lewej stronie';
      if (step.modifier === 'right') return 'Cel po prawej stronie';
      return 'Cel przed Tobą';
    case 'fork': return `Na rozwidleniu trzymaj się ${step.modifier?.includes('left') ? 'lewej' : 'prawej'}`;
    case 'merge': return 'Włącz się do ruchu';
    case 'end of road': return mod ? `Na końcu drogi skręć ${mod}` : 'Na końcu drogi skręć';
    case 'on ramp':
    case 'off ramp': return mod ? `Zjedź ${mod}` : 'Zjedź z drogi';
    case 'continue':
    case 'new name': return step.modifier === 'uturn' ? 'Zawróć' : `Jedź prosto${street}`;
    default:
      if (step.modifier === 'uturn') return 'Zawróć';
      if (step.modifier === 'straight' || !mod) return `Jedź prosto${street}`;
      return `Skręć ${mod}`;
  }
}

const loc = (step) => (step?.location ? { lat: step.location[1], lng: step.location[0] } : null);

/** Najbliższy manewr przed kierowcą: krok po bieżącym (ostatni krok to „dojazd”). */
export function upcomingStep(nav, idx) {
  if (!nav?.steps?.length) return null;
  return nav.steps[Math.min(idx + 1, nav.steps.length - 1)];
}

const M_PER_DEG = 111_320;
const SAME_PLACE_M = 10;

/**
 * Rzut punktu na linię trasy [[lng,lat],…], licząc od `from` metrów od jej początku.
 * Zwraca { dist, along }: odległość od linii i metry od początku trasy. Gdy linia mija punkt kilka razy
 * (tam i z powrotem tą samą drogą), wygrywa pierwsze przejście — inaczej powrót „zaliczałby” manewry.
 */
function projectOnLine(coordinates, point, from = 0) {
  const kx = M_PER_DEG * Math.cos((point.lat * Math.PI) / 180);
  const xy = ([lng, lat]) => [(lng - point.lng) * kx, (lat - point.lat) * M_PER_DEG];
  const hits = [];
  let start = 0;
  let prev = xy(coordinates[0]);
  for (let i = 1; i < coordinates.length || i === 1; i += 1) {
    const next = xy(coordinates[i] ?? coordinates[0]);
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const length = Math.hypot(dx, dy);
    if (start + length >= from) {
      const min = length ? Math.max(0, (from - start) / length) : 0;
      const t = length ? Math.min(1, Math.max(min, -(prev[0] * dx + prev[1] * dy) / (length * length))) : 0;
      hits.push({ dist: Math.hypot(prev[0] + t * dx, prev[1] + t * dy), along: start + t * length });
    }
    start += length;
    prev = next;
  }
  const nearest = hits.reduce((m, h) => Math.min(m, h.dist), Infinity);
  return hits.find((h) => h.dist <= nearest + SAME_PLACE_M) || { dist: Infinity, along: from };
}

/**
 * Przesuwa indeks bieżącego kroku po minięciu manewrów (ostatni krok — dojazd — zostaje). Manewr jest miniony,
 * gdy kierowca jest tuż przy nim ALBO dalej wzdłuż trasy: odczyt GPS bywa rzadszy niż promień 30 m.
 */
export function advanceStep(nav, idx, pos) {
  if (!nav?.steps?.length || !pos) return idx;
  const line = nav.coordinates?.length ? nav.coordinates : null;
  const alongOf = (at, from) => (line && at ? projectOnLine(line, at, from).along : from);
  let from = 0;
  for (let k = 1; k <= idx; k += 1) from = alongOf(loc(nav.steps[k]), from);
  const me = line ? projectOnLine(line, pos, Math.max(0, from - MANEUVER_PASSED_M)) : null;
  let i = idx;
  while (i + 1 < nav.steps.length - 1) {
    const at = loc(nav.steps[i + 1]);
    if (!at) break;
    const along = alongOf(at, from);
    const passed = me && me.dist <= OFF_ROUTE_M && me.along >= along - MANEUVER_PASSED_M;
    if (!passed && haversineMeters(pos, at) > MANEUVER_PASSED_M) break;
    from = along;
    i += 1;
  }
  return i;
}

/** Odległość (m) do najbliższego manewru w linii prostej. */
export function distanceToUpcoming(nav, idx, pos) {
  const at = loc(upcomingStep(nav, idx));
  return at && pos ? haversineMeters(pos, at) : null;
}

/** Czy pozycja jest dalej niż `threshold` od linii trasy [[lng,lat],…] (liczone do odcinków: na prostej wierzchołki są rzadkie). */
export function isOffRoute(coordinates, pos, threshold = OFF_ROUTE_M) {
  if (!coordinates?.length || !pos) return false;
  return projectOnLine(coordinates, pos).dist > threshold;
}

export function hasArrived(pos, stop, radius = ARRIVED_M) {
  return !!pos && !!stop && haversineMeters(pos, stop) <= radius;
}

/** Odległość w metrach zaokrąglona jak w nawigacjach: do 10 m, potem 0,1 km. */
export function formatNavDistance(m) {
  if (m == null || !Number.isFinite(m)) return '—';
  if (m < 1000) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  return `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}
