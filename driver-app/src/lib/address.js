// Źródło: formatAddress / hasAddress z client/src/lib/googleMapsLink.js — kopia dla aplikacji natywnej.
import { countryName, DEFAULT_COUNTRY } from './countries.js';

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
