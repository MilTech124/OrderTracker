// Model arkusza trasy do wydruku dla kierowcy — czyste dane (bez Reacta), żeby dało się je testować.
// Komponent RoutePrintSheet tylko je rysuje.

import { buildRouteStages, MAX_STOPS_PER_LINK } from './googleMapsLink.js';
import { countryName, DEFAULT_COUNTRY } from './countries.js';
import { formatDistance, formatDuration } from './format.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

export function formatMoney(amount) {
  const digits = Number.isInteger(amount) ? 0 : 2; // „1200,50 zł”, ale „800 zł”
  return `${amount.toLocaleString('pl-PL', { minimumFractionDigits: digits, maximumFractionDigits: digits })} zł`;
}

// Tytuł zamówienia często zawiera już odbiorcę („Dostawa Zakopane — Jan Nowak — Jan Nowak”).
// Zwija kolejne powtórzenia i dopisuje imię i nazwisko tylko wtedy, gdy jeszcze go nie ma.
export function stopHeading(stop) {
  const segments = String(stop?.title || '').split(/\s+[—–-]\s+/).map((p) => p.trim()).filter(Boolean);
  const unique = segments.filter((p, i) => i === 0 || p.toLowerCase() !== segments[i - 1].toLowerCase());
  const heading = unique.join(' — ');
  const name = [stop?.firstName, stop?.lastName].filter(Boolean).join(' ');
  if (!name) return heading;
  if (!heading) return name;
  return heading.toLowerCase().includes(name.toLowerCase()) ? heading : `${heading} — ${name}`;
}

// Adres do wydruku: „ul. Krupówki 30, 34-500 Zakopane”; kraj tylko gdy inny niż domyślny.
export function printAddress(point) {
  const town = [point?.postalCode, point?.city].filter(Boolean).join(' ');
  const country = point?.country && point.country !== DEFAULT_COUNTRY ? countryName(point.country) : '';
  return [point?.address, town, country].filter(Boolean).join(', ');
}

// Jeden kod QR na całą kartkę: link Google Maps do trasy w granicach limitu jednego linku.
// Dłuższa trasa nie zmieści się w jednym linku — wtedy kod obejmuje pierwsze przystanki (`partial`).
export function buildPrintQr(route) {
  const stages = buildRouteStages(route?.stops || [], {
    origin: route?.startPoint,
    returnTo: route?.returnToBase ? route?.startPoint : null,
    maxPoints: MAX_STOPS_PER_LINK,
  });
  if (!stages.length) return null;
  const [first] = stages;
  return { url: first.url, from: first.from, to: first.to, partial: stages.length > 1 };
}

export function qrCaption(qr) {
  if (!qr?.partial) return 'Nawigacja — Google Maps';
  return `Nawigacja — przystanki ${qr.from}–${qr.to}`;
}

export function buildRoutePrintModel(route, { now = new Date() } = {}) {
  const stops = (route?.stops || []).map((s, i) => ({
    number: i + 1,
    heading: stopHeading(s),
    address: printAddress(s),
    phone: s.phone || '',
    amount: isNum(s.amount) && s.amount > 0 ? formatMoney(s.amount) : '',
    notes: (s.notes || '').trim(),
  }));

  const drive = route?.routeDurationSec;
  const service = route?.routeServiceSec;
  const stats = [
    isNum(route?.routeDistanceMeters) && { label: 'Dystans', value: formatDistance(route.routeDistanceMeters) },
    isNum(drive) && { label: 'Jazda', value: formatDuration(drive) },
    isNum(service) && { label: 'Na miejscu', value: formatDuration(service) },
    isNum(drive) && isNum(service) && { label: 'Razem', value: formatDuration(drive + service) },
  ].filter(Boolean);

  const start = route?.startPoint;
  const returnRow = route?.returnToBase && start
    ? { name: start.name || 'Siedziba firmy', address: printAddress(start) }
    : null;

  return {
    title: route?.title || '',
    date: route?.plannedDate ? new Date(route.plannedDate).toLocaleDateString('pl-PL') : '',
    vehicle: route?.vehicle ? { name: route.vehicle.name || '', plate: route.vehicle.plate || '' } : null,
    driver: route?.driver
      ? { name: route.driver.fullName || route.driver.email || '', phone: route.driver.phone || '' }
      : null,
    stats,
    totalAmount: isNum(route?.totalAmount) && route.totalAmount > 0 ? formatMoney(route.totalAmount) : '',
    stops,
    returnRow,
    printedAt: now.toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short' }),
  };
}
