const express = require('express');
const mongoose = require('mongoose');
const { getRouteModel } = require('../lib/getRouteModel');
const { getOrderModel } = require('../lib/getOrderModel');
const Company = require('../models/Company');
const { driverRequired } = require('../middleware/driverAuth');
const { requirePremium } = require('../middleware/plan');
const { driverPositionLimiter } = require('../middleware/rateLimit');
const { routeThrough, routeSteps, estimateLegs } = require('../lib/osrm');
const { normalizePoints, planPositionUpdate } = require('../lib/positionUpdate');
const { computeEtas, computeReturnEta } = require('../lib/fleet');
const { shouldRefreshRouting } = require('../lib/routingRefresh');
const { statusChangeSet, orderIdsOfStops } = require('../lib/routeLifecycle');
const { isCoord } = require('../lib/geometry');
const {
  MAX_PHOTOS, MAX_PHOTO_BYTES, isValidUploadId, isJpeg, photoPathname, parseTakenAt, sanitizeSignature, proofSummary,
} = require('../lib/proof');
const { putPhoto, deletePhotos } = require('../lib/blobStore');

const router = express.Router();
router.use(driverRequired);

// Jak często odświeżamy pozostałą drogę przez OSRM (najwyżej) — dla wszystkich klientów kierowcy.

function httpError(status, message, code) {
  const err = new Error(message);
  err.status = status;
  if (code) err.code = code;
  return err;
}

// Szuka trasy należącej do zalogowanego kierowcy (w kolekcji jego firmy). Rzuca 404, gdy brak.
async function loadMyRoute(req, select) {
  if (!mongoose.isValidObjectId(req.params.id)) throw httpError(404, 'Trasa nie znaleziona lub nie należy do Ciebie');
  const RouteModel = await getRouteModel(req.driver.companyId);
  let query = RouteModel.findOne({ _id: req.params.id, driverId: req.driver.id });
  if (select) query = query.select(select);
  const route = await query.lean();
  if (!route) throw httpError(404, 'Trasa nie znaleziona lub nie należy do Ciebie');
  return { RouteModel, route };
}

async function companyStartPoint(companyId) {
  if (!companyId) return null;
  const company = await Company.findById(companyId).select('headquarters').lean();
  return company?.headquarters?.lat != null && company?.headquarters?.lng != null ? company.headquarters : null;
}

function serializeStop(s) {
  return {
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
    serviceMinutes: s.serviceMinutes ?? null,
    legDistanceMeters: s.legDistanceMeters ?? null,
    legDurationSec: s.legDurationSec ?? null,
    plannedArrivalAt: s.plannedArrivalAt || null,
    arrivedAt: s.arrivedAt || null,
    completedAt: s.completedAt || null,
    // Dowód dostawy: kierowca widzi tylko, co już wysłał (id zdjęć do ewentualnego usunięcia, czy jest podpis).
    proof: {
      photos: ((s.proof && s.proof.photos) || []).map((p) => ({ id: p.id, takenAt: p.takenAt || null })),
      signed: proofSummary(s.proof).signed,
    },
  };
}

// Serializacja trasy dla kierowcy (bez danych wrażliwych). Lista jest „chuda” (bez śladu i
// geometrii); szczegóły (detail=true) zawierają ślad i drogę do narysowania na mapie.
function serializeRouteForDriver(r, fallbackStartPoint = null, { detail = false } = {}) {
  const obj = r.toObject ? r.toObject() : r;
  const out = {
    id: obj._id,
    title: obj.title,
    status: obj.status,
    plannedDate: obj.plannedDate || null,
    startPoint: obj.startPoint?.lat != null && obj.startPoint?.lng != null
      ? obj.startPoint
      : fallbackStartPoint,
    vehicleId: obj.vehicleId || null,
    stops: (obj.stops || []).map(serializeStop),
    plannedStartAt: obj.plannedStartAt || null,
    plannedEndAt: obj.plannedEndAt || null,
    returnToBase: !!obj.returnToBase,
    routeDistanceMeters: obj.routeDistanceMeters ?? null,
    routeDurationSec: obj.routeDurationSec ?? null,
    routeServiceSec: obj.routeServiceSec ?? null,
    returnLegDistanceMeters: obj.returnLegDistanceMeters ?? null,
    returnLegDurationSec: obj.returnLegDurationSec ?? null,
    startedAt: obj.startedAt || null,
    finishedAt: obj.finishedAt || null,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  };
  if (detail) {
    out.currentLocation = obj.currentLocation || null;
    out.track = obj.track || [];
    out.distanceTraveledMeters = obj.distanceTraveledMeters || 0;
    out.plannedRouteCoordinates = obj.plannedRouteCoordinates || [];
    out.remainingDistanceMeters = obj.remainingDistanceMeters ?? null;
    out.remainingDurationSec = obj.remainingDurationSec ?? null;
    out.remainingRouteCoordinates = obj.remainingRouteCoordinates || [];
    out.lastPositionAt = obj.lastPositionAt || null;
  }
  return out;
}

// GET /api/driver/routes — moje aktywne trasy (zaplanowane + w realizacji), lista bez śladu
router.get('/routes', async (req, res, next) => {
  try {
    const RouteModel = await getRouteModel(req.driver.companyId);
    const routes = await RouteModel.find({
      driverId: req.driver.id,
      status: { $in: ['zaplanowana', 'w_realizacji'] },
    })
      .select('-plannedRouteCoordinates -remainingRouteCoordinates -track -remainingLegs')
      .sort({ plannedDate: 1, createdAt: -1 })
      .lean();
    const fallback = await companyStartPoint(req.driver.companyId);
    res.json(routes.map((route) => serializeRouteForDriver(route, fallback)));
  } catch (err) {
    next(err);
  }
});

// GET /api/driver/routes/:id — szczegóły mojej trasy (ze śladem i drogą)
router.get('/routes/:id', async (req, res, next) => {
  try {
    const { route } = await loadMyRoute(req);
    const fallback = await companyStartPoint(req.driver.companyId);
    res.json(serializeRouteForDriver(route, fallback, { detail: true }));
  } catch (err) {
    next(err);
  }
});

// POST /api/driver/routes/:id/start — kierowca rozpoczyna trasę (zaplanowana → w_realizacji).
// Od tej chwili wolno wysyłać pozycje GPS i odhaczać przystanki. Idempotentne.
router.post('/routes/:id/start', async (req, res, next) => {
  try {
    const { RouteModel, route } = await loadMyRoute(req, 'status');
    const fallback = await companyStartPoint(req.driver.companyId);
    if (route.status === 'w_realizacji') {
      const current = await RouteModel.findById(route._id).lean();
      return res.json(serializeRouteForDriver(current, fallback, { detail: true }));
    }
    if (route.status !== 'zaplanowana') {
      throw httpError(409, 'Tej trasy nie można już rozpocząć', 'ROUTE_NOT_PLANNED');
    }
    const other = await RouteModel.exists({
      driverId: req.driver.id,
      status: 'w_realizacji',
      _id: { $ne: route._id },
    });
    if (other) {
      throw httpError(409, 'Masz już rozpoczętą inną trasę — zakończ ją przed startem kolejnej', 'ANOTHER_ROUTE_ACTIVE');
    }
    const updated = await RouteModel.findOneAndUpdate(
      { _id: route._id, driverId: req.driver.id, status: 'zaplanowana' },
      { $set: statusChangeSet('w_realizacji') },
      { new: true }
    ).lean();
    if (!updated) throw httpError(409, 'Status trasy właśnie się zmienił — odśwież listę');
    res.json(serializeRouteForDriver(updated, fallback, { detail: true }));
  } catch (err) {
    next(err);
  }
});

// POST /api/driver/routes/:id/finish — kierowca kończy trasę, gdy wszystkie przystanki są odhaczone
// (w_realizacji → zakonczona). Zamówienia z trasy dostają status „dostarczone” — tak samo jak przy
// zakończeniu przez dyspozytora. Idempotentne.
router.post('/routes/:id/finish', async (req, res, next) => {
  try {
    const { RouteModel, route } = await loadMyRoute(req, 'status stops.completedAt stops.orderId');
    const fallback = await companyStartPoint(req.driver.companyId);
    if (route.status === 'zakonczona') {
      const current = await RouteModel.findById(route._id).lean();
      return res.json(serializeRouteForDriver(current, fallback, { detail: true }));
    }
    if (route.status !== 'w_realizacji') {
      throw httpError(409, 'Trasa nie jest w realizacji', 'ROUTE_NOT_ACTIVE');
    }
    if ((route.stops || []).some((s) => !s.completedAt)) {
      throw httpError(409, 'Odhacz wszystkie przystanki, aby zakończyć trasę', 'STOPS_PENDING');
    }
    const updated = await RouteModel.findOneAndUpdate(
      { _id: route._id, driverId: req.driver.id, status: 'w_realizacji' },
      { $set: statusChangeSet('zakonczona') },
      { new: true }
    ).lean();
    if (!updated) throw httpError(409, 'Status trasy właśnie się zmienił — odśwież listę');

    const orderIds = orderIdsOfStops(updated.stops);
    if (orderIds.length) {
      const OrderModel = await getOrderModel(updated.companyId);
      await OrderModel.updateMany({ _id: { $in: orderIds } }, { status: 'dostarczone' });
    }
    res.json(serializeRouteForDriver(updated, fallback, { detail: true }));
  } catch (err) {
    next(err);
  }
});

// Zapis paczki pozycji GPS: jedna atomowa aktualizacja trasy, bez OSRM i bez wczytywania całego
// dokumentu. Zwraca niewielką odpowiedź (m.in. wykryte przyjazdy na przystanki).
async function handlePositions(req, res, next) {
  try {
    const now = Date.now();
    const raw = Array.isArray(req.body?.points) ? req.body.points : null;
    if (!raw || raw.length === 0) throw httpError(400, 'Brak punktów pozycji GPS');

    const { points, rejected } = normalizePoints(raw, now);
    if (!points.length) {
      throw httpError(400, 'Żadna pozycja nie została przyjęta (nieprawidłowe współrzędne lub zbyt niska dokładność)', 'NO_VALID_POINTS');
    }

    const { RouteModel, route } = await loadMyRoute(
      req,
      'status currentLocation stops.lat stops.lng stops.completedAt stops.arrivedAt'
    );
    if (route.status !== 'w_realizacji') {
      throw httpError(409, 'Trasa nie jest w realizacji — rozpocznij trasę, aby wysyłać pozycję', 'ROUTE_NOT_ACTIVE');
    }

    const result = planPositionUpdate({ route, points, now, source: 'phone' });
    if (result.update) {
      await RouteModel.updateOne({ _id: route._id, status: 'w_realizacji' }, result.update);
    }
    // Przyjazd osobnym, warunkowym zapisem: nie nadpisujemy wcześniejszego arrivedAt.
    for (const arrival of result.arrivals) {
      await RouteModel.updateOne(
        { _id: route._id, [`stops.${arrival.index}.arrivedAt`]: null },
        { $set: { [`stops.${arrival.index}.arrivedAt`]: arrival.at } }
      );
    }

    res.json({
      ok: true,
      accepted: result.accepted,
      rejected: rejected.length,
      stale: result.stale,
      lastPositionAt: result.update ? new Date(now) : route.currentLocation?.receivedAt || null,
      serverTime: new Date(now).toISOString(),
      arrivals: result.arrivals.map((a) => ({ index: a.index, at: a.at })),
    });
  } catch (err) {
    next(err);
  }
}

// POST /api/driver/routes/:id/positions — paczka pozycji { points: [{lat,lng,ts,heading?,speed?,accuracy?}] }
router.post('/routes/:id/positions', driverPositionLimiter, requirePremium(), handlePositions);

// POST /api/driver/routes/:id/position — pojedyncza pozycja (zgodność ze starszą wersją PWA w cache)
router.post(
  '/routes/:id/position',
  driverPositionLimiter,
  requirePremium(),
  (req, res, next) => {
    req.body = { points: [req.body || {}] };
    next();
  },
  handlePositions
);

// GET /api/driver/routes/:id/navigation?lat=..&lng=.. — manewry do najbliższego nieukończonego
// przystanku (mini-nawigacja w aplikacji). Pozycja służy tylko do wyliczenia, nic nie jest zapisywane.
// Odpowiedź: { stopIndex, distanceMeters, durationSec, coordinates, steps }; stopIndex=null, gdy nie ma dokąd jechać.
router.get('/routes/:id/navigation', requirePremium(), async (req, res, next) => {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      throw httpError(400, 'Nieprawidłowe współrzędne GPS');
    }
    const { route } = await loadMyRoute(req, 'status stops');
    if (route.status !== 'w_realizacji') throw httpError(409, 'Trasa nie jest w realizacji');

    const stopIndex = (route.stops || []).findIndex((s) => !s.completedAt && isCoord(s));
    if (stopIndex === -1) return res.json({ stopIndex: null });

    const stop = route.stops[stopIndex];
    try {
      const nav = await routeSteps({ lat, lng }, { lat: stop.lat, lng: stop.lng });
      res.json({ stopIndex, ...nav });
    } catch (err) {
      console.warn('OSRM nie odpowiedział dla nawigacji:', err.message);
      throw httpError(502, 'Nie udało się wyznaczyć trasy');
    }
  } catch (err) {
    next(err);
  }
});

// GET /api/driver/routes/:id/live — pozostała droga, odcinki i ETA przystanków. Odświeża trasę
// przez OSRM najwyżej raz na minutę (aplikacja woła co ~2 min i po odhaczeniu przystanku).
router.get('/routes/:id/live', requirePremium(), async (req, res, next) => {
  try {
    const now = Date.now();
    const { RouteModel, route } = await loadMyRoute(req, '-track -plannedRouteCoordinates');

    let current = route;
    const loc = route.currentLocation;
    const stale = shouldRefreshRouting({
      lastRoutingAt: route.lastRoutingAt, lastRoutingFrom: route.lastRoutingFrom, location: loc, now,
    });
    if (route.status === 'w_realizacji' && stale && loc?.lat != null && loc?.lng != null) {
      const remaining = (route.stops || []).filter((s) => !s.completedAt);
      const set = { lastRoutingAt: new Date(now), lastRoutingFrom: { lat: loc.lat, lng: loc.lng } };
      // Trasa z powrotem do siedziby: ostatnim punktem jest siedziba (też po odhaczeniu wszystkich przystanków).
      let base = null;
      if (route.returnToBase) {
        base = isCoord(route.startPoint) ? route.startPoint : await companyStartPoint(req.driver.companyId);
        if (!isCoord(base)) base = null;
      }
      const pinned = remaining.filter(isCoord);
      const points = [{ lat: loc.lat, lng: loc.lng }, ...pinned];
      if (base) points.push({ lat: base.lat, lng: base.lng });

      if (points.length < 2) {
        Object.assign(set, {
          remainingDistanceMeters: 0, remainingDurationSec: 0, remainingRouteCoordinates: [], remainingLegs: [],
          remainingReturnLeg: null,
        });
      } else {
        let legsAll;
        let coordinates = [];
        let distance = 0;
        let duration = 0;
        try {
          const result = await routeThrough(points, { geometry: true });
          legsAll = result.legs;
          coordinates = result.coordinates || [];
          distance = result.distanceMeters;
          duration = result.durationSec;
        } catch (err) {
          console.warn('OSRM nie odpowiedział dla bieżącej trasy:', err.message);
          legsAll = estimateLegs(points);
          distance = legsAll.reduce((sum, l) => sum + l.distanceMeters, 0);
          duration = legsAll.reduce((sum, l) => sum + l.durationSec, 0);
        }
        const zero = { durationSec: 0, distanceMeters: 0 };
        const returnLeg = base ? legsAll[legsAll.length - 1] || zero : null;
        const stopLegs = base ? legsAll.slice(0, -1) : legsAll;
        // jeden odcinek na KAŻDY nieukończony przystanek (bez współrzędnych: zerowy)
        let k = 0;
        const legs = remaining.map((s) => (isCoord(s) ? stopLegs[k++] || zero : zero));
        Object.assign(set, {
          remainingDistanceMeters: distance,
          remainingDurationSec: duration,
          remainingRouteCoordinates: coordinates,
          remainingLegs: legs.map((l) => ({ durationSec: l.durationSec, distanceMeters: l.distanceMeters })),
          remainingReturnLeg: returnLeg
            ? { durationSec: returnLeg.durationSec, distanceMeters: returnLeg.distanceMeters }
            : null,
        });
      }
      await RouteModel.updateOne({ _id: route._id, status: 'w_realizacji' }, { $set: set });
      current = { ...route, ...set };
    }

    res.json({
      status: current.status,
      remaining: {
        distanceMeters: current.remainingDistanceMeters ?? null,
        durationSec: current.remainingDurationSec ?? null,
        coordinates: current.remainingRouteCoordinates || [],
      },
      etas: computeEtas(current, now),
      returnEtaAt: computeReturnEta(current, now),
      lastRoutingAt: current.lastRoutingAt || null,
      serverTime: new Date(now).toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/driver/routes/:id/stop/:stopIndex/complete — odhacz przystanek (przełącznik).
// Zmiana atomowa; odhaczenie → zamówienie „dostarczone”, cofnięcie → z powrotem „w_trasie”.
router.patch('/routes/:id/stop/:stopIndex/complete', async (req, res, next) => {
  try {
    const { RouteModel, route } = await loadMyRoute(req, 'status stops.completedAt stops.orderId');
    if (route.status !== 'w_realizacji') {
      throw httpError(409, 'Najpierw rozpocznij trasę, aby odhaczać przystanki', 'ROUTE_NOT_ACTIVE');
    }

    const idx = Number(req.params.stopIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= route.stops.length) {
      throw httpError(400, 'Nieprawidłowy indeks przystanku');
    }

    const wasDone = !!route.stops[idx].completedAt;
    const now = new Date();
    const path = `stops.${idx}.completedAt`;
    // Warunek na poprzedni stan: dwa równoległe kliknięcia nie „odklikają” się nawzajem.
    const result = await RouteModel.updateOne(
      { _id: route._id, status: 'w_realizacji', [path]: wasDone ? { $ne: null } : null },
      { $set: { [path]: wasDone ? null : now, lastRoutingAt: null, remainingLegs: [] } }
    );

    const orderId = route.stops[idx].orderId;
    if (result.matchedCount > 0 && orderId) {
      const OrderModel = await getOrderModel(req.driver.companyId);
      if (wasDone) {
        await OrderModel.updateOne({ _id: orderId, status: 'dostarczone' }, { status: 'w_trasie' });
      } else {
        await OrderModel.updateOne({ _id: orderId }, { status: 'dostarczone' });
      }
    }

    const fresh = await RouteModel.findById(route._id).select('stops.completedAt stops.arrivedAt').lean();
    res.json({
      ok: true,
      stopIndex: idx,
      completedAt: fresh.stops[idx].completedAt || null,
      stops: fresh.stops.map((s) => ({ completedAt: s.completedAt || null, arrivedAt: s.arrivedAt || null })),
    });
  } catch (err) {
    next(err);
  }
});

// ── Dowód dostawy: zdjęcia i podpis (WYTYCZNE rozdz. 9) ───────────────────────────────────────────
// Dostępny w obu planach. Tylko dla trasy w realizacji — po zamknięciu serwer odrzuca (409), więc aplikacja
// opróżnia kolejkę dowodów przed „Zakończ trasę”.

function parseStopIndex(req, route) {
  const idx = Number(req.params.stopIndex);
  if (!Number.isInteger(idx) || idx < 0 || idx >= route.stops.length) throw httpError(400, 'Nieprawidłowy indeks przystanku');
  return idx;
}

const photoBody = express.raw({ type: ['image/jpeg', 'application/octet-stream'], limit: MAX_PHOTO_BYTES });
const photoLimitError = () => httpError(409, `Do przystanku można dodać najwyżej ${MAX_PHOTOS} zdjęcia`, 'PHOTO_LIMIT');

// POST …/stop/:i/photos — surowy JPEG; X-Upload-Id (uuid z aplikacji) czyni ponowienie idempotentnym.
router.post('/routes/:id/stop/:stopIndex/photos', photoBody, async (req, res, next) => {
  let stored = null;
  try {
    const uploadId = req.get('x-upload-id');
    if (!isValidUploadId(uploadId)) throw httpError(400, 'Brak lub nieprawidłowy identyfikator wysyłki', 'INVALID_UPLOAD_ID');
    const buffer = req.body;
    if (!Buffer.isBuffer(buffer) || !buffer.length) throw httpError(400, 'Brak zdjęcia w żądaniu', 'INVALID_IMAGE');
    if (!isJpeg(buffer)) throw httpError(400, 'Plik nie jest zdjęciem JPEG', 'INVALID_IMAGE');

    const { RouteModel, route } = await loadMyRoute(req, 'status companyId stops.proof stops.orderId');
    if (route.status !== 'w_realizacji') throw httpError(409, 'Trasa nie jest w realizacji', 'ROUTE_NOT_ACTIVE');
    const idx = parseStopIndex(req, route);

    const photos = route.stops[idx].proof?.photos || [];
    const existing = photos.find((p) => p.id === uploadId);
    if (existing) return res.json({ ok: true, duplicate: true, photo: { id: existing.id, takenAt: existing.takenAt || null } });
    if (photos.length >= MAX_PHOTOS) throw photoLimitError();

    const pathname = photoPathname(req.driver.companyId, route._id, idx, uploadId);
    await putPhoto(pathname, buffer);
    stored = pathname;
    const photo = { id: uploadId, pathname, takenAt: parseTakenAt(req.get('x-taken-at')), size: buffer.length };

    // Warunkowy zapis: bez duplikatu i bez przekroczenia limitu (równoległe wysyłki nie obchodzą limitu).
    const base = `stops.${idx}.proof.photos`;
    const result = await RouteModel.updateOne(
      {
        _id: route._id,
        status: 'w_realizacji',
        [`${base}.id`]: { $ne: uploadId },
        [`${base}.${MAX_PHOTOS - 1}`]: { $exists: false },
      },
      { $push: { [base]: photo } }
    );
    if (result.matchedCount === 0) {
      const fresh = await RouteModel.findById(route._id).select('status stops.proof').lean();
      const again = (fresh?.stops?.[idx]?.proof?.photos || []).find((p) => p.id === uploadId);
      if (again) return res.json({ ok: true, duplicate: true, photo: { id: again.id, takenAt: again.takenAt || null } });
      await deletePhotos([pathname]);
      stored = null;
      if (fresh?.status !== 'w_realizacji') throw httpError(409, 'Trasa nie jest w realizacji', 'ROUTE_NOT_ACTIVE');
      throw photoLimitError();
    }
    stored = null;
    res.status(201).json({ ok: true, photo: { id: photo.id, takenAt: photo.takenAt } });
  } catch (err) {
    if (stored) await deletePhotos([stored]); // plik bez wpisu w bazie nie ma właściciela
    next(err);
  }
});

// DELETE …/stop/:i/photos/:photoId — zdjęcie zrobione przez pomyłkę (tylko przy trasie w realizacji).
router.delete('/routes/:id/stop/:stopIndex/photos/:photoId', async (req, res, next) => {
  try {
    const { RouteModel, route } = await loadMyRoute(req, 'status stops.proof');
    if (route.status !== 'w_realizacji') throw httpError(409, 'Trasa nie jest w realizacji', 'ROUTE_NOT_ACTIVE');
    const idx = parseStopIndex(req, route);
    const photo = (route.stops[idx].proof?.photos || []).find((p) => p.id === req.params.photoId);
    if (!photo) return res.json({ ok: true, removed: false });
    await RouteModel.updateOne(
      { _id: route._id, status: 'w_realizacji' },
      { $pull: { [`stops.${idx}.proof.photos`]: { id: photo.id } } }
    );
    await deletePhotos([photo.pathname]);
    res.json({ ok: true, removed: true });
  } catch (err) {
    next(err);
  }
});

// PUT …/stop/:i/signature — podpis jako obrysy { width, height, strokes, signerName? }; ponowny zapis zastępuje.
router.put('/routes/:id/stop/:stopIndex/signature', async (req, res, next) => {
  try {
    const checked = sanitizeSignature(req.body);
    if (!checked.ok) throw httpError(400, checked.error, 'INVALID_SIGNATURE');
    const { RouteModel, route } = await loadMyRoute(req, 'status stops.orderId');
    if (route.status !== 'w_realizacji') throw httpError(409, 'Trasa nie jest w realizacji', 'ROUTE_NOT_ACTIVE');
    const idx = parseStopIndex(req, route);
    const result = await RouteModel.updateOne(
      { _id: route._id, status: 'w_realizacji' },
      { $set: { [`stops.${idx}.proof.signature`]: checked.value } }
    );
    if (result.matchedCount === 0) throw httpError(409, 'Trasa nie jest w realizacji', 'ROUTE_NOT_ACTIVE');
    res.json({ ok: true, signedAt: checked.value.signedAt });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
