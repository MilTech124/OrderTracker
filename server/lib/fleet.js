// Mapa floty: świeżość pozycji, następny przystanek i ETA/opóźnienie dla tras w realizacji.
// Czysty moduł — dane z bazy dostarcza wywołujący (routes/plannedRoutes.routes.js).

const LIVE_MS = 2 * 60_000; // pozycja młodsza niż 2 min = „na żywo”
const STALE_MS = 10 * 60_000; // do 10 min = „nieaktualna”, powyżej = „brak sygnału”
const ETA_MAX_AGE_MS = 10 * 60_000; // ETA z odcinków OSRM ważne 10 min od odświeżenia

function freshness(timestamp, now = Date.now()) {
  if (!timestamp) return 'none';
  const age = now - new Date(timestamp).getTime();
  if (!Number.isFinite(age)) return 'none';
  if (age <= LIVE_MS) return 'live';
  if (age <= STALE_MS) return 'stale';
  return 'offline';
}

const addressOf = (s) => [s.address, [s.postalCode, s.city].filter(Boolean).join(' ')].filter(Boolean).join(', ');

const DEFAULT_SERVICE_MIN = 15;

// Szacowane przyjazdy na żywo dla wszystkich przystanków trasy (zgodnie z kolejnością w trasie).
// Wymaga świeżych odcinków `remainingLegs` (jeden na każdy nieukończony przystanek, liczone od
// pozycji z chwili `lastRoutingAt`). Czas pobytu to `serviceMinutes` przystanku. Gdy kierowca
// już jest na miejscu (`arrivedAt`), pierwszy przystanek trwa co najmniej do końca pobytu.
// Zwraca tablicę {index, etaAt, plannedAt, delayMin, arrivedAt, completedAt}; etaAt = null,
// gdy nie da się wiarygodnie policzyć (brak/nieświeże odcinki).
function computeEtas(route, now = Date.now()) {
  const stops = route.stops || [];
  const remaining = stops.map((s, index) => ({ s, index })).filter(({ s }) => !s.completedAt);
  const legs = Array.isArray(route.remainingLegs) ? route.remainingLegs : [];
  const base = route.lastRoutingAt ? new Date(route.lastRoutingAt).getTime() : NaN;
  const fresh = Number.isFinite(base) && now - base <= ETA_MAX_AGE_MS && legs.length === remaining.length;

  const result = stops.map((s, index) => ({
    index,
    etaAt: null,
    plannedAt: s.plannedArrivalAt ? new Date(s.plannedArrivalAt) : null,
    delayMin: null,
    arrivedAt: s.arrivedAt ? new Date(s.arrivedAt) : null,
    completedAt: s.completedAt ? new Date(s.completedAt) : null,
  }));

  if (fresh) {
    let t = base;
    remaining.forEach(({ s, index }, k) => {
      const serviceMs = (Number.isFinite(s.serviceMinutes) ? s.serviceMinutes : DEFAULT_SERVICE_MIN) * 60_000;
      let arrive;
      let depart;
      if (k === 0 && s.arrivedAt) {
        arrive = new Date(s.arrivedAt).getTime();
        depart = Math.max(now, arrive + serviceMs);
      } else {
        arrive = t + (legs[k].durationSec || 0) * 1000;
        if (k === 0) arrive = Math.max(now, arrive);
        depart = arrive + serviceMs;
      }
      t = depart;
      const entry = result[index];
      entry.etaAt = new Date(arrive);
      if (entry.plannedAt) entry.delayMin = Math.round((arrive - entry.plannedAt.getTime()) / 60_000);
    });
  } else {
    // bez odcinków na żywo wiemy tylko o przyjeździe wykrytym przez geofence
    remaining.forEach(({ s, index }) => {
      if (s.arrivedAt) {
        result[index].etaAt = new Date(s.arrivedAt);
        if (result[index].plannedAt) {
          result[index].delayMin = Math.round((new Date(s.arrivedAt) - result[index].plannedAt) / 60_000);
        }
      }
    });
  }
  return result;
}

// Szacowany powrót do siedziby (trasa z returnToBase): koniec pobytu na ostatnim nieukończonym
// przystanku + odcinek `remainingReturnLeg`, a gdy wszystkie przystanki odhaczone — od ostatniej
// pozycji. null, gdy trasa nie wraca do siedziby albo odcinki są nieświeże.
function computeReturnEta(route, now = Date.now()) {
  if (!route.returnToBase) return null;
  const leg = route.remainingReturnLeg;
  const base = route.lastRoutingAt ? new Date(route.lastRoutingAt).getTime() : NaN;
  if (!leg || !Number.isFinite(base) || now - base > ETA_MAX_AGE_MS) return null;

  const stops = route.stops || [];
  const pending = stops.map((s, index) => ({ s, index })).filter(({ s }) => !s.completedAt);
  let departMs;
  if (!pending.length) {
    departMs = base;
  } else {
    const { s, index } = pending[pending.length - 1];
    const eta = computeEtas(route, now)[index].etaAt;
    if (!eta) return null;
    const serviceMs = (Number.isFinite(s.serviceMinutes) ? s.serviceMinutes : DEFAULT_SERVICE_MIN) * 60_000;
    departMs = eta.getTime() + serviceMs;
    if (pending.length === 1 && s.arrivedAt) departMs = Math.max(now, departMs);
  }
  return new Date(Math.max(now, departMs + (leg.durationSec || 0) * 1000));
}

// Pierwszy nieukończony przystanek + szacowany przyjazd (z computeEtas).
function nextStop(route, now = Date.now()) {
  const stops = route.stops || [];
  const index = stops.findIndex((s) => !s.completedAt);
  if (index < 0) return null;
  const stop = stops[index];
  const eta = computeEtas(route, now)[index];
  const plannedAt = eta.plannedAt;
  const etaAt = eta.etaAt;
  const delayMin = eta.delayMin;

  return {
    index,
    title: stop.title || stop.city || '',
    address: addressOf(stop),
    lat: stop.lat ?? null,
    lng: stop.lng ?? null,
    plannedAt,
    etaAt,
    arrivedAt: stop.arrivedAt ? new Date(stop.arrivedAt) : null,
    delayMin,
  };
}

function positionOf(loc) {
  if (!loc || loc.lat == null || loc.lng == null) return null;
  return {
    lat: loc.lat,
    lng: loc.lng,
    heading: loc.heading ?? null,
    speed: loc.speed ?? null,
    accuracy: loc.accuracy ?? null,
    recordedAt: loc.recordedAt || null,
    receivedAt: loc.receivedAt || null,
    source: loc.source || null,
  };
}

// Wpis floty dla trasy w realizacji. Pozycja z lokalizatora w pojeździe może być świeższa niż
// z telefonu — bierzemy nowszą z dwóch.
function buildRouteEntry({ route, vehicle = null, driver = null, now = Date.now() }) {
  let position = positionOf(route.currentLocation);
  const device = vehicle?.lastPosition?.ts ? vehicleDevicePosition(vehicle) : null;
  if (device && (!position || new Date(device.recordedAt) > new Date(position.recordedAt || 0))) {
    position = device;
  }
  const stops = route.stops || [];
  const done = stops.filter((s) => s.completedAt).length;
  const stamp = position?.recordedAt || position?.receivedAt || null;

  return {
    kind: 'route',
    routeId: String(route._id),
    title: route.title,
    status: route.status,
    vehicle: vehicle ? { id: String(vehicle._id), name: vehicle.name, plate: vehicle.plate } : null,
    driver: driver
      ? { id: String(driver._id), fullName: driver.fullName || driver.email, phone: driver.phone || '' }
      : null,
    position,
    freshness: freshness(stamp, now),
    progress: { done, total: stops.length },
    next: nextStop(route, now),
    // powrót do siedziby: trasa wraca na bazę; `returning` = wszystkie przystanki odhaczone
    returnToBase: !!route.returnToBase,
    returning: !!route.returnToBase && stops.length > 0 && done === stops.length,
    returnEtaAt: computeReturnEta(route, now),
    remaining: {
      distanceMeters: route.remainingDistanceMeters ?? null,
      durationSec: route.remainingDurationSec ?? null,
    },
    plannedEndAt: route.plannedEndAt || null,
    startedAt: route.startedAt || null,
  };
}

function vehicleDevicePosition(vehicle) {
  const p = vehicle.lastPosition;
  if (!p || p.lat == null || p.lng == null || !p.ts) return null;
  return {
    lat: p.lat,
    lng: p.lng,
    heading: p.heading ?? null,
    speed: p.speed ?? null,
    accuracy: null,
    recordedAt: p.ts,
    receivedAt: p.receivedAt || p.ts,
    source: 'device',
    ignition: p.ignition ?? null,
  };
}

// Pojazd z lokalizatorem, który nie jest teraz na trasie w realizacji (np. stoi na bazie).
function buildDeviceEntry({ vehicle, now = Date.now() }) {
  const position = vehicleDevicePosition(vehicle);
  if (!position) return null;
  return {
    kind: 'vehicle',
    routeId: null,
    title: vehicle.name,
    status: null,
    vehicle: { id: String(vehicle._id), name: vehicle.name, plate: vehicle.plate },
    driver: null,
    position,
    freshness: freshness(position.recordedAt, now),
    progress: null,
    next: null,
    remaining: null,
    plannedEndAt: null,
    startedAt: null,
  };
}

module.exports = {
  LIVE_MS, STALE_MS, ETA_MAX_AGE_MS, freshness, computeEtas, computeReturnEta, nextStop, buildRouteEntry, buildDeviceEntry,
  vehicleDevicePosition,
};
