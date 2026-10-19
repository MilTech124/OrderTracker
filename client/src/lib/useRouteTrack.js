import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

/**
 * Dane śledzenia jednej trasy (GET /routes/:id/track) odświeżane co `intervalMs`.
 * Jedno źródło dla mapy i panelu informacji (wcześniej każde z nich odpytywało serwer osobno).
 * Odpytywanie wstrzymuje się, gdy karta jest ukryta. `locked` = firma nie ma planu Premium.
 */
export function useRouteTrack(routeId, { enabled = true, intervalMs = 15000 } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [locked, setLocked] = useState(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const load = useCallback(async () => {
    if (!routeId || !enabled) return;
    setLoading(true);
    try {
      const { data: d } = await api.get(`/routes/${routeId}/track`);
      if (!alive.current) return;
      setData(d);
      setError('');
      setLocked(false);
    } catch (err) {
      if (!alive.current) return;
      if (err.response?.data?.code === 'PREMIUM_REQUIRED') setLocked(true);
      else setError(err.response?.data?.error || 'Brak danych śledzenia');
    } finally {
      if (alive.current) setLoading(false);
    }
  }, [routeId, enabled]);

  useEffect(() => {
    setData(null);
    if (!enabled || !routeId) return undefined;
    load();
    if (!intervalMs) return undefined;
    const tick = () => { if (document.visibilityState === 'visible') load(); };
    const id = setInterval(tick, intervalMs);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [routeId, enabled, intervalMs, load]);

  return { data, loading, error, locked, reload: load };
}
