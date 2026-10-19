// Prosty cache w pamięci instancji z czasem życia wpisów (TTL) i limitem rozmiaru.
// Na Vercel (serverless) każda instancja ma własny cache — to rozwiązanie „best effort”:
// oszczędza zapytania do bazy/OSRM, ale poprawność nie może od niego zależeć.

class TtlCache {
  constructor({ ttlMs = 60_000, max = 500 } = {}) {
    this.ttlMs = ttlMs;
    this.max = max;
    this.map = new Map();
  }

  get(key) {
    const hit = this.map.get(key);
    if (!hit) return undefined;
    if (hit.expires <= Date.now()) {
      this.map.delete(key);
      return undefined;
    }
    return hit.value;
  }

  set(key, value, ttlMs = this.ttlMs) {
    if (this.map.size >= this.max) {
      // Najpierw usuń wygasłe, a jeśli to za mało — najstarszy wpis (Map zachowuje kolejność wstawiania).
      const now = Date.now();
      for (const [k, v] of this.map) if (v.expires <= now) this.map.delete(k);
      if (this.map.size >= this.max) this.map.delete(this.map.keys().next().value);
    }
    this.map.set(key, { value, expires: Date.now() + ttlMs });
    return value;
  }

  delete(key) {
    this.map.delete(key);
  }

  clear() {
    this.map.clear();
  }

  get size() {
    return this.map.size;
  }
}

module.exports = { TtlCache };
