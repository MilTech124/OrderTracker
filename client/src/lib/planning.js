// Czyste pomocnicze funkcje planowania tras (godziny pracy, godzina wyjazdu, przekroczenie dnia).
// Bez zależności od przeglądarki/API — wywołanie serwera jest w planningApi.js.

export const DEFAULT_PLANNING = {
  serviceMinutes: 15,
  workdayStart: '08:00',
  workdayEnd: '16:00',
  returnToBase: false,
};

export const SERVICE_PRESETS = [10, 15, 30, 60, 90, 120];

/** „08:30” → { h: 8, m: 30 } (nieprawidłowe wartości → 08:00). */
export function parseHHMM(value) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(value || ''));
  return match ? { h: Number(match[1]), m: Number(match[2]) } : { h: 8, m: 0 };
}

function atTime(date, { h, m }) {
  const d = new Date(date);
  d.setHours(h, m, 0, 0);
  return d;
}

/** Zaokrągla w górę do pełnych `step` minut. */
export function roundUpMinutes(date, step = 5) {
  const d = new Date(date);
  d.setSeconds(0, 0);
  const rest = d.getMinutes() % step;
  if (rest) d.setMinutes(d.getMinutes() + (step - rest));
  return d;
}

// Domyślna godzina wyjazdu: początek dnia pracy w podanym dniu (domyślnie dziś). Gdy ten moment
// dziś już minął — teraz, zaokrąglone w górę do 5 minut.
//   date — 'YYYY-MM-DD' / Date dnia realizacji albo null (dziś).
export function defaultDepartAt(planning, { date = null, now = new Date() } = {}) {
  const start = parseHHMM(planning?.workdayStart);
  let day;
  if (date instanceof Date) {
    day = date;
  } else if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(date)) {
    const [y, mo, d] = date.slice(0, 10).split('-').map(Number);
    day = new Date(y, mo - 1, d);
  } else {
    day = new Date(now);
  }
  const planned = atTime(day, start);
  const sameDayAsNow = planned.toDateString() === new Date(now).toDateString();
  if (sameDayAsNow && planned.getTime() < new Date(now).getTime()) return roundUpMinutes(now);
  return planned;
}

/** Ile minut koniec trasy wykracza poza godzinę końca dnia pracy (dnia wyjazdu); 0 = mieści się. */
export function workdayOverflowMin(departAt, endsAt, workdayEnd) {
  if (!departAt || !endsAt) return 0;
  const limit = atTime(new Date(departAt), parseHHMM(workdayEnd));
  const over = Math.round((new Date(endsAt).getTime() - limit.getTime()) / 60000);
  return over > 0 ? over : 0;
}

const pad = (n) => String(n).padStart(2, '0');

/** Date → wartość pola <input type="datetime-local"> (czas lokalny). */
export function toDateTimeLocal(date) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Wartość <input type="datetime-local"> → Date (lub null). */
export function fromDateTimeLocal(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Mapa { orderId: minuty } tylko z ręcznych nadpisań czasu pobytu (różnych od domyślnych). */
export function serviceOverridesPayload(overrides) {
  const out = {};
  Object.entries(overrides || {}).forEach(([id, value]) => {
    if (Number.isFinite(value)) out[id] = value;
  });
  return out;
}

/** Klucz zmieniający się, gdy zmienia się cokolwiek, co wpływa na wyliczenia planu. */
export function planKey({ orderIds, returnToBase, departAt, overrides }) {
  return JSON.stringify([
    orderIds,
    !!returnToBase,
    departAt ? new Date(departAt).getTime() : null,
    serviceOverridesPayload(overrides),
  ]);
}
