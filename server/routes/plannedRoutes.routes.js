const express = require('express');
const mongoose = require('mongoose');
const Vehicle = require('../models/Vehicle');
const Driver = require('../models/Driver');
const Company = require('../models/Company');
const { getRouteModel, getAllRouteModels } = require('../lib/getRouteModel');
const { getOrderModel } = require('../lib/getOrderModel');
const { authRequired, requireMinRole } = require('../middleware/auth');
const { requirePremium, companyHasPremium } = require('../middleware/plan');
const { planRoute, DEFAULT_SERVICE_MINUTES } = require('../lib/planService');
const {
  ROUTE_STATUSES, canTransition, statusChangeSet, orderIdsOfStops,
} = require('../lib/routeLifecycle');
const { purgeOldTracking, purgeOldProof } = require('../lib/retention');
const { buildRouteEntry, buildDeviceEntry } = require('../lib/fleet');
const { carryStopProgress, addedOrderIds } = require('../lib/routeEdit');
const { TtlCache } = require('../lib/ttlCache');
const { Readable } = require('node:stream');
const { proofSummary, serializeProof } = require('../lib/proof');
const { getPhoto } = require('../lib/blobStore');

const fleetCache = new TtlCache({ ttlMs: 5_000, max: 50 });

const router = express.Router();
router.use(authRequired, requireMinRole('admin'));

const MAX_PLAN_ORDERS = 500;
const FLEET_DEVICE_WINDOW_MS = 24 * 3_600_000;

function httpError(status, message, code) {
  const err = new Error(message);
  err.status = status;
  if (code) err.code = code;
  return err;
}

// detail: pełny dowód (obrysy podpisu); w liście tras tylko podsumowanie, żeby odpowiedź nie puchła.
function serializeStop(s, { detail = false } = {}) {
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
    proofSummary: proofSummary(s.proof),
    ...(detail ? { proof: serializeProof(s.proof) } : {}),
  };
}

function serializeStartPoint(point) {
  if (!point) return null;
  const data = {
    name: point.name || 'Siedziba firmy',
    address: point.address || '',
    postalCode: point.postalCode || '',
    city: point.city || '',
    country: point.country || 'pl',
    lat: point.lat ?? null,
    lng: point.lng ?? null,
  };
  return data.lat != null && data.lng != null ? data : null;
}

// Lista tras jest „chuda”: bez geometrii, śladu i pozycji (potrafią ważyć setki KB na trasę).
// detail=true dokłada geometrię planowanej drogi, a dla firm Premium także dane śledzenia.
function serializeRoute(
  r,
  { vehicleMap = new Map(), driverMap = new Map(), companyMap = new Map() } = {},
  { detail = false, premium = false } = {}
) {
  const obj = r.toObject ? r.toObject() : r;
  const stops = (obj.stops || []).map((s) => serializeStop(s, { detail }));
  const vehicle = obj.vehicleId ? vehicleMap.get(obj.vehicleId.toString()) || null : null;
  const driver = obj.driverId ? driverMap.get(obj.driverId.toString()) || null : null;
  const completedStops = stops.filter((s) => s.completedAt).length;
  const company = obj.companyId ? companyMap.get(obj.companyId.toString()) : null;
  const serviceSec = obj.routeServiceSec ?? null;
  const out = {
    id: obj._id,
    companyId: obj.companyId || null,
    title: obj.title,
    status: obj.status,
    vehicleId: obj.vehicleId || null,
    vehicle: vehicle ? { id: vehicle._id, name: vehicle.name, plate: vehicle.plate } : null,
    driverId: obj.driverId || null,
    driver: driver
      ? {
          id: driver._id,
          fullName: driver.fullName,
          email: driver.email,
          phone: driver.phone || '',
          licenseNumber: driver.licenseNumber || '',
        }
      : null,
    plannedDate: obj.plannedDate || null,
    startPoint: serializeStartPoint(obj.startPoint) || serializeStartPoint(company?.headquarters),
    stops,
    stopsCount: stops.length,
    completedStopsCount: completedStops,
    totalAmount: stops.reduce((sum, s) => sum + (s.amount || 0), 0),
    // Harmonogram (czasy szacunkowe, bez korków)
    plannedStartAt: obj.plannedStartAt || null,
    plannedEndAt: obj.plannedEndAt || null,
    returnToBase: !!obj.returnToBase,
    routeDistanceMeters: obj.routeDistanceMeters ?? null,
    routeDurationSec: obj.routeDurationSec ?? null,
    routeServiceSec: serviceSec,
    returnLegDistanceMeters: obj.returnLegDistanceMeters ?? null,
    returnLegDurationSec: obj.returnLegDurationSec ?? null,
    routeTotalSec: obj.routeDurationSec != null && serviceSec != null ? obj.routeDurationSec + serviceSec : null,
    planEngine: obj.planEngine || null,
    startedAt: obj.startedAt || null,
    finishedAt: obj.finishedAt || null,
    createdBy: obj.createdBy || null,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  };
  if (detail) {
    out.plannedRouteCoordinates = obj.plannedRouteCoordinates || [];
    if (premium) {
      out.currentLocation = obj.currentLocation || null;
      out.distanceTraveledMeters = obj.distanceTraveledMeters || 0;
      out.remainingDistanceMeters = obj.remainingDistanceMeters ?? null;
      out.remainingDurationSec = obj.remainingDurationSec ?? null;
      out.remainingRouteCoordinates = obj.remainingRouteCoordinates || [];
      out.lastPositionAt = obj.lastPositionAt || null;
      out.trackLength = (obj.track || []).length;
    }
  }
  return out;
}

// Dociąga pojazdy i kierowców dla listy tras (kolekcje dynamiczne — bez populate)
async function buildLookupMaps(routes) {
  const vehicleIds = [...new Set(routes.map((r) => r.vehicleId?.toString()).filter(Boolean))];
  const driverIds = [...new Set(routes.map((r) => r.driverId?.toString()).filter(Boolean))];
  const companyIds = [...new Set(routes.map((r) => r.companyId?.toString()).filter(Boolean))];
  const [vehicles, drivers, companies] = await Promise.all([
    vehicleIds.length ? Vehicle.find({ _id: { $in: vehicleIds } }).lean() : [],
    driverIds.length ? Driver.find({ _id: { $in: driverIds } }).lean() : [],
    companyIds.length ? Company.find({ _id: { $in: companyIds } }).select('headquarters').lean() : [],
  ]);
  return {
    vehicleMap: new Map(vehicles.map((v) => [v._id.toString(), v])),
    driverMap: new Map(drivers.map((d) => [d._id.toString(), d])),
    companyMap: new Map(companies.map((c) => [c._id.toString(), c])),
  };
}

// Snapshot pól zamówienia do przystanku trasy
function orderToStop(order) {
  const [lng, lat] = order.location?.coordinates || [];
  return {
    orderId: order._id,
    title: order.title,
    firstName: order.firstName,
    lastName: order.lastName,
    phone: order.phone,
    address: order.address,
    postalCode: order.postalCode,
    city: order.city,
    country: order.country || 'pl',
    lat: lat ?? null,
    lng: lng ?? null,
    amount: order.amount ?? null,
    deliveryDate: order.deliveryDate || null,
    // nadpisanie czasu pobytu z zamówienia (np. montaż); null = domyślny czas firmy
    serviceMinutes: order.serviceMinutes ?? null,
  };
}

// Uwagi do zamówień (order.details) dokładane do przystanków przy odczycie szczegółów trasy —
// na żywo z zamówienia, więc działa też dla tras zapisanych, zanim snapshot je miał (wydruk dla kierowcy).
function attachOrderNotes(stops, orders) {
  const byId = new Map(orders.map((o) => [o._id.toString(), o]));
  return stops.map((s) => {
    const order = s.orderId ? byId.get(s.orderId.toString()) : null;
    return { ...s, notes: (order?.details || '').trim() };
  });
}

// Ładuje zamówienia po id i buduje snapshoty w kolejności z requestu
async function buildStopsSnapshot(companyId, orderIds) {
  const OrderModel = await getOrderModel(companyId);
  const orders = await OrderModel.find({ _id: { $in: orderIds } }).lean();
  const byId = new Map(orders.map((o) => [o._id.toString(), o]));
  return orderIds
    .map((id) => byId.get(id.toString()))
    .filter(Boolean)
    .map(orderToStop);
}

function validObjectIds(ids) {
  return Array.isArray(ids) && ids.every((id) => mongoose.isValidObjectId(id));
}

function parseDateOrThrow(value, label) {
  if (value === undefined || value === null || value === '') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw httpError(400, `${label}: nieprawidłowa data`);
  return d;
}

// Mapa nadpisań czasu pobytu {orderId: minuty} — odrzuca śmieci, przycina do 0–600.
function sanitizeServiceOverrides(input) {
  const out = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return out;
  for (const [id, value] of Object.entries(input)) {
    const n = Number(value);
    if (value === null || value === '' || !Number.isFinite(n)) continue;
    out[id] = Math.min(600, Math.max(0, Math.round(n)));
  }
  return out;
}

// Pojazd i kierowca muszą należeć do firmy trasy (admin nie może podpiąć cudzych zasobów).
async function assertCompanyRefs(companyId, vehicleId, driverId) {
  const scope = { companyId: companyId || null };
  if (vehicleId) {
    if (!mongoose.isValidObjectId(vehicleId) || !(await Vehicle.exists({ _id: vehicleId, ...scope }))) {
      throw httpError(400, 'Nie znaleziono pojazdu w Twojej firmie');
    }
  }
  if (driverId) {
    if (!mongoose.isValidObjectId(driverId) || !(await Driver.exists({ _id: driverId, ...scope }))) {
      throw httpError(400, 'Nie znaleziono kierowcy w Twojej firmie');
    }
  }
}

// Wylicza harmonogram (odcinki, czas pobytu, ETA, geometria) dla przystanków trasy i zapisuje go
// w dokumencie. Awaria OSRM nie blokuje zapisu — wtedy zostaje szacunek w linii prostej.
async function applyPlanToRoute(route, { company, serviceOverrides = {}, returnToBase, plannedStartAt }) {
  const start = route.startPoint?.lat != null && route.startPoint?.lng != null ? route.startPoint : null;
  const orders = route.stops.map((s, i) => ({
    id: s.orderId ? String(s.orderId) : `stop-${i}`,
    lat: s.lat,
    lng: s.lng,
    serviceMinutes: s.serviceMinutes,
  }));
  const plan = await planRoute({
    start,
    orders,
    optimize: false,
    returnToBase,
    departAt: plannedStartAt,
    serviceMinutes: serviceOverrides,
    defaultServiceMinutes: company?.planning?.serviceMinutes ?? DEFAULT_SERVICE_MINUTES,
    geometry: true,
    skippedPlacement: 'inPlace',
  });

  route.stops.forEach((stop, i) => {
    const p = plan.stops[i];
    stop.serviceMinutes = p.serviceMinutes;
    stop.legDistanceMeters = p.skipped ? null : p.legDistanceMeters;
    stop.legDurationSec = p.skipped ? null : p.legDurationSec;
    stop.plannedArrivalAt = !p.skipped && p.arriveAt ? new Date(p.arriveAt) : null;
  });

  const hasLegs = plan.totals.driveSec > 0 || plan.totals.distanceMeters > 0;
  route.plannedStartAt = plannedStartAt || null;
  route.plannedEndAt = plan.totals.endsAt ? new Date(plan.totals.endsAt) : null;
  route.returnToBase = !!returnToBase;
  route.routeDistanceMeters = hasLegs ? plan.totals.distanceMeters : null;
  route.routeDurationSec = hasLegs ? plan.totals.driveSec : null;
  route.routeServiceSec = plan.totals.serviceSec;
  route.planEngine = hasLegs ? plan.engine : null;
  route.returnLegDistanceMeters = plan.returnLeg ? plan.returnLeg.distanceMeters : null;
  route.returnLegDurationSec = plan.returnLeg ? plan.returnLeg.durationSec : null;
  route.plannedRouteCoordinates = plan.coordinates || [];
  return plan;
}

// Znajduje model + trasę po id (superadmin przeszukuje wszystkie kolekcje)
async function findRoute(req) {
  if (!mongoose.isValidObjectId(req.params.id)) return { Model: null, route: null };
  if (req.user.role === 'superadmin') {
    const models = await getAllRouteModels();
    for (const Model of models) {
      const route = await Model.findById(req.params.id);
      if (route) return { Model, route };
    }
    return { Model: null, route: null };
  }
  const Model = await getRouteModel(req.user.companyId);
  const route = await Model.findById(req.params.id);
  return { Model, route };
}

// GET /api/routes — lista „chuda” (bez geometrii, śladu i pozycji)
router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status && ROUTE_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }
    const heavy = '-plannedRouteCoordinates -remainingRouteCoordinates -track -remainingLegs -stops.proof.signature.strokes';

    let routes;
    if (req.user.role === 'superadmin') {
      const models = await getAllRouteModels();
      const results = await Promise.all(
        models.map((M) => M.find(filter).select(heavy).sort({ createdAt: -1 }).lean())
      );
      routes = results.flat().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    } else {
      const Model = await getRouteModel(req.user.companyId);
      // Retencja danych lokalizacji (najwyżej raz na godzinę); błąd czyszczenia nie psuje listy.
      await purgeOldTracking(Model).catch((err) => console.warn('Retencja GPS:', err.message));
      await purgeOldProof(Model).catch((err) => console.warn('Retencja dowodów dostawy:', err.message));
      routes = await Model.find(filter).select(heavy).sort({ createdAt: -1 }).lean();
    }

    const maps = await buildLookupMaps(routes);
    res.json(routes.map((r) => serializeRoute(r, maps)));
  } catch (err) {
    next(err);
  }
});

// GET /api/routes/fleet — mapa floty (Premium): trasy w realizacji z pozycją pojazdu, postępem,
// następnym przystankiem i opóźnieniem + pojazdy z lokalizatorem, które nie są na trasie.
router.get('/fleet', requirePremium(), async (req, res, next) => {
  try {
    const now = Date.now();
    // Kilku dyspozytorów odpytuje flotę równocześnie — odpowiedź na 5 s współdzielimy w obrębie firmy.
    const cacheKey = req.user.role === 'superadmin' ? 'all' : String(req.user.companyId || '');
    const cachedFleet = fleetCache.get(cacheKey);
    if (cachedFleet) return res.json(cachedFleet);
    const isSuper = req.user.role === 'superadmin';
    const models = isSuper ? await getAllRouteModels() : [await getRouteModel(req.user.companyId)];
    const projection = [
      'title', 'status', 'companyId', 'vehicleId', 'driverId', 'currentLocation', 'lastRoutingAt',
      'remainingLegs', 'remainingReturnLeg', 'returnToBase', 'remainingDistanceMeters', 'remainingDurationSec',
      'plannedEndAt', 'startedAt',
      'stops.title', 'stops.address', 'stops.postalCode', 'stops.city', 'stops.lat', 'stops.lng',
      'stops.completedAt', 'stops.arrivedAt', 'stops.plannedArrivalAt',
    ].join(' ');
    const routes = (await Promise.all(
      models.map((M) => M.find({ status: 'w_realizacji' }).select(projection).lean())
    )).flat();

    const vehicleScope = isSuper ? {} : { companyId: req.user.companyId || null };
    const vehicles = await Vehicle.find({
      $or: [
        { _id: { $in: routes.map((r) => r.vehicleId).filter(Boolean) } },
        { ...vehicleScope, trackerId: { $ne: null }, 'lastPosition.ts': { $gt: new Date(now - FLEET_DEVICE_WINDOW_MS) } },
      ],
    }).lean();
    const vehicleById = new Map(vehicles.map((v) => [v._id.toString(), v]));
    const driverIds = routes.map((r) => r.driverId).filter(Boolean);
    const drivers = driverIds.length ? await Driver.find({ _id: { $in: driverIds } }).lean() : [];
    const driverById = new Map(drivers.map((d) => [d._id.toString(), d]));

    const entries = routes.map((route) => buildRouteEntry({
      route,
      vehicle: route.vehicleId ? vehicleById.get(route.vehicleId.toString()) : null,
      driver: route.driverId ? driverById.get(route.driverId.toString()) : null,
      now,
    }));
    const onRoute = new Set(routes.map((r) => r.vehicleId?.toString()).filter(Boolean));
    vehicles.forEach((vehicle) => {
      if (onRoute.has(vehicle._id.toString()) || !vehicle.trackerId) return;
      const entry = buildDeviceEntry({ vehicle, now });
      if (entry) entries.push(entry);
    });

    const payload = { serverTime: new Date(now).toISOString(), entries };
    fleetCache.set(cacheKey, payload);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// POST /api/routes/plan — „Zaplanuj mi” i przeliczenie czasów bez zapisu trasy.
// Body: { orderIds[], optimize?, returnToBase?, departAt?, serviceMinutes?{orderId:min}, geometry? }
router.post('/plan', async (req, res, next) => {
  try {
    const { orderIds, optimize, returnToBase, departAt, serviceMinutes, geometry } = req.body || {};
    if (!Array.isArray(orderIds) || orderIds.length === 0) {
      throw httpError(400, 'Wskaż co najmniej jedno zamówienie do zaplanowania');
    }
    if (orderIds.length > MAX_PLAN_ORDERS) {
      throw httpError(400, `Jednorazowo można zaplanować maksymalnie ${MAX_PLAN_ORDERS} zamówień`);
    }
    if (!validObjectIds(orderIds)) throw httpError(400, 'Nieprawidłowy identyfikator zamówienia');
    const depart = parseDateOrThrow(departAt, 'Godzina wyjazdu');

    const companyId = req.user.companyId;
    const company = companyId
      ? await Company.findById(companyId).select('headquarters planning').lean()
      : null;
    const OrderModel = await getOrderModel(companyId);
    const docs = await OrderModel.find({ _id: { $in: orderIds } })
      .select('title location serviceMinutes').lean();
    const byId = new Map(docs.map((d) => [d._id.toString(), d]));
    const orders = orderIds
      .map((id) => byId.get(id.toString()))
      .filter(Boolean)
      .map((d) => ({
        id: d._id.toString(),
        lat: d.location?.coordinates?.[1] ?? null,
        lng: d.location?.coordinates?.[0] ?? null,
        serviceMinutes: d.serviceMinutes ?? null,
      }));
    if (!orders.length) throw httpError(400, 'Nie znaleziono wskazanych zamówień');

    const hq = company?.headquarters;
    const result = await planRoute({
      start: hq?.lat != null && hq?.lng != null ? { lat: hq.lat, lng: hq.lng } : null,
      orders,
      optimize: !!optimize,
      returnToBase: typeof returnToBase === 'boolean' ? returnToBase : !!company?.planning?.returnToBase,
      departAt: depart,
      serviceMinutes: sanitizeServiceOverrides(serviceMinutes),
      defaultServiceMinutes: company?.planning?.serviceMinutes ?? DEFAULT_SERVICE_MINUTES,
      geometry: !!geometry,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/routes/:id/stop/:stopIndex/photos/:photoId — zdjęcie dowodu dostawy (prywatne w Blob, strumieniowane przez
// serwer, tylko dla zalogowanego dyspozytora firmy). <img> nie wyśle nagłówka Authorization, więc panel pobiera plik jako blob.
router.get('/:id/stop/:stopIndex/photos/:photoId', async (req, res, next) => {
  try {
    const { route } = await findRoute(req);
    if (!route) return res.status(404).json({ error: 'Nie znaleziono trasy' });
    const idx = Number(req.params.stopIndex);
    const stop = Number.isInteger(idx) ? route.stops[idx] : null;
    const photo = stop && (stop.proof?.photos || []).find((p) => p.id === req.params.photoId);
    if (!photo) return res.status(404).json({ error: 'Nie znaleziono zdjęcia' });
    const file = await getPhoto(photo.pathname);
    if (!file) return res.status(404).json({ error: 'Plik zdjęcia nie istnieje (mógł zostać usunięty po okresie przechowywania)' });
    res.set({ 'Content-Type': file.contentType, 'Cache-Control': 'private, max-age=3600' });
    Readable.fromWeb(file.stream).on('error', next).pipe(res);
  } catch (err) {
    next(err);
  }
});

// GET /api/routes/:id
router.get('/:id', async (req, res, next) => {
  try {
    const { route } = await findRoute(req);
    if (!route) return res.status(404).json({ error: 'Nie znaleziono trasy' });
    const [maps, premium] = await Promise.all([
      buildLookupMaps([route]),
      companyHasPremium(route.companyId),
    ]);
    const out = serializeRoute(route, maps, { detail: true, premium });
    const orderIds = out.stops.map((s) => s.orderId).filter(Boolean);
    if (orderIds.length) {
      const OrderModel = await getOrderModel(route.companyId);
      const orders = await OrderModel.find({ _id: { $in: orderIds } }).select('details').lean();
      out.stops = attachOrderNotes(out.stops, orders);
    }
    res.json(out);
  } catch (err) {
    next(err);
  }
});

// POST /api/routes — zapis zaplanowanej trasy
// Body: { title, vehicleId?, driverId?, plannedDate?, stops:[orderId...], serviceMinutes?{orderId:min},
//         returnToBase?, plannedStartAt? }
router.post('/', async (req, res, next) => {
  try {
    const { title, vehicleId, driverId, plannedDate, stops, serviceMinutes, returnToBase, plannedStartAt } = req.body;
    if (!title?.trim()) return res.status(400).json({ error: 'Tytuł trasy jest wymagany' });
    if (!Array.isArray(stops) || stops.length === 0) {
      return res.status(400).json({ error: 'Trasa musi zawierać co najmniej jeden przystanek' });
    }
    if (!validObjectIds(stops)) throw httpError(400, 'Nieprawidłowy identyfikator zamówienia');
    const startAt = parseDateOrThrow(plannedStartAt, 'Godzina wyjazdu');
    await assertCompanyRefs(req.user.companyId, vehicleId, driverId);

    const stopsSnapshot = await buildStopsSnapshot(req.user.companyId, stops);
    if (stopsSnapshot.length === 0) {
      return res.status(400).json({ error: 'Nie znaleziono zamówień dla podanych przystanków' });
    }

    const Model = await getRouteModel(req.user.companyId);
    const company = req.user.companyId
      ? await Company.findById(req.user.companyId).select('headquarters planning').lean()
      : null;
    const route = new Model({
      companyId: req.user.companyId || null,
      title: title.trim(),
      vehicleId: vehicleId || null,
      driverId: driverId || null,
      plannedDate: plannedDate ? new Date(plannedDate) : null,
      startPoint: serializeStartPoint(company?.headquarters),
      status: 'zaplanowana',
      stops: stopsSnapshot,
      createdBy: req.user.id,
    });

    // Harmonogram + droga drogowa już przy planowaniu. Awaria publicznego OSRM nie blokuje
    // zapisu — mapa ma wtedy bezpieczny fallback do linii punktowej.
    await applyPlanToRoute(route, {
      company,
      serviceOverrides: sanitizeServiceOverrides(serviceMinutes),
      returnToBase: typeof returnToBase === 'boolean' ? returnToBase : !!company?.planning?.returnToBase,
      plannedStartAt: startAt,
    });
    await route.save();

    // Zamówienia z trasy przechodzą w status "w trasie"
    const OrderModel = await getOrderModel(req.user.companyId);
    await OrderModel.updateMany(
      { _id: { $in: orderIdsOfStops(route.stops) } },
      { status: 'w_trasie' }
    );

    const maps = await buildLookupMaps([route]);
    res.status(201).json(serializeRoute(route, maps, { detail: true, premium: false }));
  } catch (err) {
    next(err);
  }
});

// PUT /api/routes/:id — edycja tytułu/pojazdu/kierowcy/daty/przystanków/czasów
router.put('/:id', async (req, res, next) => {
  try {
    const { route } = await findRoute(req);
    if (!route) return res.status(404).json({ error: 'Nie znaleziono trasy' });
    if (route.status === 'zakonczona' || route.status === 'anulowana') {
      return res.status(409).json({ error: 'Nie można edytować zakończonej ani anulowanej trasy' });
    }

    const { title, vehicleId, driverId, plannedDate, stops, serviceMinutes, returnToBase, plannedStartAt } = req.body;
    if (title !== undefined) {
      if (!title.trim()) return res.status(400).json({ error: 'Tytuł trasy jest wymagany' });
      route.title = title.trim();
    }
    if (vehicleId !== undefined || driverId !== undefined) {
      await assertCompanyRefs(
        route.companyId,
        vehicleId !== undefined ? vehicleId : null,
        driverId !== undefined ? driverId : null
      );
    }
    if (vehicleId !== undefined) route.vehicleId = vehicleId || null;
    if (driverId !== undefined) route.driverId = driverId || null;
    if (plannedDate !== undefined) route.plannedDate = plannedDate ? new Date(plannedDate) : null;

    const startAt = plannedStartAt !== undefined
      ? parseDateOrThrow(plannedStartAt, 'Godzina wyjazdu')
      : route.plannedStartAt || null;
    const wasReturning = !!route.returnToBase;
    const returns = typeof returnToBase === 'boolean' ? returnToBase : wasReturning;
    // Dotychczasowe czasy pobytu zostają (jako nadpisania), chyba że żądanie poda nowe.
    const overrides = {};
    route.stops.forEach((s) => {
      if (s.orderId && s.serviceMinutes != null) overrides[String(s.orderId)] = s.serviceMinutes;
    });

    let stopsChanged = false;
    if (stops !== undefined) {
      if (!Array.isArray(stops) || stops.length === 0) {
        return res.status(400).json({ error: 'Trasa musi zawierać co najmniej jeden przystanek' });
      }
      if (!validObjectIds(stops)) throw httpError(400, 'Nieprawidłowy identyfikator zamówienia');
      const previous = route.stops.map((s) => s.toObject());
      const snapshot = await buildStopsSnapshot(route.companyId, stops);
      if (snapshot.length === 0) {
        return res.status(400).json({ error: 'Nie znaleziono zamówień dla podanych przystanków' });
      }
      // Postęp kierowcy (odhaczenie, przyjazd) zostaje przy przystankach, które zostały w trasie.
      carryStopProgress(previous, snapshot);
      route.stops = snapshot;
      stopsChanged = true;

      // Nowo dodane zamówienia → w_trasie (usunięte bez zmian)
      const addedIds = addedOrderIds(previous, snapshot);
      if (addedIds.length) {
        const OrderModel = await getOrderModel(route.companyId);
        await OrderModel.updateMany({ _id: { $in: addedIds } }, { status: 'w_trasie' });
      }
    }

    const replanNeeded = stopsChanged || serviceMinutes !== undefined
      || plannedStartAt !== undefined || typeof returnToBase === 'boolean';
    if (replanNeeded) {
      const company = route.companyId
        ? await Company.findById(route.companyId).select('planning').lean()
        : null;
      await applyPlanToRoute(route, {
        company,
        serviceOverrides: { ...overrides, ...sanitizeServiceOverrides(serviceMinutes) },
        returnToBase: returns,
        plannedStartAt: startAt,
      });
    }
    if (stopsChanged || returns !== wasReturning) {
      route.remainingDistanceMeters = null;
      route.remainingDurationSec = null;
      route.remainingRouteCoordinates = [];
      route.remainingLegs = [];
      route.remainingReturnLeg = null;
      route.lastRoutingAt = null;
    }

    await route.save();
    const maps = await buildLookupMaps([route]);
    res.json(serializeRoute(route, maps, { detail: true, premium: false }));
  } catch (err) {
    next(err);
  }
});

// PATCH /api/routes/:id/status — cykl życia trasy
router.patch('/:id/status', async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!ROUTE_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Nieprawidłowy status trasy' });
    }

    const { Model, route } = await findRoute(req);
    if (!route) return res.status(404).json({ error: 'Nie znaleziono trasy' });

    if (!canTransition(route.status, status)) {
      return res.status(400).json({
        error: `Nie można zmienić statusu z "${route.status}" na "${status}"`,
      });
    }

    // Ta sama reguła co w aplikacji kierowcy: jeden kierowca — jedna trasa w realizacji.
    if (status === 'w_realizacji' && route.driverId) {
      const busy = await Model.exists({ driverId: route.driverId, status: 'w_realizacji', _id: { $ne: route._id } });
      if (busy) {
        return res.status(409).json({ error: 'Ten kierowca ma już inną trasę w realizacji — zakończ ją przed startem kolejnej' });
      }
    }

    // Atomowo, z warunkiem na poprzedni status — dwa równoczesne kliknięcia (admin + kierowca)
    // nie wykonają przejścia podwójnie.
    const updated = await Model.findOneAndUpdate(
      { _id: route._id, status: route.status },
      { $set: statusChangeSet(status) },
      { new: true }
    );
    if (!updated) {
      return res.status(409).json({ error: 'Status trasy właśnie się zmienił — odśwież listę' });
    }

    // Zakończenie trasy → zamówienia dostarczone (anulowanie nie zmienia statusów)
    if (status === 'zakonczona') {
      const orderIds = orderIdsOfStops(updated.stops);
      if (orderIds.length) {
        const OrderModel = await getOrderModel(updated.companyId);
        await OrderModel.updateMany({ _id: { $in: orderIds } }, { status: 'dostarczone' });
      }
    }

    const [maps, premium] = await Promise.all([
      buildLookupMaps([updated]),
      companyHasPremium(updated.companyId),
    ]);
    res.json(serializeRoute(updated, maps, { detail: true, premium }));
  } catch (err) {
    next(err);
  }
});

// GET /api/routes/:id/track — pełne dane trackingowe (ślad, dystans, pozycja) — Premium
router.get('/:id/track', requirePremium(), async (req, res, next) => {
  try {
    const { route } = await findRoute(req);
    if (!route) return res.status(404).json({ error: 'Nie znaleziono trasy' });
    const obj = route.toObject ? route.toObject() : route;
    res.json({
      id: obj._id,
      status: obj.status,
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
      completedStopsCount: (obj.stops || []).filter((s) => s.completedAt).length,
      stopsCount: (obj.stops || []).length,
      // aktualny stan przystanków — mapa na żywo nie musi polegać na liście wczytanej wcześniej
      stopsState: (obj.stops || []).map((s) => ({
        completedAt: s.completedAt || null,
        arrivedAt: s.arrivedAt || null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/routes/:id — usuwa tylko trasę, statusy zamówień bez zmian
router.delete('/:id', async (req, res, next) => {
  try {
    const { route } = await findRoute(req);
    if (!route) return res.status(404).json({ error: 'Nie znaleziono trasy' });
    await route.deleteOne();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
// Eksport wewnętrznych funkcji wyłącznie na potrzeby testów jednostkowych (bez bazy danych).
module.exports.__test = { applyPlanToRoute, serializeRoute, orderToStop, sanitizeServiceOverrides, attachOrderNotes };
