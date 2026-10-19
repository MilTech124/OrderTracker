// Podgląd w przeglądarce: pamięć + localStorage dla kv. Śledzenie w tle działa tylko natywnie.
import { createMemoryOutboxStore, createMemoryProofStore, createMemoryQueueStore } from './memoryStores.js';

export const kv = {
  async get(key) {
    try {
      const raw = globalThis.localStorage?.getItem(`kv:${key}`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  async set(key, value) {
    try {
      globalThis.localStorage?.setItem(`kv:${key}`, JSON.stringify(value));
    } catch { /* tryb prywatny */ }
  },
  async del(key) {
    try {
      globalThis.localStorage?.removeItem(`kv:${key}`);
    } catch { /* tryb prywatny */ }
  },
};
export const queueStore = createMemoryQueueStore();
export const outboxStore = createMemoryOutboxStore();
export const proofStore = createMemoryProofStore();
