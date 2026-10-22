// Model arkusza trasy do wydruku dla kierowcy — czyste dane (bez Reacta), żeby dało się je testować.
// Komponent RoutePrintSheet tylko je rysuje.

import { formatAddress, buildRouteStages, MAX_STOPS_PER_LINK_MOBILE } from './googleMapsLink.js';
import { formatClock, formatDistance, formatDuration, formatMinutes } from './format.js';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

export function formatMoney(amount) {
  const digits = Number.isInteger(amount) ? 0 : 2; // „1200,50 zł”, ale „800 zł”
  return `${amount.toLocaleString('pl-PL', { minimumFractionDigits: digits, maximumFractionDigits: digits })} zł`;
}

// Kody QR skanuje się telefonem, więc etapy dzielimy według limitu przeglądarek mobilnych.
export function buildPrintStages(route) {
  return buildRouteStages(route?.stops || [], {
    origin: route?.startPoint,
    returnTo: route?.returnToBase ? route?.startPoint : null,
    maxPoints: MAX_STOPS_PER_LINK_MOBILE,
  });
}

export function stageLabel(stage, index) {
  const range = stage.from === stage.to ? `przystanek ${stage.from}` : `przystanki ${stage.from}–${stage.to}`;
  return `Etap ${index + 1}: ${range}${stage.returnsToBase ? ' + powrót' : ''}`;
}

export function buildRoutePrintModel(route, { now = new Date() } = {}) {
  const stops = (route?.stops || []).map((s, i) => ({
    number: i + 1,
    title: s.title || '',
    name: [s.firstName, s.lastName].filter(Boolean).join(' '),
    address: formatAddress(s),
    phone: s.phone || '',
    arrival: s.plannedArrivalAt ? formatClock(s.plannedArrivalAt) : '',
    serviceTime: isNum(s.serviceMinutes) ? formatMinutes(s.serviceMinutes) : '',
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
    ? {
        name: start.name || 'Siedziba firmy',
        address: formatAddress(start),
        arrival: route.plannedEndAt ? formatClock(route.plannedEndAt) : '',
      }
    : null;

  return {
    title: route?.title || '',
    date: route?.plannedDate ? new Date(route.plannedDate).toLocaleDateString('pl-PL') : '',
    vehicle: route?.vehicle ? { name: route.vehicle.name || '', plate: route.vehicle.plate || '' } : null,
    driver: route?.driver
      ? { name: route.driver.fullName || route.driver.email || '', phone: route.driver.phone || '' }
      : null,
    departure: route?.plannedStartAt ? formatClock(route.plannedStartAt) : '',
    end: route?.plannedEndAt ? formatClock(route.plannedEndAt) : '',
    endLabel: route?.returnToBase ? 'Powrót ok.' : 'Koniec ok.',
    stats,
    totalAmount: isNum(route?.totalAmount) && route.totalAmount > 0 ? formatMoney(route.totalAmount) : '',
    stops,
    returnRow,
    printedAt: now.toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short' }),
  };
}
