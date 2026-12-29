// Dane i akcje ekranu trasy: szczegóły (GET), start, odhaczanie przez outbox (działa bez zasięgu), zakończenie.
// Stan przystanków widziany przez kierowcę = stan serwera + niewysłane decyzje (optymistycznie).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { fetchRoute, finishRoute, startRoute } from '../api/driver.js';
import { stopTracking, markAllDone } from '../tracking/trackingService.js';
import { effectiveDone } from './outbox.js';
import { outbox, proofQueue, routeCache } from './runtime.js';
import { useRoutes } from './RoutesContext.jsx';

const REFRESH_MS = 120_000; // dyspozytor mógł zmienić trasę lub jej status — odświeżamy po cichu co 2 minuty

export function useRouteDetail(id) {
  const { reload: reloadList } = useRoutes();
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [staleAt, setStaleAt] = useState(null);
  const [pending, setPending] = useState([]);
  const [busy, setBusy] = useState(null); // 'start' | 'finish' | null
  const [proofPending, setProofPending] = useState(0); // zdjęcia i podpisy czekające na wysyłkę
  const routeRef = useRef(null);
  routeRef.current = route;

  const refreshPending = useCallback(async () => {
    const entries = await outbox.pending(id);
    setPending(entries);
    return entries;
  }, [id]);

  // Nakłada wyniki z serwera (completedAt/arrivedAt) na bieżącą trasę.
  const mergeStops = useCallback((stops) => {
    if (!stops) return;
    setRoute((prev) => (prev ? {
      ...prev,
      stops: prev.stops.map((s, i) => ({
        ...s,
        completedAt: stops[i] ? stops[i].completedAt ?? null : s.completedAt,
        arrivedAt: stops[i] ? stops[i].arrivedAt ?? s.arrivedAt ?? null : s.arrivedAt,
      })),
    } : prev));
  }, []);

  const handleFlushResult = useCallback(async (result) => {
    if (result.stops) mergeStops(result.stops);
    if (result.closed) {
      setActionError('Dyspozytor zamknął tę trasę — niewysłane odhaczenia zostały odrzucone.');
      reloadList({ silent: true });
    }
    await refreshPending();
    return result;
  }, [mergeStops, refreshPending, reloadList]);

  // Odhaczenie z innego ekranu (dowód dostawy) albo wysyłka w tle — bez czekania na odświeżenie z serwera.
  useEffect(() => outbox.subscribe((routeId, result) => {
    if (routeId !== id) return;
    if (result) handleFlushResult(result).catch(() => {});
    else refreshPending().catch(() => {});
  }), [id, handleFlushResult, refreshPending]);

  // Dowody dostawy: wysyłka kolejki zdjęć i podpisów; odrzucone wpisy dostają czytelny komunikat.
  const flushProofs = useCallback(async () => {
    const result = await proofQueue.flush(id);
    setProofPending(await proofQueue.count(id));
    if (result.closed) setActionError('Dyspozytor zamknął tę trasę — niewysłane zdjęcia i podpisy zostały odrzucone.');
    else if (result.dropped?.some((d) => d.reason === 'limit')) setActionError('Do przystanku można dodać najwyżej 3 zdjęcia — nadmiarowe odrzucono.');
    else if (result.dropped?.length) setActionError('Serwer odrzucił część zdjęć lub podpisów (niepoprawny plik). Zrób je ponownie.');
    return result;
  }, [id]);

  // Stan po wysyłce przychodzi przez subskrypcję powyżej.
  const flushOutbox = useCallback(() => outbox.flush(id), [id]);

  const load = useCallback(async ({ silent = false } = {}) => {
    try {
      const data = await fetchRoute(id);
      // Zaległe decyzje kierowcy mają pierwszeństwo — outbox wyśle je i uzgodni z serwerem.
      outbox.observeServer(id, data.stops);
      setRoute(data);
      setStaleAt(null);
      setError('');
      await routeCache.saveRoute(data);
    } catch (err) {
      const cached = await routeCache.loadRoute(id).catch(() => null);
      if (cached?.route) {
        setRoute((prev) => prev || cached.route);
        setStaleAt(cached.at);
        if (err.status !== null) setError(err.message);
      } else if (!silent) {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
    const entries = await refreshPending();
    if (entries.length) await flushOutbox();
    if ((await proofQueue.count(id)) > 0) await flushProofs();
    else setProofPending(0);
  }, [id, refreshPending, flushOutbox, flushProofs]);

  useEffect(() => {
    setLoading(true);
    load();
    const timer = setInterval(() => { if (AppState.currentState === 'active') load({ silent: true }); }, REFRESH_MS);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') load({ silent: true }); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [load]);

  // Zaległe odhaczenia: wysyłka po powrocie zasięgu i co 15 s, dopóki coś czeka (backoff po stronie outboxu: jedna próba naraz).
  useEffect(() => {
    const run = async () => {
      await flushOutbox().catch(() => {});
      if ((await proofQueue.count(id)) > 0) await flushProofs().catch(() => {});
    };
    const unsub = NetInfo.addEventListener((s) => { if (s.isConnected !== false) run(); });
    const timer = setInterval(async () => {
      if ((await outbox.count(id)) > 0 || (await proofQueue.count(id)) > 0) run();
    }, 15_000);
    return () => { unsub(); clearInterval(timer); };
  }, [id, flushOutbox, flushProofs]);

  const stops = route?.stops || [];
  const done = useMemo(() => effectiveDone(stops, pending), [stops, pending]);
  const pendingIdx = useMemo(() => new Set(pending.map((e) => e.stopIndex)), [pending]);
  const allDone = stops.length > 0 && done.every(Boolean);

  // Zabezpieczenie „2 h po ostatnim przystanku” liczy się od chwili, gdy wszystko jest odhaczone.
  const prevAllDone = useRef(null);
  useEffect(() => {
    if (!route || route.status !== 'w_realizacji') return;
    if (prevAllDone.current !== allDone) {
      prevAllDone.current = allDone;
      markAllDone(allDone).catch(() => {});
    }
  }, [allDone, route]);

  /** Rozpoczyna trasę na serwerze (wymaga sieci). Rzuca Error z komunikatem serwera. */
  const start = useCallback(async () => {
    setBusy('start');
    setActionError('');
    try {
      const data = await startRoute(id);
      outbox.observeServer(id, data.stops);
      setRoute(data);
      await routeCache.saveRoute(data);
      reloadList({ silent: true });
      return data;
    } catch (err) {
      setActionError(err.message);
      throw err;
    } finally {
      setBusy(null);
    }
  }, [id, reloadList]);

  /** Przełącza odhaczenie przystanku: decyzja trafia do outboxu od razu, wysyłka w tle (też bez zasięgu). */
  const toggleStop = useCallback(async (index) => {
    const current = effectiveDone(routeRef.current?.stops, await outbox.pending(id));
    await outbox.setDesired(id, index, !current[index]);
    setActionError('');
    await refreshPending();
    flushOutbox().catch(() => {});
  }, [id, refreshPending, flushOutbox]);

  /** Kończy trasę: najpierw opróżnia outbox (inaczej serwer odpowie STOPS_PENDING). Rzuca Error z komunikatem. */
  const finish = useCallback(async () => {
    setBusy('finish');
    setActionError('');
    try {
      const result = await flushOutbox();
      if (result.auth) throw Object.assign(new Error('Sesja wygasła. Zaloguj się ponownie, żeby zakończyć trasę.'), { status: 401 });
      if (result.remaining > 0) {
        throw new Error('Brak połączenia z serwerem — odhaczenia czekają w telefonie. Zakończ trasę, gdy wróci internet.');
      }
      // Po zamknięciu trasy serwer odrzuca zdjęcia i podpisy, więc najpierw opróżniamy ich kolejkę.
      const proofs = await flushProofs();
      if (proofs.auth) throw Object.assign(new Error('Sesja wygasła. Zaloguj się ponownie, żeby zakończyć trasę.'), { status: 401 });
      if (proofs.remaining > 0) {
        throw new Error('Zdjęcia i podpisy czekają na wysłanie — zakończ trasę, gdy wróci internet.');
      }
      const data = await finishRoute(id);
      setRoute(data);
      await routeCache.saveRoute(data);
      await stopTracking({ flushRemaining: true, clearQueue: true }).catch(() => {});
      reloadList({ silent: true });
      return data;
    } catch (err) {
      setActionError(err.message);
      throw err;
    } finally {
      setBusy(null);
    }
  }, [id, flushOutbox, flushProofs, reloadList]);

  return {
    route, loading, error, actionError, staleAt, busy,
    stops, done, allDone, pendingIdx, pendingCount: pending.length, proofPending, flushProofs,
    refreshProofPending: async () => setProofPending(await proofQueue.count(id)),
    reload: load, start, toggleStop, finish, clearActionError: () => setActionError(''),
  };
}
