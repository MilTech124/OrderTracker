// Składanie śledzenia z prawdziwych zależności (SQLite, API). Jedna instancja na kontekst JS — korzystają z niej
// zadanie w tle (locationTask) i interfejs (trackingService). Logika jest w modułach testowanych pod node.
import { kv, queueStore } from '../storage/index';
import { sendPositions } from '../api/driver.js';
import { PositionQueue } from './positionQueue.js';
import { createSessionStore } from './trackingSession.js';
import { createFlusher } from './sender.js';
import { createEngine } from './engine.js';
import { stopLocationUpdates } from './locationTask';

export const sessions = createSessionStore(kv);
export const queue = new PositionQueue(queueStore);

const onStop = async () => {
  try {
    await stopLocationUpdates();
  } catch {
    // usługa mogła być już zatrzymana
  }
};

export const flusher = createFlusher({ queue, sessions, send: sendPositions, onStop });
export const engine = createEngine({ sessions, queue, flusher, onStop });
