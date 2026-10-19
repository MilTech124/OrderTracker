// Kolejka pozycji GPS zapisana w pamięci urządzenia (SQLite). Pozycje czekają w niej, gdy nie ma internetu
// lub serwer nie odpowiada, i są wysyłane paczkami po powrocie zasięgu — w śladzie nie ma „dziur”.
// Kolejka jest osobna dla każdej trasy; pozycje starej trasy nie trafiają do nowej.

import { MAX_AGE_MS, QUEUE_MAX } from './config.js';

export class PositionQueue {
  constructor(store, { max = QUEUE_MAX, maxAgeMs = MAX_AGE_MS, now = () => Date.now() } = {}) {
    this.store = store;
    this.max = max;
    this.maxAgeMs = maxAgeMs;
    this.now = now;
  }

  /** Dodaje punkt i przycina kolejkę (limit pojemności, wiek). */
  async push(routeId, point) {
    await this.store.append(routeId, point);
    await this.store.prune(routeId, { max: this.max, minTs: this.now() - this.maxAgeMs });
  }

  /** Najstarsze n pozycji do wysłania (bez usuwania); każda ma `id` do potwierdzenia. */
  peek(routeId, n) {
    return this.store.peek(routeId, n);
  }

  /** Usuwa pozycje do `upToId` włącznie po udanej wysyłce. */
  ack(routeId, upToId) {
    return this.store.ack(routeId, upToId);
  }

  size(routeId) {
    return this.store.count(routeId);
  }

  clear(routeId) {
    return this.store.clear(routeId);
  }

  /** Porzuca pozycje innych tras (np. po zalogowaniu innego kierowcy). */
  clearOthers(routeId) {
    return this.store.clearOthers(routeId);
  }
}
