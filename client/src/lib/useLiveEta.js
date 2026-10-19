import { useCallback, useEffect, useRef, useState } from 'react';
import { driverApi } from './driverApi.js';

/**
 * Pozostała droga i szacowane przyjazdy na przystanki (GET /driver/routes/:id/live, Premium).
 * Serwer odświeża trasę przez OSRM najwyżej raz na minutę, więc odpytujemy co `intervalMs` (domyślnie
 * 60 s) tylko wtedy, gdy karta jest widoczna; `refresh()` wymusza odczyt (np. po odhaczeniu przystanku).
 * `onStatus(status)` informuje, gdy dyspozytor zmienił status trasy w międzyczasie.
 */
export function useLiveEta(routeId, { enabled = true, intervalMs = 60_000, onStatus } = {}) {
  const [data, setData] = useState(null);
  const alive = useRef(true);
  const statusRef = useRef(onStatus);
  statusRef.current = onStatus;

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const refresh = useCallback(async () => {
    if (!routeId || !enabled) return;
    try {
      const { data: d } = await driverApi.get(`/driver/routes/${routeId}/live`);
      if (!alive.current) return;
      setData(d);
      statusRef.current?.(d.status);
    } catch {
      // brak sieci lub brak Premium — zostają ostatnie znane dane
    }
  }, [routeId, enabled]);

  useEffect(() => {
    if (!enabled || !routeId) return undefined;
    refresh();
    const tick = () => { if (document.visibilityState === 'visible') refresh(); };
    const id = setInterval(tick, intervalMs);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [routeId, enabled, intervalMs, refresh]);

  return { data, refresh };
}
