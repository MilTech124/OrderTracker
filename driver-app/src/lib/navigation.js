// Źródło: client/src/lib/navigation.js — nawigacja do jednego przystanku (bez limitu punktów Google).
// Różnice względem PWA: preferencja w magazynie kv (asynchronicznie), Apple Maps tylko na iOS.

import { formatAddress, hasAddress } from './address.js';
import { hasCoords } from './geo.js';

export const NAV_APPS = [
  { id: 'google', label: 'Google Maps' },
  { id: 'waze', label: 'Waze' },
  { id: 'apple', label: 'Apple Maps', platform: 'ios' },
];

/** Aplikacje dostępne na danej platformie ('ios' | 'android' | 'web'). */
export function navAppsFor(platform) {
  return NAV_APPS.filter((a) => !a.platform || a.platform === platform);
}

export const DEFAULT_NAV_APP = 'google';

export function isNavApp(id, platform) {
  return navAppsFor(platform).some((a) => a.id === id);
}

/** Link uruchamiający nawigację do przystanku w wybranej aplikacji; null, gdy brak celu. */
export function stopNavUrl(stop, app = DEFAULT_NAV_APP) {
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

/**
 * Cel po bieżącym przystanku: następny nieukończony przystanek z celem nawigacji, a na końcu siedziba
 * (gdy trasa wraca). Zwraca { target, isBase } albo null.
 */
export function followingTarget(stops, currentIdx, base, app = DEFAULT_NAV_APP) {
  if (currentIdx < 0) return null;
  const next = stops.slice(currentIdx + 1).find((s) => !s.completedAt && stopNavUrl(s, app));
  if (next) return { target: next, isBase: false };
  if (base && stopNavUrl(base, app)) return { target: base, isBase: true };
  return null;
}
