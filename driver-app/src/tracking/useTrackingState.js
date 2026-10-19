// Stan śledzenia dla interfejsu: trwała sesja + liczba pozycji w kolejce + sieć + uprawnienia + czy usługa działa.
// Odświeżany przy zmianie sesji, co 5 s, a zegar co sekundę (do wykrycia „brak sygnału GPS”), po powrocie aplikacji na wierzch
// i po powrocie zasięgu — wtedy też od razu próbujemy wysłać kolejkę (WYTYCZNE rozdz. 6).
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { flusher, queue, sessions } from './runtime.js';
import { isLocationTaskRunning } from './locationTask';
import { getPermissionState } from './trackingService.js';
import { deriveTrackingState } from './bannerModel.js';

export function useTrackingState() {
  const [snapshot, setSnapshot] = useState({ session: null, queued: 0, taskRunning: false, permission: 'unknown' });
  const [online, setOnline] = useState(true);
  const [now, setNow] = useState(Date.now());
  const alive = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const session = await sessions.get();
      const [queued, taskRunning, permission] = await Promise.all([
        session ? queue.size(session.routeId) : 0,
        isLocationTaskRunning().catch(() => false),
        getPermissionState(),
      ]);
      if (alive.current) setSnapshot({ session, queued, taskRunning, permission });
    } catch {
      // magazyn chwilowo niedostępny — zostaje poprzedni stan
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    refresh();
    const unsubscribe = sessions.subscribe(() => refresh());
    let ticks = 0;
    const tick = setInterval(() => {
      setNow(Date.now());
      ticks += 1;
      if (ticks % 5 === 0) refresh(); // zapis sesji i tak woła refresh; to tylko siatka bezpieczeństwa
    }, 1000);
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refresh();
        flusher.flush({ force: true }).catch(() => {});
      }
    });
    const netUnsub = NetInfo.addEventListener((s) => {
      const isOnline = s.isConnected !== false && s.isInternetReachable !== false;
      setOnline(isOnline);
      if (isOnline) flusher.flush({ force: true }).catch(() => {});
    });
    return () => {
      alive.current = false;
      unsubscribe();
      clearInterval(tick);
      appSub.remove();
      netUnsub();
    };
  }, [refresh]);

  return {
    state: deriveTrackingState(snapshot.session, { now, ...snapshot, online }),
    session: snapshot.session,
    refresh,
  };
}
