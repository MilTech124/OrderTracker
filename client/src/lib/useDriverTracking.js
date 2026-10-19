import { useEffect, useRef, useState } from 'react';
import { useDriverAuth } from '../context/DriverAuthContext.jsx';
import { useTracking } from '../context/TrackingContext.jsx';
import { isPremium } from './plan.js';

/**
 * Łączy trasę kierowcy z globalnym śledzeniem GPS (TrackingContext):
 *  - śledzenie działa wyłącznie dla trasy W REALIZACJI i tylko w planie Premium,
 *  - po restarcie aplikacji wznawia się samo (zaległe pozycje czekają w kolejce),
 *  - przed pierwszym śledzeniem kierowca musi potwierdzić informację o lokalizacji (RODO),
 *  - gdy trasa się kończy lub jest anulowana — śledzenie się zatrzymuje.
 * Zwraca stan śledzenia oraz akcje dla interfejsu.
 */
export function useDriverTracking(route) {
  const { driver, ackTrackingNotice } = useDriverAuth();
  const { state, start, stop } = useTracking();
  const premium = isPremium(driver?.companyPlan);
  const routeId = route?.id || null;
  const active = route?.status === 'w_realizacji';
  const needsNotice = premium && active && !driver?.trackingNoticeAckAt;
  const [noticeOpen, setNoticeOpen] = useState(false);
  const pendingStart = useRef(null);

  // Wznowienie śledzenia trasy w realizacji (np. po restarcie aplikacji).
  useEffect(() => {
    if (!premium || !active || !routeId) return;
    if (needsNotice) {
      setNoticeOpen(true);
      return;
    }
    if (!state.active && !state.paused) start(routeId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [premium, active, routeId, needsNotice, state.active, state.paused]);

  // Trasa zakończona/anulowana lub inna niż śledzona — zwolnij GPS.
  useEffect(() => {
    if (route && !active && state.active && state.routeId === routeId) stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route?.status, state.active, state.routeId]);

  async function acceptNotice() {
    await ackTrackingNotice();
    setNoticeOpen(false);
    const run = pendingStart.current;
    pendingStart.current = null;
    if (run) await run();
  }

  // Uruchomienie śledzenia z gestu użytkownika. Jeśli trzeba, najpierw pokazuje informację RODO.
  // `afterNotice` — akcja do wykonania po potwierdzeniu (np. wywołanie „Rozpocznij trasę”).
  function ensureNotice(afterNotice) {
    if (premium && !driver?.trackingNoticeAckAt) {
      pendingStart.current = afterNotice;
      setNoticeOpen(true);
      return true;
    }
    return false;
  }

  return {
    premium,
    state,
    noticeOpen,
    acceptNotice,
    cancelNotice: () => { pendingStart.current = null; setNoticeOpen(false); },
    ensureNotice,
    // Ręczne wznowienie (przycisk na pasku): bez potwierdzonej informacji RODO najpierw ją pokazujemy.
    startNow: () => {
      if (!routeId) return;
      if (needsNotice) setNoticeOpen(true);
      else start(routeId);
    },
  };
}
