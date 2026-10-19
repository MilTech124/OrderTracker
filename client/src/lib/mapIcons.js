import L from 'leaflet';

// Znaczniki mapy w stylu rozkładu: pinezki zamówień, okrągłe „stacje" trasy,
// czarna siedziba z żółtą obwódką i pulsujący znacznik kierowcy.

/** Pinezka zamówienia (kolor = pilność albo status). */
export function makeOrderIcon(color, { active = false } = {}) {
  return L.divIcon({
    className: 'ot-icon',
    html: `<svg class="ot-pin${active ? ' is-active' : ''}" width="28" height="38" viewBox="0 0 28 38" aria-hidden="true">
      <path d="M14 36C14 36 2 22.5 2 13.5a12 12 0 0 1 24 0C26 22.5 14 36 14 36Z" fill="${color}" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/>
      <circle cx="14" cy="13.5" r="4.6" fill="#fff" fill-opacity="0.92"/>
    </svg>`,
    iconSize: [28, 38],
    iconAnchor: [14, 36],
    popupAnchor: [0, -34],
  });
}

// kompatybilność wsteczna
export const makeStatusIcon = makeOrderIcon;

const CHECK =
  '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5l3 3 6-7"/></svg>';

/** Numerowana „stacja" trasy. */
export function makeStopIcon(index, { done = false, first = false } = {}) {
  const cls = `ot-stop${done ? ' is-done' : ''}${first && !done ? ' is-first' : ''}`;
  return L.divIcon({
    className: 'ot-icon',
    html: `<div class="${cls}">${done ? CHECK : index + 1}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -18],
  });
}

/** Siedziba firmy / początek trasy. */
export function makeHeadquartersIcon() {
  return L.divIcon({
    className: 'ot-icon',
    html: `<div class="ot-hq"><svg width="18" height="18" viewBox="0 0 24 24" fill="#FFD500"><path d="M3 12 12 3l9 9v9H3z"/><rect x="10" y="14" width="4" height="7" fill="#121212"/></svg></div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -22],
  });
}

/** Aktualna pozycja kierowcy (pulsuje). */
export function makeDriverIcon() {
  return L.divIcon({
    className: 'ot-icon',
    html: `<div class="ot-driver"><span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#121212" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2" fill="#FFD500"/><circle cx="17" cy="18" r="2" fill="#FFD500"/></svg></span></div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -24],
  });
}

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

// Kropka świeżości sygnału: zielona = na żywo, bursztynowa = nieaktualny, szara = brak sygnału.
export const FRESHNESS_COLOR = { live: '#16a34a', stale: '#d97706', offline: '#6b7280', none: '#6b7280' };

/**
 * Pojazd na mapie floty: żółty znacznik z busem, strzałką kursu (heading w stopniach),
 * kropką świeżości sygnału i tablicą rejestracyjną pod spodem.
 */
export function makeVehicleIcon({ heading = null, freshness = 'live', label = '', selected = false } = {}) {
  const arrow = Number.isFinite(heading)
    ? `<span class="ot-vehicle__dir" style="transform:rotate(${Math.round(heading)}deg)"></span>`
    : '';
  return L.divIcon({
    className: 'ot-icon',
    html: `<div class="ot-vehicle ot-vehicle--${freshness}${selected ? ' is-selected' : ''}">
      ${arrow}
      <span class="ot-vehicle__body"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#121212" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2" fill="#FFD500"/><circle cx="17" cy="18" r="2" fill="#FFD500"/></svg></span>
      <i class="ot-vehicle__dot" style="background:${FRESHNESS_COLOR[freshness] || FRESHNESS_COLOR.none}"></i>
      ${label ? `<b class="ot-vehicle__label">${escapeHtml(label)}</b>` : ''}
    </div>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    popupAnchor: [0, -26],
  });
}

/** Pinezka wskazana ręcznie w formularzu. */
export function makePickerIcon() {
  return L.divIcon({
    className: 'ot-icon',
    html: `<svg class="ot-pin" width="30" height="40" viewBox="0 0 28 38" aria-hidden="true">
      <path d="M14 36C14 36 2 22.5 2 13.5a12 12 0 0 1 24 0C26 22.5 14 36 14 36Z" fill="#121212" stroke="#FFD500" stroke-width="2.6" stroke-linejoin="round"/>
      <circle cx="14" cy="13.5" r="4.8" fill="#FFD500"/>
    </svg>`,
    iconSize: [30, 40],
    iconAnchor: [15, 38],
  });
}

/** Ikona skupienia pinezek. */
export function clusterIcon(cluster) {
  return L.divIcon({
    className: 'ot-icon',
    html: `<div class="ot-cluster">${cluster.getChildCount()}</div>`,
    iconSize: [40, 40],
  });
}

// Linia trasy rysowana dwiema warstwami: obrys + żółty środek (czytelna na jasnej i ciemnej mapie).
export const ROUTE_CASING = { color: '#121212', weight: 9, opacity: 0.85, lineCap: 'round', lineJoin: 'round' };
export const ROUTE_CORE = { color: '#FFD500', weight: 4.5, opacity: 1, lineCap: 'round', lineJoin: 'round' };
export const TRACK_CASING = { color: '#ffffff', weight: 8, opacity: 0.85, lineCap: 'round', lineJoin: 'round' };
export const TRACK_CORE = { color: '#2f6fde', weight: 4.5, opacity: 1, lineCap: 'round', lineJoin: 'round' };
