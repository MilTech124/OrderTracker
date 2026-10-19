// Źródło: client/src/lib/tracking/bannerModel.js — port dla aplikacji natywnej (ten sam model tonów i komunikatów).
// Zamiast Wake Locka kierowca dostaje wskazówkę o oszczędzaniu baterii; dochodzi stan „tylko na wierzchu”.
//
// Z trwałej sesji i otoczenia (sieć, uprawnienia, zadanie w tle) wylicza stan, a z niego jeden, najważniejszy
// komunikat (ton, tytuł, opis, przycisk). Czyste funkcje — łatwo je testować.
// Tony: ok (zielony), wait (bursztynowy, czekamy), warn (uwaga), bad (czerwony, wymaga reakcji), neutral (informacja).

import { LOST_AFTER_MS, MESSAGES } from './config.js';
import { POLICY } from './recordPolicy.js';
import { formatClock } from '../lib/format.js';

/**
 * Stan śledzenia widoczny dla interfejsu.
 * @param {object|null} session  trwała sesja śledzenia (trackingSession.js)
 * @param {{now?: number, queued?: number, online?: boolean, permission?: string, taskRunning?: boolean}} env
 *   permission: 'unknown' | 'granted' | 'foreground-only' | 'denied'
 */
export function deriveTrackingState(session, { now = Date.now(), queued = 0, online = true, permission = 'unknown', taskRunning = false } = {}) {
  if (!session) {
    return {
      active: false, routeId: null, paused: null, permission, gps: 'idle', lastFix: null, lastFixAt: null,
      lastSentAt: null, queued, online, error: '',
    };
  }
  let gps = 'acquiring';
  if (session.lastFix) {
    const weak = Number.isFinite(session.lastFix.accuracy) && session.lastFix.accuracy > POLICY.maxAccuracyM;
    if (now - (session.lastFixAt ?? 0) > LOST_AFTER_MS) gps = 'lost';
    else gps = weak ? 'weak' : 'ok';
  } else if (now - session.startedAt > LOST_AFTER_MS) {
    gps = 'lost';
  }
  return {
    active: taskRunning && !session.paused,
    routeId: session.routeId,
    paused: session.paused || null,
    permission,
    gps,
    lastFix: session.lastFix || null,
    lastFixAt: session.lastFixAt ?? null,
    lastSentAt: session.lastSentAt ?? null,
    queued,
    online,
    error: session.lastError ? MESSAGES[session.lastError] || '' : '',
  };
}

const BATTERY_HINT = {
  text: 'Jeśli telefon przestaje wysyłać pozycję, wyłącz oszczędzanie baterii dla tej aplikacji.',
  action: { type: 'battery', label: 'Jak to zrobić' },
};

export function deriveBanner(state, { premium = true, routeActive = false } = {}) {
  if (!premium) return null; // plan basic: panel „Premium” pokazuje osobny komponent

  const queued = state.queued || 0;

  if (state.paused === 'premium') {
    return { tone: 'bad', title: 'Śledzenie wyłączone', detail: 'Twoja firma nie ma planu Premium, więc lokalizacja nie jest wysyłana.' };
  }
  if (state.paused === 'route-closed') {
    return { tone: 'neutral', title: 'Śledzenie zakończone', detail: 'Ta trasa została zamknięta przez dyspozytora.' };
  }
  if (state.paused === 'timeout') {
    return {
      tone: 'neutral',
      title: 'Śledzenie zatrzymane',
      detail: 'Minął limit czasu śledzenia tej trasy. Zakończ trasę, jeśli jesteś po wszystkim.',
    };
  }
  if (state.paused === 'auth') {
    return { tone: 'bad', title: 'Sesja wygasła', detail: MESSAGES.auth, action: { type: 'login', label: 'Zaloguj się' } };
  }
  if (!state.active) {
    if (!routeActive) return null;
    return {
      tone: 'wait',
      title: 'Śledzenie GPS nie działa',
      detail: 'Trasa jest w realizacji, ale lokalizacja nie jest wysyłana do dyspozytora.',
      action: { type: 'start', label: 'Wznów śledzenie' },
    };
  }
  if (state.permission === 'denied') {
    return { tone: 'bad', title: 'Brak zgody na lokalizację', detail: MESSAGES.denied, action: { type: 'settings', label: 'Otwórz ustawienia' } };
  }
  if (state.gps === 'lost') {
    return {
      tone: 'bad',
      title: 'Brak sygnału GPS',
      detail: state.error || 'Sprawdź, czy lokalizacja jest włączona w telefonie, i wyjedź na otwartą przestrzeń.',
      action: { type: 'retry', label: 'Spróbuj ponownie' },
      hint: BATTERY_HINT,
      pulse: true,
    };
  }
  if (!state.online || (queued > 0 && state.error)) {
    return {
      tone: 'warn',
      title: queued > 0 ? `Brak internetu — zapisuję pozycje (${queued})` : 'Brak internetu',
      detail: MESSAGES.offline,
    };
  }
  if (state.permission === 'foreground-only') {
    return {
      tone: 'warn',
      title: 'Śledzenie tylko przy włączonej aplikacji',
      detail: MESSAGES.foregroundOnly,
      action: { type: 'settings', label: 'Otwórz ustawienia' },
    };
  }
  if (state.gps === 'weak') {
    const acc = state.lastFix?.accuracy ? ` (±${Math.round(state.lastFix.accuracy)} m)` : '';
    return { tone: 'warn', title: `Słaby sygnał GPS${acc}`, detail: 'Pozycja jest zbyt niedokładna, żeby ją wysłać. Wyjedź na otwartą przestrzeń.' };
  }
  if (state.gps === 'acquiring' || state.gps === 'idle') {
    return { tone: 'wait', title: 'Szukam sygnału GPS…', detail: 'Pierwsza pozycja pojawi się za chwilę.' };
  }
  const sent = state.lastSentAt ? `wysłano ${formatClock(state.lastSentAt)}` : 'czekam na pierwszą wysyłkę';
  return {
    tone: 'ok',
    title: 'Śledzenie aktywne',
    detail: queued > 0 ? `${sent} · ${queued} pozycji w kolejce` : sent,
    pulse: true,
  };
}
