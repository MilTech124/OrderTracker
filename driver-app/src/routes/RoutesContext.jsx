// Lista tras kierowcy (GET /api/driver/routes) współdzielona przez ekrany + wznowienie śledzenia.
// Gdy sieci brak, pokazuje ostatnią zapisaną listę z adnotacją „dane sprzed X min”.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { fetchRoutes } from '../api/driver.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { isPremium } from '../lib/plan.js';
import { reconcileTracking } from '../tracking/trackingService.js';
import { outbox, proofQueue, routeCache } from './runtime.js';

const RoutesContext = createContext(null);

export function RoutesProvider({ children }) {
  const { driver } = useAuth();
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [staleAt, setStaleAt] = useState(null); // czas zapisu danych z cache, gdy brak sieci
  const [loaded, setLoaded] = useState(false);
  const busy = useRef(false);

  const reload = useCallback(async ({ silent = false } = {}) => {
    if (busy.current) return;
    busy.current = true;
    if (!silent) setLoading(true);
    try {
      const data = await fetchRoutes();
      data.forEach((r) => outbox.observeServer(r.id, r.stops));
      setRoutes(data);
      setError('');
      setStaleAt(null);
      await routeCache.saveList(data);
    } catch (err) {
      const cached = await routeCache.loadList().catch(() => null);
      if (cached?.routes) {
        setRoutes(cached.routes);
        setStaleAt(cached.at);
        setError(err.status === null ? '' : err.message);
      } else {
        setError(err.message);
      }
    } finally {
      busy.current = false;
      setLoading(false);
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    reload();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') reload({ silent: true }); });
    return () => sub.remove();
  }, [reload]);

  const activeRoute = useMemo(() => routes.find((r) => r.status === 'w_realizacji') || null, [routes]);
  const premium = isPremium(driver?.companyPlan);

  // Trasa w realizacji + Premium + potwierdzona informacja → usługa lokalizacji działa; w przeciwnym razie stoi.
  // Dopiero po pierwszym załadowaniu listy (żeby brak danych nie zatrzymał śledzenia).
  useEffect(() => {
    if (!loaded || !driver) return;
    reconcileTracking({ activeRoute, driver, premium }).catch(() => {});
  }, [loaded, activeRoute?.id, driver?.id, driver?.trackingNoticeAckAt, premium]); // eslint-disable-line react-hooks/exhaustive-deps

  // Zaległe odhaczenia aktywnej trasy idą w tło także wtedy, gdy kierowca wyszedł z ekranu trasy.
  useEffect(() => {
    if (!activeRoute) return undefined;
    const run = () => {
      outbox.flush(activeRoute.id).catch(() => {});
      proofQueue.flush(activeRoute.id).catch(() => {});
    };
    const unsub = NetInfo.addEventListener((s) => { if (s.isConnected !== false) run(); });
    const timer = setInterval(async () => {
      if ((await outbox.count(activeRoute.id)) > 0 || (await proofQueue.count(activeRoute.id)) > 0) run();
    }, 20_000);
    return () => { unsub(); clearInterval(timer); };
  }, [activeRoute?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo(
    () => ({ routes, loading, error, staleAt, reload, activeRoute, premium }),
    [routes, loading, error, staleAt, reload, activeRoute, premium],
  );
  return <RoutesContext.Provider value={value}>{children}</RoutesContext.Provider>;
}

export function useRoutes() {
  const ctx = useContext(RoutesContext);
  if (!ctx) throw new Error('useRoutes poza RoutesProvider');
  return ctx;
}
