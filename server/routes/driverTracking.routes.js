const express = require('express');
const { getRouteModel, getAllRouteModels } = require('../lib/getRouteModel');
const { getOrderModel } = require('../lib/getOrderModel');
const Company = require('../models/Company');
const { driverRequired } = require('../middleware/driverAuth');
const { haversineMeters, computeRouteDistance } = require('../lib/osrm');

const router = express.Router();
router.use(driverRequired);

const TRACK_MAX = 500;
const ROUTING_REFRESH_MS = 90_000;

// Znajduje trasę należącą do zalogowanego kierowcy (we wszystkich kolekcjach firmy).
// Kierowca należy do jednej firmy → wystarczy model jego companyId.
async function findMyRoute(req, res) {
  const RouteModel = await getRouteModel(req.driver.companyId);
  const route = await RouteModel.findOne({
    _id: req.params.id,
    driverId: req.driver.id,
  });
  if (!route) {
    res.status(404).json({ error: 'Trasa nie znaleziona lub nie należy do Ciebie' });
    return null;
  }
  return { RouteModel, route };
}

// Serializacja trasy dla kierowcy (z danymi trackingowymi, ale bez danych wrażliwych).
function serializeRouteForDriver(r, fallbackStartPoint = null) {
  const obj = r.toObject ? r.toObject() : r;
  return {
    id: obj._id,
    title: obj.title,
    status: obj.status,
    plannedDate: obj.plannedDate || null,
    startPoint: obj.startPoint?.lat != null && obj.startPoint?.lng != null
      ? obj.startPoint
      : fallbackStartPoint,
    vehicleId: obj.vehicleId || null,
    stops: (obj.stops || []).map((s) => ({
      orderId: s.orderId || null,
      title: s.title,
      firstName: s.firstName,
      lastName: s.lastName,
      phone: s.phone,
      address: s.address,
      postalCode: s.postalCode,
      city: s.city,
      country: s.country || 'pl',
      lat: s.lat ?? null,
      lng: s.lng ?? null,
      amount: s.amount ?? null,
      deliveryDate: s.deliveryDate || null,
      completedAt: s.completedAt || null,
    })),
    currentLocation: obj.currentLocation || null,
    track: obj.track || [],
    distanceTraveledMeters: obj.distanceTraveledMeters || 0,
    routeDistanceMeters: obj.routeDistanceMeters ?? null,
    routeDurationSec: obj.routeDurationSec ?? null,
    plannedRouteCoordinates: obj.plannedRouteCoordinates || [],
    remainingDistanceMeters: obj.remainingDistanceMeters ?? null,
    remainingDurationSec: obj.remainingDurationSec ?? null,
    remainingRouteCoordinates: obj.remainingRouteCoordinates || [],
    lastPositionAt: obj.lastPositionAt || null,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  };
}

// GET /api/driver/routes — moje aktywne trasy (zaplanowane + w realizacji)
router.get('/routes', async (req, res, next) => {
  try {
    const RouteModel = await getRouteModel(req.driver.companyId);
    const routes = await RouteModel.find({
      driverId: req.driver.id,
      status: { $in: ['zaplanowana', 'w_realizacji'] },
    })
      .sort({ plannedDate: 1, createdAt: -1 })
      .lean();
    const company = await Company.findById(req.driver.companyId).select('headquarters').lean();
    const fallback = company?.headquarters?.lat != null ? company.headquarters : null;
    res.json(routes.map((route) => serializeRouteForDriver(route, fallback)));
  } catch (err) {
    next(err);
  }
});

// GET /api/driver/routes/:id — szczegóły mojej trasy
router.get('/routes/:id', async (req, res, next) => {
  try {
    const found = await findMyRoute(req, res);
    if (!found) return;
    const company = await Company.findById(req.driver.companyId).select('headquarters').lean();
    const fallback = company?.headquarters?.lat != null ? company.headquarters : null;
    res.json(serializeRouteForDriver(found.route, fallback));
  } catch (err) {
    next(err);
  }
});

// POST /api/driver/routes/:id/position — raport pozycji GPS.
// Body: { lat, lng, heading?, speed?, accuracy?, recordedAt? }
router.post('/routes/:id/position', async (req, res, next) => {
  try {
    const found = await findMyRoute(req, res);
    if (!found) return;
    const { route } = found;

    if (route.startPoint?.lat == null || route.startPoint?.lng == null) {
      const company = await Company.findById(req.driver.companyId).select('headquarters').lean();
      if (company?.headquarters?.lat != null && company?.headquarters?.lng != null) {
        route.startPoint = company.headquarters;
      }
    }

    const { lat, lng, heading, speed, accuracy, recordedAt } = req.body || {};
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 ||
        !Number.isFinite(lng) || lng < -180 || lng > 180) {
      return res.status(400).json({ error: 'Nieprawidłowe współrzędne GPS' });
    }
    if (accuracy != null && (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 1000)) {
      return res.status(400).json({ error: 'Pozycja GPS jest zbyt niedokładna' });
    }
    if (route.status === 'zakonczona' || route.status === 'anulowana') {
      return res.status(400).json({ error: 'Trasa nie jest już aktywna' });
    }

    const now = new Date();
    const requestedRecorded = recordedAt ? new Date(recordedAt) : now;
    const recorded = Number.isNaN(requestedRecorded.getTime()) ||
      requestedRecorded > new Date(now.getTime() + 5 * 60_000)
      ? now
      : requestedRecorded;
    const receivedAt = now;

    // 1) Aktualizacja currentLocation
    route.currentLocation = {
      lat,
      lng,
      heading: heading ?? null,
      speed: speed ?? null,
      accuracy: accuracy ?? null,
      recordedAt: recorded,
      receivedAt,
    };
    route.lastPositionAt = receivedAt;

    // 2) Przyrost dystansu względem ostatniego punktu w track (Haversine)
    const last = route.track && route.track.length ? route.track[route.track.length - 1] : null;
    let displacement = null;
    if (last && last.lat != null && last.lng != null) {
      displacement = haversineMeters(last, { lat, lng });
      const elapsedSec = Math.max(1, (recorded.getTime() - new Date(last.ts).getTime()) / 1000);
      const plausible = displacement / elapsedSec <= 70;
      const noiseThreshold = Math.max(5, Math.min(30, (Number(accuracy) || 0) * 0.25));
      const outsideNoise = displacement >= noiseThreshold;
      if (plausible && outsideNoise) route.distanceTraveledMeters += displacement;
    }

    // Nie zapisuj duplikatów i drobnego dryfu GPS w historii.
    if (!last || displacement == null || displacement >= 5) {
      route.track.push({ lat, lng, ts: recorded, speed: speed ?? null });
    }
    if (route.track.length > TRACK_MAX) {
      route.track = route.track.slice(route.track.length - TRACK_MAX);
    }

    // 4) Wyliczenie dystansu trasy przez OSRM (raz, lazy) — bez blokowania błędu.
    if (route.routeDistanceMeters == null) {
      try {
        const stops = (route.stops || []).filter((s) => s.lat != null && s.lng != null);
        const plannedPoints = route.startPoint?.lat != null && route.startPoint?.lng != null
          ? [route.startPoint, ...stops]
          : stops;
        if (plannedPoints.length >= 2) {
          const { distanceMeters, durationSec, coordinates } = await computeRouteDistance(
            plannedPoints,
            { includeGeometry: true }
          );
          route.routeDistanceMeters = distanceMeters;
          route.routeDurationSec = durationSec;
          route.plannedRouteCoordinates = coordinates;
        }
      } catch (err) {
        // OSRM niedostępny — zostaw null, spróbujemy ponownie przy kolejnym raporcie.
        console.warn('OSRM nie odpowiedział:', err.message);
      }
    }

    // Pozostała droga zawsze zaczyna się w bieżącej pozycji kierowcy.
    const shouldRefreshRouting = !route.lastRoutingAt ||
      now.getTime() - new Date(route.lastRoutingAt).getTime() >= ROUTING_REFRESH_MS;
    if (shouldRefreshRouting) {
      try {
        const remainingStops = (route.stops || []).filter(
          (s) => !s.completedAt && s.lat != null && s.lng != null
        );
        if (remainingStops.length) {
          const result = await computeRouteDistance(
            [{ lat, lng }, ...remainingStops],
            { includeGeometry: true }
          );
          route.remainingDistanceMeters = result.distanceMeters;
          route.remainingDurationSec = result.durationSec;
          route.remainingRouteCoordinates = result.coordinates;
        } else {
          route.remainingDistanceMeters = 0;
          route.remainingDurationSec = 0;
          route.remainingRouteCoordinates = [];
        }
        route.lastRoutingAt = now;
      } catch (err) {
        console.warn('OSRM nie odpowiedział dla bieżącej trasy:', err.message);
      }
    }

    await route.save();
    res.json({
      ok: true,
      currentLocation: route.currentLocation,
      distanceTraveledMeters: route.distanceTraveledMeters,
      routeDistanceMeters: route.routeDistanceMeters,
      routeDurationSec: route.routeDurationSec,
      remainingDistanceMeters: route.remainingDistanceMeters,
      remainingDurationSec: route.remainingDurationSec,
      remainingRouteCoordinates: route.remainingRouteCoordinates,
      lastPositionAt: route.lastPositionAt,
      trackLength: route.track.length,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/driver/routes/:id/stop/:stopIndex/complete — odhacz przystanek
router.patch('/routes/:id/stop/:stopIndex/complete', async (req, res, next) => {
  try {
    const found = await findMyRoute(req, res);
    if (!found) return;
    const { route } = found;

    const idx = Number(req.params.stopIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= route.stops.length) {
      return res.status(400).json({ error: 'Nieprawidłowy indeks przystanku' });
    }

    // Toggle: jeśli już ukończony → cofnij, w przeciwnym razie oznacz
    route.stops[idx].completedAt = route.stops[idx].completedAt ? null : new Date();
    route.lastRoutingAt = null;
    await route.save();

    // Jeśli to był ostatni przystanek → oznacz zamówienie jako dostarczone
    if (route.stops[idx].completedAt && route.stops[idx].orderId) {
      const OrderModel = await getOrderModel(route.companyId);
      await OrderModel.updateOne(
        { _id: route.stops[idx].orderId },
        { status: 'dostarczone' }
      );
    }

    res.json({
      ok: true,
      stopIndex: idx,
      completedAt: route.stops[idx].completedAt,
      stops: route.stops.map((s) => ({ completedAt: s.completedAt || null })),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
