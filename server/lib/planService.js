// Planowanie trasy: kolejność przystanków („Zaplanuj mi”), odcinki drogowe, czas pobytu
// i harmonogram przyjazdów. Serwis nie dotyka bazy — wejściem są już załadowane zamówienia,
// dzięki czemu można go testować z podstawionym routingiem.

const { isCoord } = require('./geometry');
const routing = require('./osrm');
const { solveTour, buildSchedule } = require('./routeOptimizer');

const DEFAULT_SERVICE_MINUTES = 15;
const MAX_SERVICE_MINUTES = 600;

class PlanError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = 'PlanError';
    this.code = code;
    this.status = status;
  }
}

function clampMinutes(value, fallback) {
  const n = Number(value);
  if (value === null || value === undefined || value === '' || !Number.isFinite(n)) return fallback;
  return Math.min(MAX_SERVICE_MINUTES, Math.max(0, Math.round(n)));
}

// Czas pobytu: nadpisanie w trasie → pole zamówienia → ustawienie firmy.
function resolveServiceMinutes(order, overrides, defaultMinutes) {
  const fallback = clampMinutes(defaultMinutes, DEFAULT_SERVICE_MINUTES);
  const fromOrder = clampMinutes(order.serviceMinutes, fallback);
  return clampMinutes(overrides?.[order.id], fromOrder);
}

// start   — {lat,lng,...} siedziba firmy (lub null),
// orders  — [{id, lat, lng, serviceMinutes?}] w kolejności wybranej przez użytkownika,
// zwraca  — kolejność, odcinki, czasy pobytu, harmonogram, sumy i ostrzeżenia.
async function planRoute({
  start = null,
  orders = [],
  optimize = false,
  returnToBase = false,
  departAt = null,
  serviceMinutes = {},
  defaultServiceMinutes = DEFAULT_SERVICE_MINUTES,
  geometry = false,
  timeBudgetMs = 2000,
  skippedPlacement = 'end', // 'end' (podgląd) | 'inPlace' (zapis trasy, bez optymalizacji)
} = {}, deps = {}) {
  const { routeThrough, durationMatrix, estimateLegs } = { ...routing, ...deps };
  const hasStart = isCoord(start);
  const warnings = [];
  let engine = 'osrm';

  const pinned = [];
  const skipped = [];
  orders.forEach((order) => (isCoord(order) ? pinned : skipped).push(order));

  // 1. Kolejność
  let ordered = pinned;
  let matrixFailed = false;
  let method = 'manual';
  if (optimize) {
    if (!hasStart) {
      throw new PlanError('NO_START', 'Ustaw siedzibę firmy (współrzędne), aby zaplanować najkrótszą trasę.');
    }
    if (pinned.length >= 2) {
      const matrix = await durationMatrix([start, ...pinned]);
      if (matrix.engine === 'estimate') {
        engine = 'estimate';
        matrixFailed = !!matrix.failed;
        warnings.push(...matrix.warnings);
      }
      const solved = solveTour({
        durations: matrix.durations,
        returnToStart: returnToBase,
        timeBudgetMs,
      });
      ordered = solved.order.map((index) => pinned[index - 1]);
      method = solved.method;
    }
  }

  // 2. Odcinki drogowe: siedziba → przystanki (→ powrót do siedziby)
  const routePoints = [];
  if (hasStart) routePoints.push(start);
  routePoints.push(...ordered);
  const withReturn = hasStart && returnToBase && ordered.length > 0;
  if (withReturn) routePoints.push(start);

  let legs = [];
  let coordinates;
  if (routePoints.length >= 2) {
    if (matrixFailed) {
      // serwer tras już raz nie odpowiedział — nie czekamy na kolejny timeout
      legs = estimateLegs(routePoints);
    } else {
      try {
        const result = await routeThrough(routePoints, { geometry });
        legs = result.legs;
        coordinates = result.coordinates;
      } catch (err) {
        console.warn('OSRM /route niedostępny podczas planowania:', err.message);
        engine = 'estimate';
        legs = estimateLegs(routePoints);
        if (!warnings.length) {
          warnings.push('Serwer tras jest chwilowo niedostępny — czasy i odległości są szacunkowe (linia prosta).');
        }
      }
    }
  }

  // legs[k] łączy routePoints[k] → routePoints[k+1]; przystanek i (0-based) jest dojazdem legs[i]
  // (gdy jest siedziba) albo legs[i-1] (bez siedziby pierwszy przystanek nie ma dojazdu).
  const returnLeg = withReturn ? legs[legs.length - 1] : null;
  const arrivalLegs = ordered.map((_, i) => {
    if (hasStart) return legs[i] || { durationSec: 0, distanceMeters: 0 };
    return i === 0 ? { durationSec: 0, distanceMeters: 0 } : legs[i - 1] || { durationSec: 0, distanceMeters: 0 };
  });

  // 3. Czas pobytu i harmonogram
  const minutes = ordered.map((o) => resolveServiceMinutes(o, serviceMinutes, defaultServiceMinutes));
  const schedule = buildSchedule({
    departAt,
    legs: arrivalLegs,
    serviceSec: minutes.map((m) => m * 60),
    returnLeg,
  });

  const computed = ordered.map((order, i) => ({
    orderId: order.id,
    legDistanceMeters: arrivalLegs[i].distanceMeters,
    legDurationSec: arrivalLegs[i].durationSec,
    serviceMinutes: minutes[i],
    arriveOffsetSec: schedule.stops[i].arriveOffsetSec,
    departOffsetSec: schedule.stops[i].departOffsetSec,
    arriveAt: schedule.stops[i].arriveAt,
    departAt: schedule.stops[i].departAt,
  }));
  const skippedEntries = skipped.map((order) => ({
    orderId: order.id,
    skipped: true,
    serviceMinutes: resolveServiceMinutes(order, serviceMinutes, defaultServiceMinutes),
  }));

  // Domyślnie przystanki bez pinezki trafiają na koniec listy (podgląd planu). Przy zapisie trasy
  // (`inPlace`, bez optymalizacji) zostają tam, gdzie ustawił je użytkownik.
  let finalOrder;
  let stops;
  if (skippedPlacement === 'inPlace' && !optimize) {
    let pinnedIdx = 0;
    let skippedIdx = 0;
    finalOrder = [];
    stops = [];
    orders.forEach((order) => {
      if (isCoord(order)) {
        finalOrder.push(ordered[pinnedIdx]);
        stops.push(computed[pinnedIdx]);
        pinnedIdx += 1;
      } else {
        finalOrder.push(skipped[skippedIdx]);
        stops.push(skippedEntries[skippedIdx]);
        skippedIdx += 1;
      }
    });
  } else {
    finalOrder = [...ordered, ...skipped];
    stops = [...computed, ...skippedEntries];
  }
  if (skipped.length) {
    warnings.push(`${skipped.length} zamówień bez pinezki nie wchodzi do wyliczeń (brak współrzędnych).`);
  }

  return {
    order: finalOrder.map((o) => o.id),
    stops,
    totals: schedule.totals,
    returnLeg: returnLeg || null,
    engine,
    method,
    warnings,
    skipped: skipped.map((o) => ({ orderId: o.id, reason: 'no_coordinates' })),
    coordinates,
    hasStart,
  };
}

module.exports = {
  PlanError,
  planRoute,
  resolveServiceMinutes,
  clampMinutes,
  DEFAULT_SERVICE_MINUTES,
  MAX_SERVICE_MINUTES,
};
