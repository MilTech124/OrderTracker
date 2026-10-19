// Magazyny na expo-sqlite: kolejka pozycji GPS, outbox odhaczeń i kv. Zapisy są atomowe, więc to samo
// działa z interfejsu i z zadania w tle (osobny kontekst JS na Androidzie po ubiciu aplikacji).
// Dostarczenie pozycji „co najmniej raz” jest bezpieczne: serwer odrzuca duplikaty i starsze (stale).

import * as SQLite from 'expo-sqlite';

let dbPromise = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('order-tracker-driver.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS positions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          route_id TEXT NOT NULL,
          lat REAL NOT NULL, lng REAL NOT NULL,
          accuracy REAL, speed REAL, heading REAL,
          ts INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS positions_route ON positions (route_id, id);
        CREATE TABLE IF NOT EXISTS outbox (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          route_id TEXT NOT NULL,
          stop_index INTEGER NOT NULL,
          desired_done INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS outbox_route ON outbox (route_id, id);
        CREATE TABLE IF NOT EXISTS proofs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          route_id TEXT NOT NULL,
          stop_index INTEGER NOT NULL,
          kind TEXT NOT NULL,
          upload_id TEXT,
          payload TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS proofs_route ON proofs (route_id, id);
        CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
      `);
      return db;
    })().catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

export function createSqliteKv() {
  return {
    async get(key) {
      const db = await getDb();
      const row = await db.getFirstAsync('SELECT value FROM kv WHERE key = ?', [key]);
      if (!row) return null;
      try {
        return JSON.parse(row.value);
      } catch {
        return null;
      }
    },
    async set(key, value) {
      const db = await getDb();
      await db.runAsync('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)', [key, JSON.stringify(value)]);
    },
    async del(key) {
      const db = await getDb();
      await db.runAsync('DELETE FROM kv WHERE key = ?', [key]);
    },
  };
}

const toPoint = (r) => ({
  id: r.id, lat: r.lat, lng: r.lng, accuracy: r.accuracy, speed: r.speed, heading: r.heading, ts: r.ts,
});

export function createSqliteQueueStore() {
  return {
    async append(routeId, p) {
      const db = await getDb();
      const res = await db.runAsync(
        'INSERT INTO positions (route_id, lat, lng, accuracy, speed, heading, ts) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [routeId, p.lat, p.lng, p.accuracy ?? null, p.speed ?? null, p.heading ?? null, p.ts],
      );
      return res.lastInsertRowId;
    },
    async peek(routeId, n) {
      const db = await getDb();
      const rows = await db.getAllAsync('SELECT * FROM positions WHERE route_id = ? ORDER BY id LIMIT ?', [routeId, n]);
      return rows.map(toPoint);
    },
    async ack(routeId, upToId) {
      const db = await getDb();
      await db.runAsync('DELETE FROM positions WHERE route_id = ? AND id <= ?', [routeId, upToId]);
    },
    async count(routeId) {
      const db = await getDb();
      const row = await db.getFirstAsync('SELECT COUNT(*) AS n FROM positions WHERE route_id = ?', [routeId]);
      return row?.n ?? 0;
    },
    async clear(routeId) {
      const db = await getDb();
      await db.runAsync('DELETE FROM positions WHERE route_id = ?', [routeId]);
    },
    async clearOthers(routeId) {
      const db = await getDb();
      await db.runAsync('DELETE FROM positions WHERE route_id <> ?', [routeId]);
    },
    async prune(routeId, { max, minTs }) {
      const db = await getDb();
      await db.runAsync('DELETE FROM positions WHERE route_id = ? AND ts < ?', [routeId, minTs]);
      await db.runAsync(
        `DELETE FROM positions WHERE route_id = ? AND id NOT IN (
           SELECT id FROM positions WHERE route_id = ? ORDER BY id DESC LIMIT ?)`,
        [routeId, routeId, max],
      );
    },
  };
}

const toEntry = (r) => ({ id: r.id, routeId: r.route_id, stopIndex: r.stop_index, desiredDone: !!r.desired_done });

export function createSqliteOutboxStore() {
  return {
    async put({ routeId, stopIndex, desiredDone }) {
      const db = await getDb();
      await db.withExclusiveTransactionAsync(async (txn) => {
        await txn.runAsync('DELETE FROM outbox WHERE route_id = ? AND stop_index = ?', [routeId, stopIndex]);
        await txn.runAsync(
          'INSERT INTO outbox (route_id, stop_index, desired_done) VALUES (?, ?, ?)',
          [routeId, stopIndex, desiredDone ? 1 : 0],
        );
      });
    },
    async list(routeId) {
      const db = await getDb();
      const rows = await db.getAllAsync('SELECT * FROM outbox WHERE route_id = ? ORDER BY id', [routeId]);
      return rows.map(toEntry);
    },
    async remove(id) {
      const db = await getDb();
      await db.runAsync('DELETE FROM outbox WHERE id = ?', [id]);
    },
    async clear(routeId) {
      const db = await getDb();
      await db.runAsync('DELETE FROM outbox WHERE route_id = ?', [routeId]);
    },
    async count(routeId) {
      const db = await getDb();
      const row = await db.getFirstAsync('SELECT COUNT(*) AS n FROM outbox WHERE route_id = ?', [routeId]);
      return row?.n ?? 0;
    },
  };
}

const toProof = (r) => ({
  id: r.id, routeId: r.route_id, stopIndex: r.stop_index, kind: r.kind, uploadId: r.upload_id, payload: JSON.parse(r.payload),
});

// Kolejka dowodów dostawy; zob. createMemoryProofStore (ten sam kontrakt).
export function createSqliteProofStore() {
  return {
    async put(entry) {
      const db = await getDb();
      let id = null;
      await db.withExclusiveTransactionAsync(async (txn) => {
        if (entry.kind === 'signature') {
          await txn.runAsync(
            'DELETE FROM proofs WHERE route_id = ? AND stop_index = ? AND kind = ?',
            [entry.routeId, entry.stopIndex, 'signature'],
          );
        }
        const res = await txn.runAsync(
          'INSERT INTO proofs (route_id, stop_index, kind, upload_id, payload) VALUES (?, ?, ?, ?, ?)',
          [entry.routeId, entry.stopIndex, entry.kind, entry.uploadId ?? null, JSON.stringify(entry.payload)],
        );
        id = res.lastInsertRowId;
      });
      return id;
    },
    async get(id) {
      const db = await getDb();
      const row = await db.getFirstAsync('SELECT * FROM proofs WHERE id = ?', [id]);
      return row ? toProof(row) : null;
    },
    async list(routeId) {
      const db = await getDb();
      const rows = await db.getAllAsync('SELECT * FROM proofs WHERE route_id = ? ORDER BY id', [routeId]);
      return rows.map(toProof);
    },
    async remove(id) {
      const db = await getDb();
      await db.runAsync('DELETE FROM proofs WHERE id = ?', [id]);
    },
    async clear(routeId) {
      const db = await getDb();
      await db.runAsync('DELETE FROM proofs WHERE route_id = ?', [routeId]);
    },
    async count(routeId) {
      const db = await getDb();
      const row = await db.getFirstAsync('SELECT COUNT(*) AS n FROM proofs WHERE route_id = ?', [routeId]);
      return row?.n ?? 0;
    },
  };
}
