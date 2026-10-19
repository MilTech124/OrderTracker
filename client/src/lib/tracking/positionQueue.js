// Kolejka pozycji GPS zapisywana w pamięci urządzenia (localStorage). Pozycje czekają w niej,
// gdy nie ma internetu lub serwer nie odpowiada, i są wysyłane paczkami po powrocie zasięgu —
// dzięki temu w śladzie nie ma „dziur” po przejeździe przez tunel czy strefę bez zasięgu.
// Kolejka jest przypisana do jednej trasy; pozycje starej trasy nie trafiają do nowej.

export const QUEUE_KEY = 'ot.trackQueue.v1';
export const QUEUE_MAX = 1000; // najstarsze pozycje są odrzucane po przekroczeniu limitu
export const MAX_AGE_MS = 6 * 3_600_000; // serwer i tak odrzuca pozycje starsze niż 6 h

function safeParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export class PositionQueue {
  constructor(storage = null, { max = QUEUE_MAX, key = QUEUE_KEY } = {}) {
    this.storage = storage;
    this.max = max;
    this.key = key;
    this.routeId = null;
    this.items = [];
  }

  // Wczytuje zapisaną kolejkę; zwraca liczbę pozycji dla podanej trasy (inne trasy są porzucane).
  load(routeId, now = Date.now()) {
    this.routeId = routeId;
    this.items = [];
    let stored = null;
    try {
      stored = this.storage ? safeParse(this.storage.getItem(this.key)) : null;
    } catch {
      stored = null;
    }
    if (stored && stored.routeId === routeId && Array.isArray(stored.items)) {
      this.items = stored.items.filter((p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lng)
        && Number.isFinite(p.ts) && now - p.ts <= MAX_AGE_MS);
    }
    this.persist();
    return this.items.length;
  }

  get size() {
    return this.items.length;
  }

  push(point) {
    this.items.push(point);
    if (this.items.length > this.max) this.items.splice(0, this.items.length - this.max);
    this.persist();
  }

  // Najstarsze n pozycji do wysłania (bez usuwania).
  peek(n = 50) {
    return this.items.slice(0, n);
  }

  // Usuwa n najstarszych pozycji po udanej wysyłce.
  ack(n) {
    this.items.splice(0, n);
    this.persist();
  }

  clear() {
    this.items = [];
    this.persist();
  }

  persist() {
    if (!this.storage) return;
    try {
      if (!this.items.length) this.storage.removeItem(this.key);
      else this.storage.setItem(this.key, JSON.stringify({ routeId: this.routeId, items: this.items }));
    } catch {
      // brak miejsca / tryb prywatny — kolejka działa tylko w pamięci
    }
  }
}
