// Wywołania API kierowcy — jedna funkcja na endpoint z README („Endpointy API kierowców”).
// Błędy są normalizowane przez apiError: Error z polami `status` (null = brak odpowiedzi) i `code` (np. PREMIUM_REQUIRED).
import { apiError, driverApi } from './client.js';
import { toWire } from '../tracking/wire.js';

async function call(fn, fallback) {
  try {
    const { data } = await fn();
    return data;
  } catch (err) {
    throw apiError(err, fallback);
  }
}

export const login = (email, password) =>
  call(() => driverApi.post('/driver-auth/login', { email: String(email).trim(), password }), 'Nie udało się zalogować');

export const fetchMe = () => call(() => driverApi.get('/driver-auth/me'), 'Nie udało się pobrać profilu');

export const ackTrackingNotice = () => call(() => driverApi.post('/driver-auth/ack-tracking-notice'), 'Nie udało się zapisać potwierdzenia');

export const fetchRoutes = () => call(() => driverApi.get('/driver/routes'), 'Nie udało się pobrać tras');

export const fetchRoute = (id) => call(() => driverApi.get(`/driver/routes/${id}`), 'Nie udało się pobrać trasy');

export const startRoute = (id) => call(() => driverApi.post(`/driver/routes/${id}/start`), 'Nie udało się rozpocząć trasy');

export const finishRoute = (id) => call(() => driverApi.post(`/driver/routes/${id}/finish`), 'Nie udało się zakończyć trasy');

/** Przełącznik odhaczenia; odpowiedź: { ok, stopIndex, completedAt, stops: [{completedAt, arrivedAt}] }. */
export const toggleStopComplete = (routeId, stopIndex) =>
  call(() => driverApi.patch(`/driver/routes/${routeId}/stop/${stopIndex}/complete`), 'Nie udało się odhaczyć przystanku');

/** Paczka pozycji (do 50). Rzuca Error ze `status`/`code` — sender decyduje: ponowić, odrzucić, zatrzymać. */
export const sendPositions = (routeId, points) =>
  call(() => driverApi.post(`/driver/routes/${routeId}/positions`, { points: points.map(toWire) }), 'Nie udało się wysłać pozycji');

/**
 * Manewry do najbliższego nieukończonego przystanku (mini-nawigacja, tylko Premium).
 * Odpowiedź: { stopIndex, distanceMeters, durationSec, coordinates:[[lng,lat]], steps:[…] }; stopIndex=null, gdy nie ma dokąd jechać.
 */
export const fetchNavigation = (routeId, lat, lng) =>
  call(() => driverApi.get(`/driver/routes/${routeId}/navigation`, { params: { lat, lng } }), 'Nie udało się wyznaczyć trasy');
