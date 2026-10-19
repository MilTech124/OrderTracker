import { useEffect, useState } from 'react';
import axios from 'axios';
import { api } from './api.js';

const MAX_BACKOFF_MS = 60_000;

/**
 * Pozycje pojazdów na trasach w realizacji (GET /routes/fleet) — mapa floty (Premium).
 * Odpytywanie co `intervalMs`, wstrzymane gdy karta jest ukryta (i odświeżane od razu po powrocie),
 * z wydłużaniem odstępów po błędach sieci. `locked` = firma nie ma planu Premium.
 */
export function useFleetLive({ enabled = true, intervalMs = 10_000 } = {}) {
  const [state, setState] = useState({
    entries: [], serverTime: null, loading: true, error: '', locked: false, updatedAt: null,
  });

  useEffect(() => {
    if (!enabled) return undefined;
    let stopped = false;
    let timer = null;
    let failures = 0;
    let controller = null;

    const schedule = (ms) => { timer = setTimeout(tick, ms); };

    async function tick() {
      if (stopped) return;
      if (document.visibilityState === 'hidden') {
        schedule(intervalMs);
        return;
      }
      controller = new AbortController();
      try {
        const { data } = await api.get('/routes/fleet', { signal: controller.signal });
        if (stopped) return;
        failures = 0;
        setState({
          entries: data.entries || [],
          serverTime: data.serverTime,
          loading: false,
          error: '',
          locked: false,
          updatedAt: Date.now(),
        });
      } catch (err) {
        if (axios.isCancel(err) || stopped) return;
        if (err.response?.data?.code === 'PREMIUM_REQUIRED') {
          setState((s) => ({ ...s, loading: false, locked: true }));
          return; // bez dalszego odpytywania
        }
        failures += 1;
        setState((s) => ({
          ...s,
          loading: false,
          error: err.response?.data?.error || 'Nie udało się pobrać pozycji pojazdów',
        }));
      }
      schedule(Math.min(intervalMs * 2 ** failures, MAX_BACKOFF_MS));
    }

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        clearTimeout(timer);
        tick();
      }
    };
    tick();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      if (controller) controller.abort();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled, intervalMs]);

  return state;
}

/** Zegar odświeżany co `ms` — do podpisów „sygnał 2 min temu” bez ponownego pobierania danych. */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}
