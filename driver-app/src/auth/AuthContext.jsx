// Kontekst logowania kierowcy — odpowiednik client/src/context/DriverAuthContext.jsx.
// Sesja zostaje po zamknięciu aplikacji (token w SecureStore, profil w kv). Brak sieci NIE wylogowuje
// (kierowca może jechać bez zasięgu); wylogowuje dopiero 401 albo token po terminie ważności.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { jwtDecode } from 'jwt-decode';
import { kv } from '../storage/index';
import { ackTrackingNotice as ackApi, fetchMe, login } from '../api/driver.js';
import { onUnauthorized } from '../api/client.js';
import { clearToken, getToken, setToken } from './tokenStore';
import { resumeAfterLogin, stopTracking } from '../tracking/trackingService.js';

const AuthContext = createContext(null);
const DRIVER_KEY = 'driver';

function tokenValid(token) {
  try {
    const p = jwtDecode(token);
    if (p.role !== 'driver') return false;
    return !(p.exp && p.exp * 1000 < Date.now());
  } catch {
    return false;
  }
}

export function AuthProvider({ children }) {
  const [driver, setDriver] = useState(null);
  const [status, setStatus] = useState('loading'); // 'loading' | 'signedOut' | 'signedIn'

  const finishSignOut = useCallback(async () => {
    await clearToken();
    await kv.del(DRIVER_KEY);
    setDriver(null);
    setStatus('signedOut');
  }, []);

  // Start aplikacji: token + zapisany profil od razu, świeży profil (plan firmy) w tle.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await getToken();
      if (!token || !tokenValid(token)) {
        if (token) await clearToken();
        if (!cancelled) setStatus('signedOut');
        return;
      }
      const cached = await kv.get(DRIVER_KEY);
      if (cancelled) return;
      if (cached) {
        setDriver(cached);
        setStatus('signedIn');
      }
      try {
        const { driver: fresh } = await fetchMe();
        if (cancelled) return;
        await kv.set(DRIVER_KEY, fresh);
        setDriver(fresh);
        setStatus('signedIn');
      } catch (err) {
        // 401 obsłuży onUnauthorized; brak sieci przy braku zapisanego profilu = nie mamy czego pokazać
        if (!cancelled && !cached && err.status !== 401) setStatus('signedOut');
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // 401 z dowolnego żądania: token wyczyszczony w kliencie; kolejka pozycji zostaje do ponownego logowania.
  useEffect(() => onUnauthorized(() => {
    kv.del(DRIVER_KEY);
    setDriver(null);
    setStatus('signedOut');
  }), []);

  const signIn = useCallback(async (email, password) => {
    const data = await login(email, password);
    await setToken(data.token);
    await kv.set(DRIVER_KEY, data.driver);
    setDriver(data.driver);
    setStatus('signedIn');
    resumeAfterLogin().catch(() => {});
    return data.driver;
  }, []);

  // Wylogowanie zatrzymuje śledzenie; kolejka pozycji trasy zostaje (wraca po zalogowaniu tego samego kierowcy).
  const signOut = useCallback(async () => {
    await stopTracking({ flushRemaining: true }).catch(() => {});
    await finishSignOut();
  }, [finishSignOut]);

  // Jednorazowe potwierdzenie informacji o lokalizacji (RODO), zapis na koncie kierowcy.
  const ackTrackingNotice = useCallback(async () => {
    const data = await ackApi();
    await kv.set(DRIVER_KEY, data.driver);
    setDriver(data.driver);
    return data.driver;
  }, []);

  const value = useMemo(
    () => ({ driver, status, signIn, signOut, ackTrackingNotice }),
    [driver, status, signIn, signOut, ackTrackingNotice],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth poza AuthProvider');
  return ctx;
}
