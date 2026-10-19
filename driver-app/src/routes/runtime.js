// Składanie warstwy tras z prawdziwych zależności (SQLite, API).
import * as Crypto from 'expo-crypto';
import { kv, outboxStore, proofStore } from '../storage/index';
import { fetchRoute, toggleStopComplete } from '../api/driver.js';
import { saveSignature, uploadPhoto } from '../api/proof.js';
import { removeFile } from '../proof/files';
import { createOutbox } from './outbox.js';
import { createProofQueue } from './proofQueue.js';
import { createRouteCache } from './routeCache.js';

export const outbox = createOutbox({ store: outboxStore, api: { fetchRoute, toggleStopComplete } });
export const routeCache = createRouteCache(kv);

// Dowody dostawy (zdjęcia, podpis) czekające na wysyłkę — zob. proofQueue.js.
export const proofQueue = createProofQueue({ store: proofStore, api: { uploadPhoto, saveSignature }, files: { remove: removeFile }, newId: () => Crypto.randomUUID() });
