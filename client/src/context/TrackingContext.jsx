import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createTracker } from '../lib/tracking/trackingController.js';
import { createWakeLock } from '../lib/tracking/wakeLock.js';
import { sendPositions } from '../lib/tracking/sendPositions.js';

// Śledzenie GPS żyje na poziomie całego obszaru kierowcy (nie pojedynczej strony), więc nie
// przerywa się, gdy kierowca przechodzi między listą tras a widokiem trasy. Po restarcie PWA
// śledzenie wznawia strona kierowcy (trasa w realizacji), a zaległe pozycje czekają w kolejce.
const TrackingContext = createContext(null);

function safeStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function TrackingProvider({ children }) {
  const ref = useRef(null);
  if (!ref.current) {
    ref.current = createTracker({
      send: sendPositions,
      storage: safeStorage(),
      geolocation: typeof navigator !== 'undefined' ? navigator.geolocation || null : null,
      permissions: typeof navigator !== 'undefined' ? navigator.permissions || null : null,
      wakeLock: createWakeLock(),
      env: { doc: document, win: window, nav: navigator },
      vibrate: typeof navigator !== 'undefined' && navigator.vibrate ? (pattern) => navigator.vibrate(pattern) : null,
    });
  }
  const tracker = ref.current;
  const [state, setState] = useState(tracker.getState());

  useEffect(() => {
    setState(tracker.getState());
    return tracker.subscribe(setState);
  }, [tracker]);

  // Opuszczenie obszaru kierowcy (np. wylogowanie) zatrzymuje śledzenie.
  useEffect(() => () => { tracker.stop({ flushRemaining: false }); }, [tracker]);

  const value = useMemo(() => ({
    state,
    start: tracker.start,
    stop: tracker.stop,
    sendNow: tracker.sendNow,
    retry: tracker.retry,
  }), [state, tracker]);

  return <TrackingContext.Provider value={value}>{children}</TrackingContext.Provider>;
}

export function useTracking() {
  const ctx = useContext(TrackingContext);
  if (!ctx) throw new Error('useTracking poza TrackingProvider');
  return ctx;
}
