// Przebieg „Rozpocznij trasę” (WYTYCZNE rozdz. 6): 1) informacja o lokalizacji + potwierdzenie na koncie (RODO),
// 2) uprawnienia lokalizacji i powiadomień, 3) POST …/start, 4) uruchomienie usługi lokalizacji.
// Odmowa uprawnień NIE blokuje trasy — pasek stanu pokaże czerwony komunikat z przyciskiem „Otwórz ustawienia”.
// Plan basic: tylko krok 3 (bez zgód i bez śledzenia).
import { useCallback, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { useAuth } from '../auth/AuthContext.jsx';
import { requestTrackingPermissions, startTracking } from '../tracking/trackingService.js';

/** @param {{ start: () => Promise<any>, routeId: string, premium: boolean }} args */
export function useStartFlow({ start, routeId, premium }) {
  const { driver, ackTrackingNotice } = useAuth();
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const pending = useRef(false);

  // Podgląd w przeglądarce: śledzenie w tle jest tylko natywne, więc bez zgód i bez usługi lokalizacji.
  const tracking = premium && Platform.OS !== 'web';

  const run = useCallback(async () => {
    if (pending.current) return;
    pending.current = true;
    setRunning(true);
    try {
      if (tracking) await requestTrackingPermissions();
      await start();
      if (tracking) await startTracking({ routeId, driverId: driver?.id });
    } catch {
      // komunikat błędu pokazuje useRouteDetail (actionError)
    } finally {
      pending.current = false;
      setRunning(false);
    }
  }, [tracking, start, routeId, driver?.id]);

  /** Wywołanie z przycisku „Rozpocznij trasę”. */
  const begin = useCallback(() => {
    if (premium && !driver?.trackingNoticeAckAt) {
      setNoticeOpen(true);
      return;
    }
    run();
  }, [premium, driver?.trackingNoticeAckAt, run]);

  const accept = useCallback(async () => {
    await ackTrackingNotice(); // błąd wraca do okna (przycisk zostaje, kierowca może spróbować ponownie)
    setNoticeOpen(false);
    await run();
  }, [ackTrackingNotice, run]);

  const cancel = useCallback(() => setNoticeOpen(false), []);

  return { begin, accept, cancel, noticeOpen, running };
}
