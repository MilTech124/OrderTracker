import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from './AuthContext.jsx';
import { DEFAULT_PLANNING } from '../lib/planning.js';
import { hasCoords } from '../lib/geo.js';

// Jedno źródło danych firmy zalogowanego użytkownika: plan (basic/premium), siedziba i ustawienia
// planowania. Plan czytamy ze ŚWIEŻEGO GET /companies/current, a nie z tokenu JWT (token trzyma
// plan do 7 dni, więc zmiana przez superadmina byłaby niewidoczna do ponownego logowania).
const CompanyContext = createContext(null);

export function CompanyProvider({ children }) {
  const { user } = useAuth();
  const companyId = user?.companyId || null;
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!companyId) {
      setCompany(null);
      return null;
    }
    setLoading(true);
    try {
      const { data } = await api.get('/companies/current');
      setCompany(data);
      setError('');
      return data;
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się pobrać danych firmy');
      return null;
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    setCompany(null);
    reload();
  }, [reload]);

  // Plan mógł się zmienić w międzyczasie (superadmin) — odśwież po powrocie do karty.
  useEffect(() => {
    if (!companyId) return undefined;
    const onVisible = () => { if (document.visibilityState === 'visible') reload(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [companyId, reload]);

  // Lokalna zmiana po zapisie (np. nowe ustawienia planowania) bez dodatkowego żądania.
  const patchCompany = useCallback((patch) => {
    setCompany((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const value = useMemo(() => {
    const plan = company?.plan ?? user?.companyPlan ?? null;
    const headquarters = company?.headquarters || null;
    return {
      company,
      loading,
      error,
      reload,
      patchCompany,
      plan,
      // Brak firmy (np. superadmin) = pełny dostęp, jak w isPremium().
      premium: !companyId ? true : plan === 'premium',
      headquarters,
      // Świeża firma ma obiekt siedziby bez współrzędnych — liczy się tylko ten ze współrzędnymi.
      hasHeadquarters: hasCoords(headquarters),
      planning: { ...DEFAULT_PLANNING, ...(company?.planning || {}) },
    };
  }, [company, loading, error, reload, patchCompany, companyId, user?.companyPlan]);

  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>;
}

export function useCompany() {
  const ctx = useContext(CompanyContext);
  if (!ctx) throw new Error('useCompany poza CompanyProvider');
  return ctx;
}
