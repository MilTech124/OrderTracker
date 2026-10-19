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
      return 'Dojechałeś do celu';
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

/** Przesuwa indeks bieżącego kroku po minięciu manewrów (ostatni krok — dojazd — zostaje). */
export function advanceStep(nav, idx, pos) {
  if (!nav?.steps?.length || !pos) return idx;
  let i = idx;
  while (i + 1 < nav.steps.length - 1) {
    const at = loc(nav.steps[i + 1]);
    if (!at || haversineMeters(pos, at) > MANEUVER_PASSED_M) break;
    i += 1;
  }
  return i;
}

/** Odległość (m) do najbliższego manewru w linii prostej. */
export function distanceToUpcoming(nav, idx, pos) {
  const at = loc(upcomingStep(nav, idx));
  return at && pos ? haversineMeters(pos, at) : null;
}

/** Czy pozycja jest dalej niż `threshold` od linii trasy [[lng,lat],…] (trasa jest gęsta, więc sprawdzamy wierzchołki). */
export function isOffRoute(coordinates, pos, threshold = OFF_ROUTE_M) {
  if (!coordinates?.length || !pos) return false;
  let min = Infinity;
  for (const [lng, lat] of coordinates) {
    const d = haversineMeters(pos, { lat, lng });
    if (d < min) min = d;
  }
  return min > threshold;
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
