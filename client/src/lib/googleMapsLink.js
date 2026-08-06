// Buduje URL do Google Maps Directions (bez API klucza).
// Format: https://www.google.com/maps/dir/?api=1&origin=...&destination=...&waypoints=a|b|c
// Limit waypointów: ~9 między origin a destination => max ~10 punktów na link.

const MAX_STOPS_PER_LINK = 10;

import { countryName, DEFAULT_COUNTRY } from './countries.js';

export function formatAddress(stop) {
  const country = countryName(stop.country || DEFAULT_COUNTRY);
  const parts = [stop.address, stop.postalCode, stop.city, country].filter(Boolean);
  return parts.join(', ');
}

function formatLocation(point) {
  const lat = Number(point?.lat);
  const lng = Number(point?.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng)) return `${lat},${lng}`;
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

// Dzieli trasę na etapy (chunki) — każdy do MAX_STOPS_PER_LINK punktów,
// kolejny etap zaczyna się od ostatniego punktu poprzedniego (łańcuch).
// Zwraca: [{ url, stops: [...], from: <numer-przystanku-globalny>, to: <numer-przystanku-globalny> }]
export function buildRouteStages(stops, { origin = null, useCurrentLocation = false } = {}) {
  const valid = stops.filter((s) => {
    const hasCoordinates = Number.isFinite(Number(s?.lat)) && Number.isFinite(Number(s?.lng));
    return hasCoordinates || formatAddress(s).trim().length > 0;
  });
  if (valid.length === 0) return [];

  if (valid.length <= MAX_STOPS_PER_LINK) {
    return [{
      url: buildSingleUrl(valid, { externalOrigin: origin, useCurrentLocation }),
      stops: valid,
      from: 1,
      to: valid.length,
    }];
  }

  const stages = [];
  let i = 0;
  while (i < valid.length) {
    const end = Math.min(i + MAX_STOPS_PER_LINK, valid.length);
    const chunk = valid.slice(i, end);
    stages.push({
      url: buildSingleUrl(
        chunk,
        stages.length === 0 ? { externalOrigin: origin, useCurrentLocation } : {}
      ),
      stops: chunk,
      from: i + 1,
      to: end,
    });
    if (end === valid.length) break;
    i = end - 1; // przedłuż łańcuch
  }
  return stages;
}

// Zachowane dla wstecznej kompatybilności.
export function buildRouteUrls(stops, options) {
  return buildRouteStages(stops, options).map((s) => s.url);
}
