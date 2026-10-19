// Źródło: client/src/lib/format.js — kopia dla aplikacji natywnej; zmiany w PWA odzwierciedlaj tutaj.
// Wspólne formatery liczb, odległości i czasu (po polsku).
// Dotąd te funkcje były zduplikowane w kilku komponentach.

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** 850 → „850 m”, 9800 → „9,8 km”, 124300 → „124 km”. */
export function formatDistance(meters) {
  if (!isNum(meters)) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  const km = meters / 1000;
  return `${km.toLocaleString('pl-PL', { maximumFractionDigits: km < 100 ? 1 : 0 })} km`;
}

/** 90 → „2 min” (zaokrąglone do minut), 9300 → „2 h 35 min”, 7200 → „2 h”. */
export function formatDuration(seconds) {
  if (!isNum(seconds)) return '—';
  const totalMin = Math.max(0, Math.round(seconds / 60));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

/** Minuty → „15 min” / „1 h 30 min”. */
export const formatMinutes = (minutes) => formatDuration(isNum(minutes) ? minutes * 60 : minutes);

/** Godzina lokalna „HH:MM” z daty/ISO/ms. */
export function formatClock(value) {
  if (value === null || value === undefined || value === '') return '—';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
}

/** Liczba dni kalendarzowych między dwiema datami (lokalnie); 0 gdy ten sam dzień lub brak danych. */
export function dayOffset(from, to) {
  const a = from ? new Date(from) : null;
  const b = to ? new Date(to) : null;
  if (!a || !b || Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 0;
  const start = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime();
  const end = new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime();
  return Math.max(0, Math.round((end - start) / 86400000));
}

/** Opóźnienie względem planu: „+12 min”, „−3 min”, „zgodnie z planem” (±2 min). */
export function formatDelay(minutes) {
  if (!isNum(minutes)) return '';
  if (Math.abs(minutes) <= 2) return 'zgodnie z planem';
  const abs = Math.abs(minutes);
  const text = abs >= 60 ? `${Math.floor(abs / 60)} h ${abs % 60 ? `${abs % 60} min` : ''}`.trim() : `${abs} min`;
  return `${minutes > 0 ? '+' : '−'}${text}`;
}

/** „przed chwilą”, „5 min temu”, „2 godz. temu”, a dla starszych pełna data. */
export function relativeTime(date, now = Date.now()) {
  if (!date) return 'nigdy';
  const ms = new Date(date).getTime();
  if (!Number.isFinite(ms)) return 'nigdy';
  const sec = Math.floor((now - ms) / 1000);
  if (sec < 45) return 'przed chwilą';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${Math.max(1, min)} min temu`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} godz. temu`;
  return new Date(ms).toLocaleString('pl-PL');
}
