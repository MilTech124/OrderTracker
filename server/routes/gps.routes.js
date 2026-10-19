const express = require('express');
const Vehicle = require('../models/Vehicle');
const { apiKeyRequired } = require('../middleware/apiKeyAuth');
const { requirePremium } = require('../middleware/plan');
const { getRouteModel } = require('../lib/getRouteModel');
const { normalizePoints, planPositionUpdate } = require('../lib/positionUpdate');
const { parseGenericBody, parseTraccarBody } = require('../lib/gpsIngest');

// Lokalizatory GPS w pojazdach (np. Teltonika przez bramkę Traccar) wysyłają pozycje po kluczu GPS
// firmy. Pozycja trafia do pojazdu (Vehicle.lastPosition) i — jeśli pojazd jest na trasie w
// realizacji — do trasy (ślad, dystans, wykrywanie przyjazdu), tak samo jak z telefonu kierowcy.
// Gdy telefon i lokalizator raportują jednocześnie, obowiązuje nowszy znacznik czasu.
const router = express.Router();
router.use(apiKeyRequired('gps'), requirePremium());

async function applyDevicePositions(company, items) {
  const now = Date.now();
  const companyId = company._id;
  const RouteModel = await getRouteModel(companyId);

  const byDevice = new Map();
  items.forEach((item) => {
    if (!byDevice.has(item.deviceId)) byDevice.set(item.deviceId, []);
    byDevice.get(item.deviceId).push(item);
  });

  const summary = { accepted: 0, stale: 0, rejected: 0, unknownDevices: [] };

  for (const [deviceId, deviceItems] of byDevice) {
    const vehicle = await Vehicle.findOne({ companyId, trackerId: deviceId }).select('_id').lean();
    if (!vehicle) {
      summary.unknownDevices.push(deviceId);
      continue;
    }

    const { points, rejected } = normalizePoints(deviceItems.map((i) => i.point), now);
    summary.rejected += rejected.length;
    if (!points.length) continue;

    // Pozycja pojazdu (niezależnie od trasy) — tylko jeśli nowsza od zapisanej.
    const last = points[points.length - 1];
    const lastItem = deviceItems.reduce((best, i) => (i.ignition !== null ? i : best), null);
    await Vehicle.updateOne(
      {
        _id: vehicle._id,
        $or: [{ 'lastPosition.ts': null }, { 'lastPosition.ts': { $lt: new Date(last.ts) } }],
      },
      {
        $set: {
          lastPosition: {
            lat: last.lat,
            lng: last.lng,
            speed: last.speed,
            heading: last.heading,
            ts: new Date(last.ts),
            receivedAt: new Date(now),
            ignition: lastItem ? lastItem.ignition : null,
            source: 'device',
          },
        },
      }
    );

    // Trasa w realizacji przypisana do tego pojazdu: ślad, dystans i geofence.
    const route = await RouteModel.findOne({ vehicleId: vehicle._id, status: 'w_realizacji' })
      .select('status currentLocation stops.lat stops.lng stops.completedAt stops.arrivedAt')
      .lean();
    if (route) {
      const result = planPositionUpdate({ route, points, now, source: 'device' });
      summary.stale += result.stale;
      if (result.update) {
        await RouteModel.updateOne({ _id: route._id, status: 'w_realizacji' }, result.update);
      }
      for (const arrival of result.arrivals) {
        await RouteModel.updateOne(
          { _id: route._id, [`stops.${arrival.index}.arrivedAt`]: null },
          { $set: { [`stops.${arrival.index}.arrivedAt`]: arrival.at } }
        );
      }
    }
    summary.accepted += points.length;
  }
  return summary;
}

function respond(res, parsed, summary) {
  const body = {
    ok: true,
    accepted: summary.accepted,
    rejected: summary.rejected + parsed.invalid,
    stale: summary.stale,
    unknownDevices: summary.unknownDevices,
  };
  // Nic nie przyjęto, bo wszystkie urządzenia są nieznane → 202 (nie 4xx), żeby bramka
  // (np. Traccar) nie ponawiała wysyłki w nieskończoność. Przypisz IMEI do pojazdu w panelu.
  const nothingTaken = summary.accepted === 0 && summary.unknownDevices.length > 0;
  return res.status(nothingTaken ? 202 : 200).json(body);
}

// POST /api/integration/gps — ogólny JSON: pojedyncza pozycja, tablica albo { positions: [...] }.
// Pola: deviceId (IMEI), lat, lng, speed [km/h], heading, ts (ISO / epoka), ignition.
router.post('/', async (req, res, next) => {
  try {
    const parsed = parseGenericBody(req.body);
    if (!parsed.items.length) {
      return res.status(400).json({ error: 'Brak poprawnych pozycji. Wymagane pola: deviceId, lat, lng.' });
    }
    respond(res, parsed, await applyDevicePositions(req.company, parsed.items));
  } catch (err) {
    next(err);
  }
});

// POST /api/integration/gps/traccar — wysyłka z Traccar (forward.type=json).
router.post('/traccar', async (req, res, next) => {
  try {
    const parsed = parseTraccarBody(req.body);
    // Traccar wysyła też pozycje bez fixu (valid=false) — to nie błąd, tylko brak danych.
    if (!parsed.items.length) return res.status(200).json({ ok: true, accepted: 0, rejected: parsed.invalid });
    respond(res, parsed, await applyDevicePositions(req.company, parsed.items));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
