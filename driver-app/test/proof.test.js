import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  emptySignature, startStroke, extendStroke, hasSignature, toSignaturePayload, strokePath, pointCount, MAX_POINTS, MAX_STROKES,
} from '../src/lib/signature.js';
import { createProofQueue } from '../src/routes/proofQueue.js';
import { createMemoryProofStore } from '../src/storage/memoryStores.js';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const { sanitizeSignature, isValidUploadId } = require(path.join(here, '../../server/lib/proof.js'));

const err = (status, code = null) => Object.assign(new Error(`HTTP ${status}`), { status, code });
const AREA = { width: 600, height: 240 };

// ── podpis ───────────────────────────────────────────────────────────────────

test('podpis: kreska z ruchem tak, samo stuknięcie nie jest podpisem, mikroruchy są pomijane', () => {
  let strokes = emptySignature().strokes;
  strokes = startStroke(strokes, 10, 10, AREA);
  assert.equal(hasSignature(strokes), false, 'jeden punkt to plamka');
  strokes = extendStroke(strokes, 10.5, 10.5, AREA);
  assert.equal(pointCount(strokes), 1, 'ruch < 2 px pominięty');
  strokes = extendStroke(strokes, 40, 30, AREA);
  assert.equal(hasSignature(strokes), true);
  assert.equal(strokePath(strokes[0]), 'M10.0 10.0 L40.0 30.0');
});

test('podpis: współrzędne są przycinane do pola, limity punktów i kresek chronią serwer', () => {
  let strokes = startStroke([], -50, 999, AREA);
  assert.deepEqual(strokes[0][0], [0, 240]);
  for (let i = 0; i < MAX_STROKES + 5; i += 1) strokes = startStroke(strokes, 5, 5, AREA);
  assert.equal(strokes.length, MAX_STROKES);
  const big = [Array.from({ length: MAX_POINTS }, (_, i) => [i % 500, 10])];
  assert.equal(extendStroke(big, 100, 100, AREA), big, 'powyżej limitu punktów nic nie dodajemy');
});

test('ładunek podpisu z aplikacji przechodzi walidację PRAWDZIWEGO serwera', () => {
  let strokes = startStroke([], 20, 20, AREA);
  for (let i = 1; i < 40; i += 1) strokes = extendStroke(strokes, 20 + i * 5, 20 + (i % 7) * 9, AREA);
  strokes = startStroke(strokes, 300, 100, AREA); // stuknięcie: odpada
  const payload = toSignaturePayload(strokes, AREA, '  Jan Kowalski  ');
  assert.equal(payload.strokes.length, 1);
  const checked = sanitizeSignature(payload);
  assert.equal(checked.ok, true, checked.error);
  assert.equal(checked.value.signerName, 'Jan Kowalski');
});

// ── kolejka dowodów ──────────────────────────────────────────────────────────

function setup() {
  const store = createMemoryProofStore();
  const calls = { photo: [], signature: [], removed: [] };
  const behavior = { fail: null, loseResponse: false };
  const serverIds = new Set(); // zdjęcia, które „dotarły” na serwer (idempotencja po uploadId)
  let n = 0;
  const queue = createProofQueue({
    store,
    newId: () => `upload-${(n += 1)}`,
    api: {
      async uploadPhoto(entry) {
        calls.photo.push(entry.uploadId);
        if (behavior.fail) throw behavior.fail;
        serverIds.add(entry.uploadId);
        if (behavior.loseResponse) { behavior.loseResponse = false; throw err(null); }
        return { ok: true };
      },
      async saveSignature(entry) {
        calls.signature.push(entry.payload);
        if (behavior.fail) throw behavior.fail;
        return { ok: true };
      },
    },
    files: { async remove(uri) { calls.removed.push(uri); } },
  });
  return { queue, store, calls, behavior, serverIds };
}

test('kolejka: zdjęcia i podpis idą po kolei, pliki są sprzątane po wysłaniu', async () => {
  const s = setup();
  await s.queue.addPhoto('r1', 0, { fileUri: 'file:///a.jpg' });
  await s.queue.setSignature('r1', 0, { width: 600, height: 240, strokes: [[[1, 1], [5, 5]]], signerName: '' });
  await s.queue.addPhoto('r1', 1, { fileUri: 'file:///b.jpg' });
  const res = await s.queue.flush('r1');
  assert.equal(res.sent, 3);
  assert.equal(res.remaining, 0);
  assert.deepEqual(s.calls.photo, ['upload-1', 'upload-2']);
  assert.deepEqual(s.calls.removed.sort(), ['file:///a.jpg', 'file:///b.jpg']);
});

test('kolejka: domyślne id wysyłki jest bezpieczne dla serwera (trafia do ścieżki pliku)', async () => {
  const real = createProofQueue({ store: createMemoryProofStore(), api: {}, files: {} });
  const uploadId = await real.addPhoto('r1', 0, { fileUri: 'x' });
  assert.equal(isValidUploadId(uploadId), true);
});

test('kolejka: brak sieci zostawia wpisy; utracona odpowiedź nie dubluje zdjęcia (to samo uploadId)', async () => {
  const s = setup();
  await s.queue.addPhoto('r1', 0, { fileUri: 'file:///a.jpg' });
  s.behavior.fail = err(null);
  let res = await s.queue.flush('r1');
  assert.equal(res.offline, true);
  assert.equal(res.remaining, 1);
  assert.equal(s.calls.removed.length, 0, 'plik zostaje do czasu wysłania');

  s.behavior.fail = null;
  s.behavior.loseResponse = true; // serwer przyjął, odpowiedź zginęła
  res = await s.queue.flush('r1');
  assert.equal(res.remaining, 1);
  res = await s.queue.flush('r1');
  assert.equal(res.remaining, 0);
  assert.deepEqual(s.calls.photo, ['upload-1', 'upload-1', 'upload-1'], 'stale to samo id → serwer rozpozna duplikat');
  assert.equal(s.serverIds.size, 1);
});

test('kolejka: nowy podpis zastępuje poprzedni dla przystanku', async () => {
  const s = setup();
  await s.queue.setSignature('r1', 0, { strokes: [[[1, 1], [2, 2]]] });
  await s.queue.setSignature('r1', 0, { strokes: [[[9, 9], [8, 8]]] });
  await s.queue.setSignature('r1', 1, { strokes: [[[3, 3], [4, 4]]] });
  assert.equal(await s.queue.count('r1'), 2);
  await s.queue.flush('r1');
  assert.equal(s.calls.signature.length, 2);
  assert.deepEqual(s.calls.signature[0].strokes, [[[9, 9], [8, 8]]]);
});

test('kolejka: trasa zamknięta (404/409) czyści wpisy i pliki; PHOTO_LIMIT tylko odrzuca zdjęcie', async () => {
  let s = setup();
  await s.queue.addPhoto('r1', 0, { fileUri: 'file:///a.jpg' });
  await s.queue.addPhoto('r1', 0, { fileUri: 'file:///b.jpg' });
  s.behavior.fail = err(409, 'ROUTE_NOT_ACTIVE');
  let res = await s.queue.flush('r1');
  assert.equal(res.closed, true);
  assert.equal(res.remaining, 0);
  assert.deepEqual(s.calls.removed.sort(), ['file:///a.jpg', 'file:///b.jpg']);

  s = setup();
  await s.queue.addPhoto('r1', 0, { fileUri: 'file:///a.jpg' });
  await s.queue.setSignature('r1', 0, { strokes: [[[1, 1], [2, 2]]] });
  s.behavior.fail = err(409, 'PHOTO_LIMIT');
  res = await s.queue.flush('r1');
  assert.deepEqual(res.dropped.map((d) => d.reason), ['limit', 'limit']);
  assert.equal(res.closed, undefined, 'limit nie zamyka trasy');
  assert.equal(res.remaining, 0);
});

test('kolejka: 401 zatrzymuje (wpisy zostają), 400/413 odrzucają wpis, 500 zostawia do ponowienia', async () => {
  let s = setup();
  await s.queue.addPhoto('r1', 0, { fileUri: 'file:///a.jpg' });
  s.behavior.fail = err(401);
  let res = await s.queue.flush('r1');
  assert.equal(res.auth, true);
  assert.equal(res.remaining, 1);

  s = setup();
  await s.queue.addPhoto('r1', 0, { fileUri: 'file:///a.jpg' });
  s.behavior.fail = err(413);
  res = await s.queue.flush('r1');
  assert.deepEqual(res.dropped, [{ kind: 'photo', reason: 'too-large' }]);
  assert.equal(res.remaining, 0);

  s = setup();
  await s.queue.addPhoto('r1', 0, { fileUri: 'file:///a.jpg' });
  s.behavior.fail = err(500);
  res = await s.queue.flush('r1');
  assert.equal(res.offline, false);
  assert.equal(res.remaining, 1);
});

test('kolejka: anulowanie niewysłanego zdjęcia usuwa wpis i plik', async () => {
  const s = setup();
  await s.queue.addPhoto('r1', 0, { fileUri: 'file:///a.jpg' });
  const [entry] = await s.queue.pending('r1');
  await s.queue.cancelPhoto(entry.id);
  assert.equal(await s.queue.count('r1'), 0);
  assert.deepEqual(s.calls.removed, ['file:///a.jpg']);
});
