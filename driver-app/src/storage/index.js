// Magazyny produkcyjne (SQLite). W przeglądarce (podgląd układu) używa się index.web.js.
import { createSqliteKv, createSqliteOutboxStore, createSqliteProofStore, createSqliteQueueStore } from './sqliteStores.js';

export const kv = createSqliteKv();
export const queueStore = createSqliteQueueStore();
export const outboxStore = createSqliteOutboxStore();
export const proofStore = createSqliteProofStore();
