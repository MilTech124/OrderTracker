// Dane dla mapki mini-nawigacji: współrzędne Leaflet to [lat, lng], a trasa z serwera (GeoJSON) ma [lng, lat].
import { hasCoords } from './geo.js';

/** Ładunek dla window.update(...) w mapce: pozycja kierowcy, linia trasy i cel (null, gdy brak). */
export function buildMapUpdate({ pos, nav, stop }) {
  return {
    pos: hasCoords(pos) ? [Number(pos.lat), Number(pos.lng)] : null,
    route: (nav?.coordinates || [])
      .filter((c) => Array.isArray(c) && c.length >= 2)
      .map(([lng, lat]) => [lat, lng]),
    stop: hasCoords(stop) ? [Number(stop.lat), Number(stop.lng)] : null,
  };
}
