// Nawigacja do jednego przystanku — działa dla dowolnej liczby przystanków w trasie
// (w przeciwieństwie do linku Google Maps z listą punktów, który ma limit waypointów).

import { formatAddress, hasAddress } from './googleMapsLink.js';
import { hasCoords } from './geo.js';

export const NAV_APPS = [
  { id: 'google', label: 'Google Maps' },
  { id: 'waze', label: 'Waze' },
  { id: 'apple', label: 'Apple Maps' },
];

const STORAGE_KEY = 'navApp';

export function getNavApp() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return NAV_APPS.some((a) => a.id === stored) ? stored : 'google';
  } catch {
    return 'google';
  }
}

export function setNavApp(id) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // tryb prywatny — preferencja nie zostanie zapamiętana
  }
}

/** Link uruchamiający nawigację do przystanku w wybranej aplikacji. */
export function stopNavUrl(stop, app = 'google') {
  const coords = hasCoords(stop) ? `${stop.lat},${stop.lng}` : null;
  const address = hasAddress(stop) ? formatAddress(stop) : '';
  const destination = coords || address;
  if (!destination) return null;

  if (app === 'waze') {
    return coords
      ? `https://waze.com/ul?ll=${coords}&navigate=yes`
      : `https://waze.com/ul?q=${encodeURIComponent(address)}&navigate=yes`;
  }
  if (app === 'apple') {
    return `https://maps.apple.com/?daddr=${encodeURIComponent(destination)}&dirflg=d`;
  }
  return `https://www.google.com/maps/dir/?api=1&travelmode=driving&dir_action=navigate&destination=${encodeURIComponent(destination)}`;
}
