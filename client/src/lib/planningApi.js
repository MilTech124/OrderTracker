import { api } from './api.js';

/**
 * „Zaplanuj mi” i przeliczenie czasów bez zapisu trasy.
 * payload: { orderIds, optimize, returnToBase, departAt, serviceMinutes, geometry }
 * Zwraca: { order, stops, totals, returnLeg, engine, warnings, skipped, coordinates? }
 */
export async function planRoute(payload, { signal } = {}) {
  const { data } = await api.post('/routes/plan', payload, { signal });
  return data;
}
