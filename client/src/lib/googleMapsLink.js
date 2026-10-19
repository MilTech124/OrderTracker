// Buduje URL do Google Maps Directions (bez API klucza).
// Format: https://www.google.com/maps/dir/?api=1&origin=...&destination=...&waypoints=a|b|c
//
// Limit liczby punktów w linku narzuca Google (do 9 waypointów na komputerze, w przeglądarkach
// mobilnych tylko 3), a nie ta aplikacja — trasa może mieć dowolną liczbę przystanków.
// Dłuższe trasy dzielimy na etapy (łańcuch linków). Główną nawigacją w aplikacji jest jednak
// nawigacja do kolejnego przystanku (lib/navigation.js), która nie ma tego ograniczenia.

import { countryName, DEFAULT_COUNTRY } from './countries.js';
import { hasCoords } from './geo.js';

export const MAX_STOPS_PER_LINK = 10;
// Przeglądarki mobilne przyjmują tylko 3 punkty pośrednie (+ cel), więc etap ma tam 4 punkty.
export const MAX_STOPS_PER_LINK_MOBILE = 4;

// Limit punktów etapu dopasowany do urządzenia (bez navigator, np. w testach: wartość dla komputera).
export function defaultMaxPoints() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ? MAX_STOPS_PER_LINK_MOBILE : MAX_STOPS_PER_LINK;
}

export function formatAddress(stop) {
  const country = countryName(stop.country || DEFAULT_COUNTRY);
  const parts = [stop.address, stop.postalCode, stop.city, country].filter(Boolean);
  return parts.join(', ');
}

// Adres „do wskazania na mapie”: sam kraj (domyślne „Polska”) nie wystarcza.
export function hasAddress(point) {
  return !!point && [point.address, point.postalCode, point.city]
    .some((part) => typeof part === 'string' && part.trim().length > 0);
}

// Punkt da się wskazać w Google Maps: ma współrzędne albo konkretny adres.
function hasLocation(point) {
  return hasCoords(point) || hasAddress(point);
}

function formatLocation(point) {
  if (hasCoords(point)) return `${Number(point.lat)},${Number(point.lng)}`;
  return formatAddress(point || {});
}

// externalOrigin oznacza punkt spoza listy dostaw: siedzibę firmy albo aktualną
// pozycję kierowcy. Dla useCurrentLocation bez współrzędnych Google Maps samo
// pobierze pozycję urządzenia, bo parametr origin zostanie pominięty.
function buildSingleUrl(stops, { externalOrigin = null, useCurrentLocation = false } = {}) {
  if (stops.length === 0) return null;
  const hasExternalOrigin = externalOrigin || useCurrentLocation;
  const destination = encodeURIComponent(formatLocation(stops[stops.length - 1]));
  const waypointStops = hasExternalOrigin ? stops.slice(0, -1) : stops.slice(1, -1);
  const waypoints = waypointStops
    .map((s) => encodeURIComponent(formatLocation(s)))
    .join('|');
  let url = `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=driving`;
  if (externalOrigin) url += `&origin=${encodeURIComponent(formatLocation(externalOrigin))}`;
  else if (!useCurrentLocation && stops.length > 1) {
    url += `&origin=${encodeURIComponent(formatLocation(stops[0]))}`;
  }
  if (waypoints) url += `&waypoints=${waypoints}`;
  return url;
}

// Dzieli trasę na etapy (chunki) — każdy do maxPoints punktów,
// kolejny etap zaczyna się od ostatniego punktu poprzedniego (łańcuch).
// returnTo (np. siedziba firmy) to dodatkowy punkt końcowy — powrót po ostatnim przystanku; nie jest
// przystankiem (nie wchodzi do stops/from/to), a ostatni etap dostaje returnsToBase: true.
// Zwraca: [{ url, stops: [...], from: <numer-przystanku-globalny>, to: <numer-przystanku-globalny>, returnsToBase }]
export function buildRouteStages(
  stops,
  { origin = null, returnTo = null, useCurrentLocation = false, maxPoints = defaultMaxPoints() } = {}
) {
  const valid = stops.filter(hasLocation);
  if (valid.length === 0) return [];
  // siedziba bez współrzędnych i bez adresu (np. świeża firma) nie jest punktem startu ani powrotu
  const startPoint = origin && hasLocation(origin) ? origin : null;
  const returnPoint = returnTo && hasLocation(returnTo) ? returnTo : null;
  const points = returnPoint ? [...valid, returnPoint] : valid;
  const limit = Math.max(2, Math.floor(maxPoints) || MAX_STOPS_PER_LINK);

  if (points.length <= limit) {
    return [{
      url: buildSingleUrl(points, { externalOrigin: startPoint, useCurrentLocation }),
      stops: valid,
      from: 1,
      to: valid.length,
      returnsToBase: !!returnPoint,
    }];
  }

  const stages = [];
  let i = 0;
  while (i < points.length) {
    const end = Math.min(i + limit, points.length);
    const chunk = points.slice(i, end);
    stages.push({
      url: buildSingleUrl(
        chunk,
        stages.length === 0 ? { externalOrigin: startPoint, useCurrentLocation } : {}
      ),
      stops: chunk.filter((p) => p !== returnPoint),
      from: i + 1,
      to: Math.min(end, valid.length),
      returnsToBase: !!returnPoint && end === points.length,
    });
    if (end === points.length) break;
    i = end - 1; // przedłuż łańcuch
  }
  return stages;
}

// Zachowane dla wstecznej kompatybilności.
export function buildRouteUrls(stops, options) {
  return buildRouteStages(stops, options).map((s) => s.url);
}
