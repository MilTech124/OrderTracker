import { useEffect, useRef, useState } from 'react';
import { driverApi } from './driverApi.js';

// Hook śledzi pozycję GPS kierowcy i wysyła ją na serwer dla danej trasy.
//
// Strategia wysyłki: nie częściej niż co MIN_INTERVAL_MS, ALE też gdy kierowca
// przesunął się o > MIN_DISPLACEMENT_M względem ostatniego wysłanego punktu.
// Oraz zawszeNatychmiast przy wywołaniu sendNow() (np. ręczne „wyślij teraz").
//
// Zwraca:
//  - currentPos: { lat, lng, accuracy, heading, speed, ts } | null
//  - permission: 'granted' | 'denied' | 'prompt' | 'unsupported'
//  - watching: bool (czy watchPosition aktywne)
//  - lastSentAt: Date | null
//  - error: string | ''
//  - sendNow(): natychmiastowy raport bieżącej pozycji
//  - trackLength: liczba punkttracków zapisanych po stronie serwera (po ostatnim POST)

const MIN_INTERVAL_MS = 20_000;
const MIN_DISPLACEMENT_M = 20;
const WATCH_OPTIONS = { enableHighAccuracy: true, maximumAge: 5_000, timeout: 30_000 };

function haversineMeters(a, b) {
  if (!a || !b) return Infinity;
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function useDriverTracking(routeId, { enabled = true } = {}) {
  const [currentPos, setCurrentPos] = useState(null);
  const [permission, setPermission] = useState('prompt');
  const [watching, setWatching] = useState(false);
  const [lastSentAt, setLastSentAt] = useState(null);
  const [error, setError] = useState('');
  const [trackLength, setTrackLength] = useState(0);
  const [serverData, setServerData] = useState(null);

  const watchIdRef = useRef(null);
  const lastSentRef = useRef(null); // { lat, lng, ts }
  const posRef = useRef(null); // ostatnia znana pozycja (do sendNow)
  const sendingRef = useRef(false);

  // Czy geolocation jest dostępna
  useEffect(() => {
    if (!('geolocation' in navigator)) {
      setPermission('unsupported');
      return;
    }
    // Status uprawnień (jeśli Permissions API istnieje)
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((p) => {
          setPermission(p.state);
          p.onchange = () => setPermission(p.state);
        })
        .catch(() => {});
    }
  }, []);

  // Wysyłka jednej pozycji na serwer (z kontrolą interwału/przesunięcia).
  async function sendPosition(pos, { force = false } = {}) {
    if (!routeId || !pos) return;
    const now = Date.now();
    const last = lastSentRef.current;
    const displacement = last ? haversineMeters(last, pos) : Infinity;
    const timeOk = !last || now - last.ts >= MIN_INTERVAL_MS;
    const moveOk = displacement >= MIN_DISPLACEMENT_M;

    if (!force && !timeOk && !moveOk) return; // jeszcze za wcześnie / za blisko

    if (sendingRef.current) return;
    sendingRef.current = true;
    try {
      const { data } = await driverApi.post(`/driver/routes/${routeId}/position`, {
        lat: pos.lat,
        lng: pos.lng,
        heading: pos.heading ?? null,
        speed: pos.speed ?? null,
        accuracy: pos.accuracy ?? null,
        recordedAt: pos.ts ? new Date(pos.ts).toISOString() : null,
      });
      lastSentRef.current = { lat: pos.lat, lng: pos.lng, ts: now };
      setLastSentAt(new Date(now));
      setTrackLength(data.trackLength ?? 0);
      setServerData(data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się wysłać pozycji');
    } finally {
      sendingRef.current = false;
    }
  }

  // Uruchom watchPosition, gdy hook włączony i mamy routeId
  useEffect(() => {
    if (!enabled || !routeId || permission === 'unsupported' || permission === 'denied') {
      return;
    }
    if (!('geolocation' in navigator)) return;

    setWatching(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const next = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          heading: pos.coords.heading,
          speed: pos.coords.speed,
          ts: pos.timestamp,
        };
        posRef.current = next;
        setCurrentPos(next);
        sendPosition(next);
      },
      (err) => {
        // err.code: 1 PERMISSION_DENIED, 2 POSITION_UNAVAILABLE, 3 TIMEOUT
        if (err.code === 1) setPermission('denied');
        setError(err.message || 'Błąd geolokalizacji');
      },
      WATCH_OPTIONS
    );

    return () => {
      if (watchIdRef.current != null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setWatching(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, routeId, permission]);

  function sendNow() {
    if (posRef.current) {
      sendPosition(posRef.current, { force: true });
      return;
    }
    if (!('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          heading: pos.coords.heading,
          speed: pos.coords.speed,
          ts: pos.timestamp,
        };
        posRef.current = next;
        setCurrentPos(next);
        sendPosition(next, { force: true });
      },
      (err) => setError(err.message || 'Błąd geolokalizacji'),
      WATCH_OPTIONS,
    );
  }

  return { currentPos, permission, watching, lastSentAt, error, trackLength, serverData, sendNow };
}
