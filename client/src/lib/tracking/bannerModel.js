// Model paska stanu śledzenia GPS dla kierowcy: z surowego stanu kontrolera wylicza jeden,
// najważniejszy komunikat (ton, tytuł, opis, przycisk). Czysta funkcja — łatwo ją testować.
// Tony: ok (zielony), wait (bursztynowy, czekamy), warn (uwaga), bad (czerwony, wymaga reakcji),
// neutral (informacja).

import { MESSAGES } from './trackingController.js';
import { formatClock, formatDuration } from '../format.js';

export function deriveBanner(state, { premium = true, routeActive = false } = {}) {
  if (!premium) return null; // plan basic: panel „Premium” pokazuje osobny komponent

  const queued = state.queued || 0;
  const wakeHint = state.active && state.wakeLock !== 'on'
    ? {
        text: state.wakeLock === 'unsupported'
          ? 'Ta przeglądarka nie potrafi trzymać ekranu włączonego — nie blokuj telefonu podczas trasy.'
          : 'Ekran może się wygasić — po zablokowaniu telefonu GPS się zatrzymuje.',
        action: state.wakeLock === 'unsupported' ? null : { type: 'wake', label: 'Nie wygaszaj ekranu' },
      }
    : null;

  if (state.paused === 'premium') {
    return { tone: 'bad', title: 'Śledzenie wyłączone', detail: 'Twoja firma nie ma planu Premium, więc lokalizacja nie jest wysyłana.' };
  }
  if (state.paused === 'route-closed') {
    return { tone: 'neutral', title: 'Śledzenie zakończone', detail: 'Ta trasa została zamknięta przez dyspozytora.' };
  }
  if (state.paused === 'auth') {
    return { tone: 'bad', title: 'Sesja wygasła', detail: MESSAGES.auth };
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
    return { tone: 'bad', title: 'Brak zgody na lokalizację', detail: MESSAGES.denied, action: { type: 'retry', label: 'Spróbuj ponownie' } };
  }
  if (state.permission === 'unsupported') {
    return { tone: 'bad', title: 'GPS niedostępny', detail: MESSAGES.unsupported };
  }
  if (state.gps === 'lost') {
    return {
      tone: 'bad',
      title: 'Brak sygnału GPS',
      detail: state.error || 'Sprawdź, czy lokalizacja jest włączona w telefonie, i wyjedź na otwartą przestrzeń.',
      action: { type: 'retry', label: 'Spróbuj ponownie' },
      hint: wakeHint,
      pulse: true,
    };
  }
  if (!state.online || (queued > 0 && state.error)) {
    return {
      tone: 'warn',
      title: queued > 0 ? `Brak internetu — zapisuję pozycje (${queued})` : 'Brak internetu',
      detail: MESSAGES.offline,
      hint: wakeHint,
    };
  }
  if (state.gps === 'weak') {
    const acc = state.lastFix?.accuracy ? ` (±${Math.round(state.lastFix.accuracy)} m)` : '';
    return { tone: 'warn', title: `Słaby sygnał GPS${acc}`, detail: 'Pozycja jest zbyt niedokładna, żeby ją wysłać. Wyjedź na otwartą przestrzeń.', hint: wakeHint };
  }
  if (state.gps === 'acquiring' || state.gps === 'idle') {
    return { tone: 'wait', title: 'Szukam sygnału GPS…', detail: 'Pierwsza pozycja pojawi się za chwilę.', hint: wakeHint };
  }
  if (state.resumedAfterMs) {
    return {
      tone: 'warn',
      title: 'Śledzenie wznowione',
      detail: `Aplikacja była w tle ${formatDuration(state.resumedAfterMs / 1000)} — w śladzie jest przerwa. Trzymaj aplikację na wierzchu podczas jazdy.`,
      hint: wakeHint,
    };
  }
  const sent = state.lastSentAt ? `wysłano ${formatClock(state.lastSentAt)}` : 'czekam na pierwszą wysyłkę';
  return {
    tone: 'ok',
    title: 'Śledzenie aktywne',
    detail: queued > 0 ? `${sent} · ${queued} pozycji w kolejce` : sent,
    hint: wakeHint,
    pulse: true,
  };
}
