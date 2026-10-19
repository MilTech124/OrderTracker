// Adaptery danych z lokalizatorów GPS w pojazdach do wspólnego formatu pozycji.
// Czyste funkcje (bez bazy) — łatwo je testować na przykładowych ładunkach.
//
// Obsługiwane formaty:
//  - generic: { deviceId|imei, lat, lng, speed [km/h], heading, ts, ignition } lub tablica / { positions: [...] },
//  - Traccar (forward.type=json): { position: { latitude, longitude, speed [węzły], course, fixTime, valid,
//    attributes:{ignition,...} }, device: { uniqueId } } lub tablica takich obiektów.

const KNOT_TO_MS = 0.514444;
const KMH_TO_MS = 1 / 3.6;
const MAX_ITEMS = 200;

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const toNumber = (v) => (typeof v === 'string' && v.trim() !== '' ? Number(v) : v);

// ISO, milisekundy albo sekundy epoki → milisekundy (albo undefined, gdy brak/nieprawidłowe).
function parseTimestamp(value) {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'number' || (typeof value === 'string' && /^\d+(\.\d+)?$/.test(value.trim()))) {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) return undefined;
    return n < 1e11 ? Math.round(n * 1000) : Math.round(n); // sekundy vs milisekundy
  }
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : undefined;
}

const cleanId = (value) => {
  if (value === undefined || value === null) return null;
  const id = String(value).trim();
  return id ? id : null;
};

// Ogólny format JSON: prędkość w km/h.
function fromGeneric(item) {
  if (!item || typeof item !== 'object') return null;
  const deviceId = cleanId(item.deviceId ?? item.imei ?? item.id);
  const lat = toNumber(item.lat ?? item.latitude);
  const lng = toNumber(item.lng ?? item.lon ?? item.longitude);
  if (!deviceId || !isNum(lat) || !isNum(lng)) return null;
  const speedKmh = toNumber(item.speed);
  const heading = toNumber(item.heading ?? item.course ?? item.bearing);
  return {
    deviceId,
    point: {
      lat,
      lng,
      speed: isNum(speedKmh) ? speedKmh * KMH_TO_MS : null,
      heading: isNum(heading) ? ((heading % 360) + 360) % 360 : null,
      accuracy: null,
      ts: parseTimestamp(item.ts ?? item.timestamp ?? item.time),
    },
    ignition: typeof item.ignition === 'boolean' ? item.ignition : null,
  };
}

// Traccar: speed w węzłach, course w stopniach, fixTime ISO; valid=false = brak fixu GPS.
function fromTraccar(payload) {
  const position = payload?.position;
  const device = payload?.device;
  if (!position || typeof position !== 'object') return null;
  if (position.valid === false) return null;
  const deviceId = cleanId(device?.uniqueId);
  const lat = position.latitude;
  const lng = position.longitude;
  if (!deviceId || !isNum(lat) || !isNum(lng)) return null;
  const accuracy = isNum(position.accuracy) && position.accuracy > 0 ? position.accuracy : null;
  const ignition = position.attributes?.ignition;
  return {
    deviceId,
    point: {
      lat,
      lng,
      speed: isNum(position.speed) ? position.speed * KNOT_TO_MS : null,
      heading: isNum(position.course) ? ((position.course % 360) + 360) % 360 : null,
      accuracy,
      ts: parseTimestamp(position.fixTime ?? position.deviceTime ?? position.serverTime),
    },
    ignition: typeof ignition === 'boolean' ? ignition : null,
  };
}

function asList(body) {
  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.positions)) return body.positions;
  return body && typeof body === 'object' ? [body] : [];
}

// Zwraca { items:[{deviceId, point, ignition}], invalid: liczba odrzuconych wpisów }.
function parseBody(body, adapter) {
  const list = asList(body).slice(0, MAX_ITEMS);
  const items = [];
  let invalid = 0;
  list.forEach((entry) => {
    const item = adapter(entry);
    if (item) items.push(item);
    else invalid += 1;
  });
  return { items, invalid };
}

const parseGenericBody = (body) => parseBody(body, fromGeneric);
const parseTraccarBody = (body) => parseBody(body, fromTraccar);

module.exports = {
  KNOT_TO_MS, KMH_TO_MS, MAX_ITEMS, parseTimestamp, fromGeneric, fromTraccar, parseGenericBody, parseTraccarBody,
};
