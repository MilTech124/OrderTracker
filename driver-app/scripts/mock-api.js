// Mock API kierowcy do testów aplikacji BEZ bazy produkcyjnej (server/.env wskazuje na Atlas — nie logujemy się tam).
// Odtwarza endpointy z server/routes/driverAuth.routes.js i driverTracking.routes.js: te same ścieżki, statusy i kody błędów.
// Walidację pozycji i geofence robi PRAWDZIWY kod serwera (server/lib/positionUpdate.js).
//
//   node scripts/mock-api.js            # :4400, plan Premium
//   MOCK_PLAN=basic node scripts/mock-api.js
//   PORT=4100 node scripts/mock-api.js
//
// Logowanie: kierowca@test.pl / test1234. Sterowanie scenariuszami w locie (curl):
//   POST /__mock/fail   {"positions":403|409|401|500|null, "toggle":409|null, "photos":413|500|null, "all":"offline"|null}
//   POST /__mock/reset
//   GET  /__mock/state
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const { normalizePoints, planPositionUpdate } = require(path.join(here, '../../server/lib/positionUpdate.js'));
const proofLib = require(path.join(here, '../../server/lib/proof.js'));

const PORT = Number(process.env.PORT) || 4400; // nie 4000: tam działa prawdziwy serwer (baza produkcyjna)
const PLAN = process.env.MOCK_PLAN === 'basic' ? 'basic' : 'premium';
const EMAIL = 'kierowca@test.pl';
const PASSWORD = 'test1234';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const makeToken = (driver) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({
  id: driver.id, role: 'driver', email: driver.email, companyId: driver.companyId, companyPlan: PLAN,
  iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 7 * 86400,
})}.mock-signature`;

const iso = (offsetMin) => new Date(Date.now() + offsetMin * 60_000).toISOString();

const stop = (n, title, lat, lng, extra = {}) => ({
  orderId: `order-${n}`, title, firstName: 'Jan', lastName: `Kowalski${n}`, phone: n % 2 ? '+48 600 100 20' + n : '',
  address: `Marszałkowska ${n}`, postalCode: '00-0' + n + '0', city: 'Warszawa', country: 'pl', lat, lng,
  amount: n === 2 ? 129 : null, deliveryDate: iso(0), serviceMinutes: 10 + n, legDistanceMeters: 3200 * n,
  legDurationSec: 540 * n, plannedArrivalAt: iso(20 * n), arrivedAt: null, completedAt: null, ...extra,
});

const HQ = { name: 'Siedziba firmy', address: 'Prosta 1', postalCode: '00-838', city: 'Warszawa', country: 'pl', lat: 52.2297, lng: 21.0122 };

function seed() {
  return {
    driver: { id: 'driver-1', companyId: 'company-1', email: EMAIL, fullName: 'Jan Testowy', phone: '', licenseNumber: '', defaultVehicleId: null, active: true, companyPlan: PLAN, trackingNoticeAckAt: null, createdAt: iso(-1000) },
    routes: [
      {
        id: 'route-planned', title: 'Trasa poranna — Śródmieście', status: 'zaplanowana', plannedDate: iso(0), startPoint: HQ, vehicleId: null,
        stops: [stop(1, 'Montaż okien — Nowak', 52.2319, 21.0067), stop(2, 'Dostawa mebli — Wiśniewska', 52.2402, 21.0191), stop(3, 'Serwis klimatyzacji', 52.2497, 21.0125), stop(4, 'Dostawa AGD — Lewandowski', 52.2605, 20.9921)],
        plannedStartAt: iso(10), plannedEndAt: iso(130), returnToBase: true, routeDistanceMeters: 21800, routeDurationSec: 3300, routeServiceSec: 2640,
        returnLegDistanceMeters: 5200, returnLegDurationSec: 780, startedAt: null, finishedAt: null,
        currentLocation: null, track: [], distanceTraveledMeters: 0, lastPositionAt: null,
      },
      {
        id: 'route-two', title: 'Trasa popołudniowa — Praga', status: 'zaplanowana', plannedDate: iso(1440), startPoint: HQ, vehicleId: null,
        stops: [stop(1, 'Dostawa — Zieliński', 52.2486, 21.0446), stop(2, 'Montaż — Kamińska', 52.2561, 21.0537)],
        plannedStartAt: iso(1450), plannedEndAt: iso(1520), returnToBase: false, routeDistanceMeters: 9400, routeDurationSec: 1500, routeServiceSec: 1320,
        returnLegDistanceMeters: null, returnLegDurationSec: null, startedAt: null, finishedAt: null,
        currentLocation: null, track: [], distanceTraveledMeters: 0, lastPositionAt: null,
      },
    ],
    received: [], // pozycje przyjęte (do podglądu)
    fail: { positions: null, toggle: null, all: null },
    log: [],
  };
}

let db = seed();

// Przystanek dla kierowcy: dowód jako { photos: [{id, takenAt}], signed } (jak serializeStop serwera).
const withProof = (stop) => ({
  ...stop,
  proof: {
    photos: (stop.proof?.photos || []).map((p) => ({ id: p.id, takenAt: p.takenAt })),
    signed: proofLib.proofSummary(stop.proof).signed,
  },
});

const publicRoute = (r, { detail = false } = {}) => {
  const out = { ...r, stops: r.stops.map(withProof), createdAt: iso(-2000), updatedAt: iso(-5) };
  if (!detail) { delete out.currentLocation; delete out.track; delete out.distanceTraveledMeters; delete out.lastPositionAt; return out; }
  return { ...out, plannedRouteCoordinates: [], remainingDistanceMeters: null, remainingDurationSec: null, remainingRouteCoordinates: [] };
};

function send(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, X-Client',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
  });
  res.end(JSON.stringify(body));
}
const fail = (res, status, error, code) => send(res, status, { error, ...(code ? { code } : {}) });

async function readRaw(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const text = Buffer.concat(chunks).toString('utf8');
  try { return text ? JSON.parse(text) : {}; } catch { return {}; }
}

function authed(req) {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') && h.length > 20;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = url.pathname;
  const note = (msg) => { db.log.push(`${new Date().toISOString()} ${msg}`); console.log(`[mock] ${req.method} ${p} ${msg || ''}`); };

  if (req.method === 'OPTIONS') return send(res, 204, {});

  // ── sterowanie mockiem ────────────────────────────────────────────────────
  if (p === '/__mock/reset') { db = seed(); return send(res, 200, { ok: true }); }
  if (p === '/__mock/state') return send(res, 200, { ...db, received: db.received.length, lastReceived: db.received.slice(-5) });
  if (p === '/__mock/fail') { db.fail = { ...db.fail, ...(await readBody(req)) }; return send(res, 200, db.fail); }
  if (p === '/api/health') return send(res, 200, { ok: true });

  if (db.fail.all === 'offline') { req.socket.destroy(); return undefined; }

  // ── logowanie ─────────────────────────────────────────────────────────────
  if (p === '/api/driver-auth/login' && req.method === 'POST') {
    const { email, password } = await readBody(req);
    if (!email || !password) return fail(res, 400, 'Email i hasło są wymagane');
    if (String(email).toLowerCase() !== EMAIL || password !== PASSWORD) return fail(res, 401, 'Nieprawidłowe dane logowania');
    note('login ok');
    return send(res, 200, { token: makeToken(db.driver), driver: { ...db.driver, companyPlan: PLAN } });
  }

  if (!p.startsWith('/api/driver')) return fail(res, 404, 'Nie znaleziono');
  if (!authed(req)) return fail(res, 401, 'Brak tokenu kierowcy');
  if (db.fail.positions === 401 || db.fail.all === 401) return fail(res, 401, 'Nieprawidłowy token kierowcy');

  if (p === '/api/driver-auth/me' && req.method === 'GET') return send(res, 200, { driver: { ...db.driver, companyPlan: PLAN } });
  if (p === '/api/driver-auth/ack-tracking-notice' && req.method === 'POST') {
    db.driver.trackingNoticeAckAt = new Date().toISOString();
    note('ack tracking notice');
    return send(res, 200, { driver: { ...db.driver, companyPlan: PLAN } });
  }

  if (p === '/api/driver/routes' && req.method === 'GET') {
    return send(res, 200, db.routes.filter((r) => ['zaplanowana', 'w_realizacji'].includes(r.status)).map((r) => publicRoute(r)));
  }

  // ── dowód dostawy: zdjęcia i podpis (te same kody co server/routes/driverTracking.routes.js) ─────────
  const pm = p.match(/^\/api\/driver\/routes\/([^/]+)\/stop\/(\d+)\/(photos|signature)(?:\/([^/]+))?$/);
  if (pm) {
    const proofRoute = db.routes.find((r) => r.id === pm[1]);
    if (!proofRoute) return fail(res, 404, 'Trasa nie znaleziona lub nie należy do Ciebie');
    const idx = Number(pm[2]);
    const kind = pm[3];
    const photoId = pm[4];
    const raw = req.method === 'POST' || req.method === 'PUT' ? await readRaw(req) : null;
    if (proofRoute.status !== 'w_realizacji') return fail(res, 409, 'Trasa nie jest w realizacji', 'ROUTE_NOT_ACTIVE');
    if (!Number.isInteger(idx) || idx >= proofRoute.stops.length) return fail(res, 400, 'Nieprawidłowy indeks przystanku');
    const stop = proofRoute.stops[idx];
    stop.proof = stop.proof || { photos: [], signature: null };

    if (kind === 'photos' && req.method === 'POST') {
      if (db.fail.photos) return fail(res, db.fail.photos, 'Wymuszony błąd mocka');
      const uploadId = req.headers['x-upload-id'];
      if (!proofLib.isValidUploadId(uploadId)) return fail(res, 400, 'Brak lub nieprawidłowy identyfikator wysyłki', 'INVALID_UPLOAD_ID');
      if (!proofLib.isJpeg(raw)) return fail(res, 400, 'Plik nie jest zdjęciem JPEG', 'INVALID_IMAGE');
      if (raw.length > proofLib.MAX_PHOTO_BYTES) return fail(res, 413, 'Zbyt duże żądanie');
      const existing = stop.proof.photos.find((x) => x.id === uploadId);
      if (existing) return send(res, 200, { ok: true, duplicate: true, photo: { id: existing.id, takenAt: existing.takenAt } });
      if (stop.proof.photos.length >= proofLib.MAX_PHOTOS) return fail(res, 409, 'Do przystanku można dodać najwyżej 3 zdjęcia', 'PHOTO_LIMIT');
      const photo = { id: uploadId, size: raw.length, takenAt: proofLib.parseTakenAt(req.headers['x-taken-at']).toISOString() };
      stop.proof.photos.push(photo);
      note(`photo stop=${idx} ${raw.length} B`);
      return send(res, 201, { ok: true, photo: { id: photo.id, takenAt: photo.takenAt } });
    }
    if (kind === 'photos' && req.method === 'DELETE') {
      const before = stop.proof.photos.length;
      stop.proof.photos = stop.proof.photos.filter((x) => x.id !== photoId);
      return send(res, 200, { ok: true, removed: stop.proof.photos.length < before });
    }
    if (kind === 'signature' && req.method === 'PUT') {
      let body = {};
      try { body = JSON.parse(raw.toString('utf8') || '{}'); } catch { /* pusty */ }
      const checked = proofLib.sanitizeSignature(body);
      if (!checked.ok) return fail(res, 400, checked.error, 'INVALID_SIGNATURE');
      stop.proof.signature = checked.value;
      note(`signature stop=${idx} strokes=${checked.value.strokes.length}`);
      return send(res, 200, { ok: true, signedAt: checked.value.signedAt });
    }
    return fail(res, 404, 'Nie znaleziono');
  }

  const m = p.match(/^\/api\/driver\/routes\/([^/]+)(?:\/(start|finish|positions|position|live|navigation)|\/stop\/(\d+)\/complete)?$/);
  if (!m) return fail(res, 404, 'Nie znaleziono');
  const route = db.routes.find((r) => r.id === m[1]);
  if (!route) return fail(res, 404, 'Trasa nie znaleziona lub nie należy do Ciebie');
  const action = m[2];
  const stopIndex = m[3];

  if (!action && stopIndex === undefined && req.method === 'GET') return send(res, 200, publicRoute(route, { detail: true }));

  if (action === 'start' && req.method === 'POST') {
    if (route.status === 'w_realizacji') return send(res, 200, publicRoute(route, { detail: true }));
    if (route.status !== 'zaplanowana') return fail(res, 409, 'Tej trasy nie można już rozpocząć', 'ROUTE_NOT_PLANNED');
    if (db.routes.some((r) => r.status === 'w_realizacji')) return fail(res, 409, 'Masz już rozpoczętą inną trasę — zakończ ją przed startem kolejnej', 'ANOTHER_ROUTE_ACTIVE');
    route.status = 'w_realizacji';
    route.startedAt = new Date().toISOString();
    note('start');
    return send(res, 200, publicRoute(route, { detail: true }));
  }

  if (action === 'finish' && req.method === 'POST') {
    if (route.status === 'zakonczona') return send(res, 200, publicRoute(route, { detail: true }));
    if (route.status !== 'w_realizacji') return fail(res, 409, 'Trasa nie jest w realizacji', 'ROUTE_NOT_ACTIVE');
    if (route.stops.some((s) => !s.completedAt)) return fail(res, 409, 'Odhacz wszystkie przystanki, aby zakończyć trasę', 'STOPS_PENDING');
    route.status = 'zakonczona';
    route.finishedAt = new Date().toISOString();
    note('finish');
    return send(res, 200, publicRoute(route, { detail: true }));
  }

  if (stopIndex !== undefined && req.method === 'PATCH') {
    if (db.fail.toggle) return fail(res, db.fail.toggle, 'Najpierw rozpocznij trasę, aby odhaczać przystanki', 'ROUTE_NOT_ACTIVE');
    if (route.status !== 'w_realizacji') return fail(res, 409, 'Najpierw rozpocznij trasę, aby odhaczać przystanki', 'ROUTE_NOT_ACTIVE');
    const idx = Number(stopIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= route.stops.length) return fail(res, 400, 'Nieprawidłowy indeks przystanku');
    route.stops[idx].completedAt = route.stops[idx].completedAt ? null : new Date().toISOString();
    note(`stop ${idx} → ${route.stops[idx].completedAt ? 'odhaczony' : 'cofnięty'}`);
    return send(res, 200, {
      ok: true, stopIndex: idx, completedAt: route.stops[idx].completedAt,
      stops: route.stops.map((s) => ({ completedAt: s.completedAt, arrivedAt: s.arrivedAt })),
    });
  }

  // Uproszczona mini-nawigacja: prosta linia do następnego przystanku z jednym skrętem po drodze (kontrakt jak w serwerze).
  if (action === 'navigation' && req.method === 'GET') {
    if (PLAN !== 'premium') return fail(res, 403, 'Ta funkcja jest dostępna w planie Premium', 'PREMIUM_REQUIRED');
    const lat = Number(url.searchParams.get('lat'));
    const lng = Number(url.searchParams.get('lng'));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return fail(res, 400, 'Nieprawidłowe współrzędne GPS');
    if (route.status !== 'w_realizacji') return fail(res, 409, 'Trasa nie jest w realizacji');
    const stopIndex = route.stops.findIndex((x) => !x.completedAt && x.lat != null && x.lng != null);
    if (stopIndex === -1) return send(res, 200, { stopIndex: null });
    const t = route.stops[stopIndex];
    // Prawdziwa trasa po drogach z publicznego OSRM (tylko odczyt, jak na serwerze); bez internetu — prosta linia z jednym skrętem.
    try {
      const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${lng},${lat};${t.lng},${t.lat}?overview=full&geometries=geojson&steps=true`, { signal: AbortSignal.timeout(8000) });
      const route0 = (await r.json()).routes?.[0];
      if (!route0) throw new Error('brak trasy');
      note(`navigation stop=${stopIndex} OSRM ${Math.round(route0.distance)} m`);
      return send(res, 200, {
        stopIndex,
        distanceMeters: Math.round(route0.distance),
        durationSec: Math.round(route0.duration),
        coordinates: route0.geometry.coordinates,
        steps: route0.legs.flatMap((l) => l.steps).map((st) => ({
          type: st.maneuver.type, modifier: st.maneuver.modifier || null, exit: st.maneuver.exit ?? null,
          name: st.name || '', distance: Math.round(st.distance), location: st.maneuver.location,
        })),
      });
    } catch {
      /* offline → uproszczona trasa poniżej */
    }
    const mid = [lng + (t.lng - lng) / 3, lat + (t.lat - lat) / 3];
    const meters = (a, b) => Math.round(Math.hypot((b[0] - a[0]) * 69000, (b[1] - a[1]) * 111000));
    const total = meters([lng, lat], [t.lng, t.lat]);
    note(`navigation stop=${stopIndex} ${total} m (prosta)`);
    return send(res, 200, {
      stopIndex,
      distanceMeters: total,
      durationSec: Math.round(total / 11),
      coordinates: [[lng, lat], mid, [t.lng, t.lat]],
      steps: [
        { type: 'depart', modifier: null, exit: null, name: 'Mockowa', distance: meters([lng, lat], mid), location: [lng, lat] },
        { type: 'turn', modifier: 'right', exit: null, name: 'Testowa', distance: total - meters([lng, lat], mid), location: mid },
        { type: 'arrive', modifier: 'right', exit: null, name: '', distance: 0, location: [t.lng, t.lat] },
      ],
    });
  }

  if ((action === 'positions' || action === 'position') && req.method === 'POST') {
    if (PLAN !== 'premium') return fail(res, 403, 'Ta funkcja jest dostępna w planie Premium', 'PREMIUM_REQUIRED');
    if (db.fail.positions && db.fail.positions !== 401) {
      const code = db.fail.positions === 403 ? 'PREMIUM_REQUIRED' : undefined;
      return fail(res, db.fail.positions, 'Wymuszony błąd mocka', code);
    }
    const body = await readBody(req);
    const raw = action === 'position' ? [body] : Array.isArray(body.points) ? body.points : null;
    if (!raw || raw.length === 0) return fail(res, 400, 'Brak punktów pozycji GPS');
    const now = Date.now();
    const { points, rejected } = normalizePoints(raw, now);
    if (!points.length) return fail(res, 400, 'Żadna pozycja nie została przyjęta (nieprawidłowe współrzędne lub zbyt niska dokładność)', 'NO_VALID_POINTS');
    if (route.status !== 'w_realizacji') return fail(res, 409, 'Trasa nie jest w realizacji — rozpocznij trasę, aby wysyłać pozycję', 'ROUTE_NOT_ACTIVE');
    const result = planPositionUpdate({ route, points, now, source: 'phone' });
    if (result.update) {
      route.currentLocation = result.current;
      route.lastPositionAt = new Date(now);
      db.received.push(...points);
    }
    for (const a of result.arrivals) if (!route.stops[a.index].arrivedAt) route.stops[a.index].arrivedAt = new Date(a.at).toISOString();
    note(`positions accepted=${result.accepted} rejected=${rejected.length} stale=${result.stale} arrivals=${result.arrivals.length}`);
    return send(res, 200, {
      ok: true, accepted: result.accepted, rejected: rejected.length, stale: result.stale,
      lastPositionAt: new Date(now), serverTime: new Date(now).toISOString(),
      arrivals: result.arrivals.map((a) => ({ index: a.index, at: a.at })),
    });
  }

  return fail(res, 404, 'Nie znaleziono');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[mock] API kierowcy na :${PORT} (plan ${PLAN}); logowanie ${EMAIL} / ${PASSWORD}`);
  console.log('[mock] Telefon: ustaw EXPO_PUBLIC_API_URL=http://<IP-komputera>:' + PORT + '/api');
});
