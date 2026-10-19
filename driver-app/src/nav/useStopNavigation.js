// Mini-nawigacja do następnego przystanku: pozycja z GPS na pierwszym planie (ekran trasy jest otwarty), trasa i manewry
// z serwera (GET …/navigation), bieżący manewr liczony lokalnie. Zapytanie do serwera tylko przy: starcie, zmianie celu
// i zjeździe z trasy (najwyżej co MIN_REFETCH_MS) — bez zapytań co sekundę. Śledzenie w tle (tracking/) jest osobne.
import { useEffect, useRef, useState } from 'react';
import * as Location from 'expo-location';
import { fetchNavigation } from '../api/driver.js';
import { advanceStep, distanceToUpcoming, hasArrived, isOffRoute, upcomingStep } from '../lib/navSteps.js';

const MIN_REFETCH_MS = 15_000;
const WATCH = { accuracy: Location.Accuracy.High, timeInterval: 3000, distanceInterval: 10 };

export function useStopNavigation({ routeId, stopIndex, stop, enabled }) {
  const [pos, setPos] = useState(null);
  const [nav, setNav] = useState(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [error, setError] = useState('');
  const fetching = useRef(false);
  const lastFetch = useRef(0);

  // GPS na pierwszym planie (uprawnienie dostaje się przy starcie trasy; bez niego po prostu brak pozycji).
  useEffect(() => {
    if (!enabled) return undefined;
    let sub = null;
    let cancelled = false;
    (async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (!perm.granted) return;
        const s = await Location.watchPositionAsync(WATCH, (l) => {
          setPos({ lat: l.coords.latitude, lng: l.coords.longitude });
        });
        if (cancelled) s.remove();
        else sub = s;
      } catch {
        // brak GPS — pasek pokaże „czekam na sygnał”
      }
    })();
    return () => {
      cancelled = true;
      sub?.remove?.();
    };
  }, [enabled]);

  // Zmiana celu (odhaczenie przystanku) → stara trasa jest nieaktualna.
  useEffect(() => {
    setNav(null);
    setStepIdx(0);
    setError('');
    lastFetch.current = 0;
  }, [stopIndex, routeId]);

  const lat = pos?.lat;
  const lng = pos?.lng;

  useEffect(() => {
    if (!enabled || !routeId || lat == null || stopIndex == null || fetching.current) return;
    const off = nav ? isOffRoute(nav.coordinates, { lat, lng }) : false;
    if (nav && !off) return;
    if (Date.now() - lastFetch.current < MIN_REFETCH_MS) return;

    fetching.current = true;
    lastFetch.current = Date.now();
    fetchNavigation(routeId, lat, lng)
      .then((data) => {
        if (data.stopIndex == null || data.stopIndex !== stopIndex) return;
        setNav(data);
        setStepIdx(0);
        setError('');
      })
      .catch((err) => setError(err?.message || 'Nie udało się wyznaczyć trasy'))
      .finally(() => { fetching.current = false; });
  }, [enabled, routeId, stopIndex, lat, lng, nav]);

  // Przesuwanie bieżącego kroku po minięciu manewru.
  useEffect(() => {
    if (!nav || !pos) return;
    const next = advanceStep(nav, stepIdx, pos);
    if (next !== stepIdx) setStepIdx(next);
  }, [nav, pos, stepIdx]);

  return {
    pos,
    nav,
    error,
    upcoming: upcomingStep(nav, stepIdx),
    distanceToManeuver: distanceToUpcoming(nav, stepIdx, pos),
    arrived: hasArrived(pos, stop),
  };
}
