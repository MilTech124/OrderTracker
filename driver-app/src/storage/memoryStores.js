// Implementacje magazynów w pamięci: testy (node --test) i podgląd w przeglądarce.
// Ten sam kontrakt co sqliteStores.js — logika (kolejka, outbox) nie wie, który z nich dostaje.

export function createMemoryKv(initial = {}) {
  const map = new Map(Object.entries(initial).map(([k, v]) => [k, JSON.stringify(v)]));
  return {
    async get(key) {
      return map.has(key) ? JSON.parse(map.get(key)) : null;
    },
    async set(key, value) {
      map.set(key, JSON.stringify(value));
    },
    async del(key) {
      map.delete(key);
    },
  };
}

export function createMemoryQueueStore() {
  let seq = 0;
  let rows = [];
  return {
    async append(routeId, point) {
      seq += 1;
      rows.push({ id: seq, routeId, ...point });
      return seq;
    },
    async peek(routeId, n) {
      return rows.filter((r) => r.routeId === routeId).slice(0, n).map((r) => ({ ...r }));
    },
    async ack(routeId, upToId) {
      rows = rows.filter((r) => !(r.routeId === routeId && r.id <= upToId));
    },
    async count(routeId) {
      return rows.filter((r) => r.routeId === routeId).length;
    },
    async clear(routeId) {
      rows = rows.filter((r) => r.routeId !== routeId);
    },
    async clearOthers(routeId) {
      rows = rows.filter((r) => r.routeId === routeId);
    },
    // Usuwa wpisy starsze niż minTs oraz najstarsze ponad limit `max`.
    async prune(routeId, { max, minTs }) {
      rows = rows.filter((r) => r.routeId !== routeId || r.ts >= minTs);
      const mine = rows.filter((r) => r.routeId === routeId);
      if (mine.length > max) {
        const drop = new Set(mine.slice(0, mine.length - max).map((r) => r.id));
        rows = rows.filter((r) => !drop.has(r.id));
      }
    },
  };
}

export function createMemoryOutboxStore() {
  let seq = 0;
  let rows = [];
  return {
    // Jeden wpis na (trasa, przystanek): nowa decyzja zastępuje starą i trafia na koniec kolejki.
    async put({ routeId, stopIndex, desiredDone }) {
      rows = rows.filter((r) => !(r.routeId === routeId && r.stopIndex === stopIndex));
      seq += 1;
      rows.push({ id: seq, routeId, stopIndex, desiredDone: !!desiredDone });
    },
    async list(routeId) {
      return rows.filter((r) => r.routeId === routeId).map((r) => ({ ...r }));
    },
    async remove(id) {
      rows = rows.filter((r) => r.id !== id);
    },
    async clear(routeId) {
      rows = rows.filter((r) => r.routeId !== routeId);
    },
    async count(routeId) {
      return rows.filter((r) => r.routeId === routeId).length;
    },
  };
}

// Kolejka dowodów dostawy (zdjęcia i podpisy). Wpis: { id, routeId, stopIndex, kind, uploadId, payload }.
// Podpis jest jeden na (trasa, przystanek) — nowy zastępuje stary i trafia na koniec kolejki.
export function createMemoryProofStore() {
  let seq = 0;
  let rows = [];
  return {
    async put(entry) {
      if (entry.kind === 'signature') {
        rows = rows.filter((r) => !(r.kind === 'signature' && r.routeId === entry.routeId && r.stopIndex === entry.stopIndex));
      }
      seq += 1;
      rows.push({ id: seq, ...entry, payload: JSON.parse(JSON.stringify(entry.payload)) });
      return seq;
    },
    async get(id) {
      const r = rows.find((x) => x.id === id);
      return r ? { ...r } : null;
    },
    async list(routeId) {
      return rows.filter((r) => r.routeId === routeId).map((r) => ({ ...r }));
    },
    async remove(id) {
      rows = rows.filter((r) => r.id !== id);
    },
    async clear(routeId) {
      rows = rows.filter((r) => r.routeId !== routeId);
    },
    async count(routeId) {
      return rows.filter((r) => r.routeId === routeId).length;
    },
  };
}
