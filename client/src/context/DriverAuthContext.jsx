import { createContext, useContext, useEffect, useState } from 'react';
import { jwtDecode } from 'jwt-decode';
import { driverApi } from '../lib/driverApi.js';

// Kontekst autoryzacji kierowcy — osobny od AuthContext (admin/user).
// Trzyma token pod kluczem 'driverToken', by nie kolidować z sesją admina.
const DriverAuthContext = createContext(null);

function decodeDriver(token) {
  try {
    const p = jwtDecode(token);
    if (p.exp && p.exp * 1000 < Date.now()) return null;
    if (p.role !== 'driver') return null;
    return {
      id: p.id,
      email: p.email,
      companyId: p.companyId || null,
      companyPlan: p.companyPlan || null,
    };
  } catch {
    return null;
  }
}

export function DriverAuthProvider({ children }) {
  const [driver, setDriver] = useState(() => {
    const token = localStorage.getItem('driverToken');
    return token ? decodeDriver(token) : null;
  });
  const [loading, setLoading] = useState(false);

  // Po odświeżeniu strony dociągnij pełny profil kierowcy (fullName, ŚWIEŻY plan firmy itd.)
  useEffect(() => {
    const token = localStorage.getItem('driverToken');
    if (token && driver) {
      driverApi
        .get('/driver-auth/me')
        .then((r) => setDriver(r.data.driver))
        .catch((err) => {
          // Brak sieci nie wylogowuje (kierowca może jechać bez zasięgu); wylogowuje 401.
          if (err.response?.status === 401) {
            localStorage.removeItem('driverToken');
            setDriver(null);
          }
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function signIn(email, password) {
    setLoading(true);
    try {
      const { data } = await driverApi.post('/driver-auth/login', { email, password });
      localStorage.setItem('driverToken', data.token);
      localStorage.setItem('driver', JSON.stringify(data.driver));
      setDriver(data.driver);
      return data.driver;
    } finally {
      setLoading(false);
    }
  }

  function signOut() {
    localStorage.removeItem('driverToken');
    localStorage.removeItem('driver');
    setDriver(null);
  }

  // Potwierdzenie informacji o śledzeniu lokalizacji (jednorazowo, zapis na koncie kierowcy).
  async function ackTrackingNotice() {
    const { data } = await driverApi.post('/driver-auth/ack-tracking-notice');
    setDriver(data.driver);
    return data.driver;
  }

  return (
    <DriverAuthContext.Provider value={{ driver, loading, signIn, signOut, ackTrackingNotice }}>
      {children}
    </DriverAuthContext.Provider>
  );
}

export function useDriverAuth() {
  const ctx = useContext(DriverAuthContext);
  if (!ctx) throw new Error('useDriverAuth poza DriverAuthProvider');
  return ctx;
}
