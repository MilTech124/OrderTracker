import { isClosed } from './statusColors.js';

const DAY_MS = 86400000;

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Liczba dni od dziś do daty dostawy (ujemna = po terminie). null gdy brak daty. */
export function daysUntil(deliveryDate, now = new Date()) {
  if (!deliveryDate) return null;
  const d = new Date(deliveryDate);
  if (Number.isNaN(d.getTime())) return null;
  return Math.round((startOfDay(d) - startOfDay(now)) / DAY_MS);
}

const WEEKDAY = new Intl.DateTimeFormat('pl-PL', { weekday: 'long' });
const DAY_MONTH = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long' });
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const byDateAsc = (a, b) => {
  const da = a.deliveryDate ? new Date(a.deliveryDate).getTime() : 0;
  const db = b.deliveryDate ? new Date(b.deliveryDate).getTime() : 0;
  return da - db || (a.title || '').localeCompare(b.title || '', 'pl');
};

const sumAmount = (list) => list.reduce((s, o) => s + (Number(o.amount) || 0), 0);

/**
 * Grupuje zamówienia „jak rozkład": po terminie → dziś → jutro → kolejne dni → bez daty,
 * a załatwione (dostarczone / anulowane) lądują na końcu jako osobna, zwijana grupa.
 */
export function groupOrders(orders, now = new Date()) {
  const overdue = [];
  const today = [];
  const tomorrow = [];
  const later = new Map(); // klucz dnia → { date, items }
  const none = [];
  const closed = [];

  for (const o of orders) {
    if (isClosed(o.status)) { closed.push(o); continue; }
    const n = daysUntil(o.deliveryDate, now);
    if (n === null) none.push(o);
    else if (n < 0) overdue.push(o);
    else if (n === 0) today.push(o);
    else if (n === 1) tomorrow.push(o);
    else {
      const d = startOfDay(new Date(o.deliveryDate));
      const key = d.getTime();
      if (!later.has(key)) later.set(key, { date: d, items: [] });
      later.get(key).items.push(o);
    }
  }

  const groups = [];
  const push = (g) => { if (g.orders.length) groups.push({ ...g, total: sumAmount(g.orders) }); };

  push({ key: 'overdue', title: 'Po terminie', tone: 'danger', orders: overdue.sort(byDateAsc) });
  push({ key: 'today', title: 'Dziś', sub: DAY_MONTH.format(now), tone: 'today', orders: today.sort(byDateAsc) });
  const tm = new Date(startOfDay(now).getTime() + DAY_MS);
  push({ key: 'tomorrow', title: 'Jutro', sub: `${cap(WEEKDAY.format(tm))}, ${DAY_MONTH.format(tm)}`, tone: 'default', orders: tomorrow.sort(byDateAsc) });
  [...later.entries()]
    .sort((a, b) => a[0] - b[0])
    .forEach(([key, { date, items }]) => {
      push({
        key: `d-${key}`,
        title: cap(WEEKDAY.format(date)),
        sub: DAY_MONTH.format(date),
        tone: 'default',
        orders: items.sort(byDateAsc),
      });
    });
  push({ key: 'none', title: 'Bez daty', tone: 'muted', orders: none.sort(byDateAsc) });
  push({
    key: 'closed',
    title: 'Zakończone',
    tone: 'muted',
    collapsible: true,
    orders: closed.sort((a, b) => byDateAsc(b, a)),
  });

  return groups;
}

/** Krótka etykieta do komórki „dni": { big, small } */
export function dayCellLabel(order, now = new Date()) {
  const n = daysUntil(order.deliveryDate, now);
  if (n === null) return { big: '—', small: 'brak daty' };
  if (n === 0) return { big: 'DZIŚ', small: '', compact: true };
  if (n === 1) return { big: 'JUTRO', small: '', compact: true };
  if (n < 0) return { big: `−${Math.abs(n)}`, small: Math.abs(n) === 1 ? 'dzień' : 'dni' };
  return { big: String(n), small: n === 1 ? 'dzień' : 'dni' };
}
