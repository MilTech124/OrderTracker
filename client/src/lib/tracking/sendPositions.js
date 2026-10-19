import { driverApi, driverApiBaseURL } from '../driverApi.js';

const toWire = (p) => ({
  lat: p.lat, lng: p.lng, accuracy: p.accuracy, speed: p.speed, heading: p.heading, ts: p.ts,
});

// Wysyła paczkę pozycji na serwer. Błędy zwracane są jako Error z polami `status` (HTTP albo null
// przy braku odpowiedzi) i `code` (kod z serwera, np. PREMIUM_REQUIRED) — kontroler śledzenia
// na tej podstawie decyduje: ponowić, odrzucić paczkę czy zatrzymać śledzenie.
//
// keepalive=true (zamknięcie karty/ukrycie strony) używa fetch z flagą keepalive, bo zwykłe
// żądanie XHR bywa przerywane przy opuszczaniu strony.
export async function sendPositions(routeId, points, { keepalive = false } = {}) {
  const path = `/driver/routes/${routeId}/positions`;
  const body = { points: points.map(toWire) };

  if (keepalive && typeof fetch === 'function') {
    let response;
    try {
      response = await fetch(`${driverApiBaseURL}${path}`, {
        method: 'POST',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('driverToken') || ''}`,
        },
        body: JSON.stringify(body),
      });
    } catch (err) {
      throw Object.assign(new Error(err.message || 'Network Error'), { status: null, code: null });
    }
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw Object.assign(new Error(data.error || `HTTP ${response.status}`), {
        status: response.status,
        code: data.code || null,
      });
    }
    return response.json().catch(() => ({}));
  }

  try {
    const { data } = await driverApi.post(path, body);
    return data;
  } catch (err) {
    throw Object.assign(new Error(err.message || 'Network Error'), {
      status: err.response?.status ?? null,
      code: err.response?.data?.code ?? null,
    });
  }
}
