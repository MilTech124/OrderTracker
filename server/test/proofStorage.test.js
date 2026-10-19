const test = require('node:test');
const assert = require('node:assert/strict');
const { setBlobClient, putPhoto, getPhoto, deletePhotos } = require('../lib/blobStore');
const { purgeOldProof, proofPurgeFilter, proofPathnames, PROOF_RETENTION_DAYS } = require('../lib/retention');

const NOW = Date.parse('2026-10-17T10:00:00Z');

function fakeBlob() {
  const files = new Map();
  const calls = { put: [], del: [] };
  return {
    files,
    calls,
    async put(pathname, body, options) {
      calls.put.push({ pathname, options });
      files.set(pathname, body);
      return { pathname };
    },
    async get(pathname, options) {
      calls.get = { pathname, options };
      if (!files.has(pathname)) return null;
      return { statusCode: 200, stream: 'STREAM', blob: { contentType: 'image/jpeg', size: files.get(pathname).length } };
    },
    async del(list) {
      calls.del.push(list);
      list.forEach((p) => files.delete(p));
    },
  };
}

test('putPhoto zapisuje PRYWATNIE, z nadpisaniem (ponowienie o tym samym id nie tworzy duplikatu)', async () => {
  const blob = fakeBlob();
  setBlobClient(blob);
  await putPhoto('c/r/0/u1.jpg', Buffer.from([1, 2, 3]));
  assert.equal(blob.calls.put[0].options.access, 'private');
  assert.equal(blob.calls.put[0].options.allowOverwrite, true);
  assert.equal(blob.calls.put[0].options.addRandomSuffix, false);
  setBlobClient(null);
});

test('getPhoto: zwraca strumień i typ, a brak pliku to null', async () => {
  const blob = fakeBlob();
  setBlobClient(blob);
  await putPhoto('c/r/0/u1.jpg', Buffer.from([1, 2, 3]));
  const file = await getPhoto('c/r/0/u1.jpg');
  assert.equal(file.contentType, 'image/jpeg');
  assert.equal(file.stream, 'STREAM');
  assert.equal(blob.calls.get.options.access, 'private');
  assert.equal(await getPhoto('c/r/0/nie-ma.jpg'), null);
  setBlobClient(null);
});

test('bez tokena i bez klienta magazyn zgłasza 503 STORAGE_NOT_CONFIGURED', async () => {
  const saved = process.env.BLOB_READ_WRITE_TOKEN;
  delete process.env.BLOB_READ_WRITE_TOKEN;
  setBlobClient(null);
  await assert.rejects(() => putPhoto('a.jpg', Buffer.from([1])), (e) => e.status === 503 && e.code === 'STORAGE_NOT_CONFIGURED');
  await deletePhotos(['a.jpg']); // usuwanie nie rzuca
  if (saved !== undefined) process.env.BLOB_READ_WRITE_TOKEN = saved;
});

test('deletePhotos: błąd magazynu nie psuje wywołania', async () => {
  setBlobClient({ async del() { throw new Error('sieć'); } });
  await deletePhotos(['a.jpg']);
  setBlobClient(null);
});

test('proofPurgeFilter i proofPathnames: tylko zamknięte trasy po terminie, ścieżki ze wszystkich przystanków', () => {
  const cutoff = new Date(NOW - PROOF_RETENTION_DAYS * 86_400_000);
  const f = proofPurgeFilter(cutoff);
  assert.deepEqual(f.status.$in, ['zakonczona', 'anulowana']);
  assert.equal(f.$and.length, 2);
  const routes = [
    { stops: [{ proof: { photos: [{ pathname: 'a' }, { pathname: 'b' }] } }, { proof: {} }, {}] },
    { stops: [{ proof: { photos: [{ pathname: 'c' }] } }] },
  ];
  assert.deepEqual(proofPathnames(routes), ['a', 'b', 'c']);
});

test('purgeOldProof: usuwa pliki, potem czyści proof; błąd usuwania plików zostawia dane (ponowienie później)', async () => {
  const removed = [];
  const updates = [];
  const model = {
    collection: { name: 'routes_test_ok' },
    find: () => ({ select: () => ({ limit: () => ({ lean: async () => [{ _id: 'r1', stops: [{ proof: { photos: [{ pathname: 'p1' }] } }] }] }) }) }),
    updateMany: async (filter, update) => { updates.push({ filter, update }); return { modifiedCount: 1 }; },
  };
  const n = await purgeOldProof(model, { now: NOW, force: true, deleteFiles: async (l) => removed.push(...l) });
  assert.equal(n, 1);
  assert.deepEqual(removed, ['p1']);
  assert.deepEqual(updates[0].update, { $unset: { 'stops.$[].proof': '' } });

  const failing = { ...model, collection: { name: 'routes_test_fail' }, updateMany: async () => { throw new Error('nie powinno dojść'); } };
  await assert.rejects(() => purgeOldProof(failing, { now: NOW, force: true, deleteFiles: async () => { throw new Error('blob'); } }));
});

test('purgeOldProof: ogranicza się do raz na godzinę na kolekcję', async () => {
  const model = {
    collection: { name: 'routes_test_throttle' },
    find: () => ({ select: () => ({ limit: () => ({ lean: async () => [] }) }) }),
  };
  assert.equal(await purgeOldProof(model, { now: NOW, force: true, deleteFiles: async () => {} }), 0);
  assert.equal(await purgeOldProof(model, { now: NOW + 1000, deleteFiles: async () => {} }), null);
});
