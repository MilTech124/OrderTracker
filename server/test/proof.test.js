const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MAX_PHOTOS, isValidUploadId, isJpeg, photoPathname, parseTakenAt, sanitizeSignature, proofSummary, serializeProof,
} = require('../lib/proof');
const { carryStopProgress } = require('../lib/routeEdit');

const NOW = Date.parse('2026-10-17T10:00:00Z');
const line = (n) => Array.from({ length: n }, (_, i) => [10 + i, 20 + i]);
const sig = (over = {}) => ({ width: 600, height: 240, strokes: [line(5)], signerName: '  Jan Kowalski ', ...over });

test('isValidUploadId: tylko bezpieczne znaki (trafia do ścieżki pliku)', () => {
  assert.equal(isValidUploadId('3f2b8c1e-aaaa-4bbb-8ccc-123456789abc'), true);
  assert.equal(isValidUploadId('../etc/passwd'), false);
  assert.equal(isValidUploadId('a/b'), false);
  assert.equal(isValidUploadId('short'), false);
  assert.equal(isValidUploadId(undefined), false);
});

test('isJpeg: sprawdza sygnaturę, nie nagłówek', () => {
  assert.equal(isJpeg(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00])), true);
  assert.equal(isJpeg(Buffer.from('GIF89a....')), false);
  assert.equal(isJpeg(Buffer.alloc(0)), false);
  assert.equal(isJpeg('nie bufor'), false);
});

test('photoPathname: osobno dla firmy, trasy i przystanku, deterministyczna', () => {
  assert.equal(photoPathname('c1', 'r1', 2, 'uuid-1234'), 'c1/r1/2/uuid-1234.jpg');
  assert.equal(photoPathname(null, 'r1', 0, 'uuid-1234'), 'none/r1/0/uuid-1234.jpg');
});

test('parseTakenAt: czas z urządzenia tylko gdy wiarygodny', () => {
  assert.equal(parseTakenAt('2026-10-17T09:59:00Z', NOW).toISOString(), '2026-10-17T09:59:00.000Z');
  assert.equal(parseTakenAt('2027-01-01T00:00:00Z', NOW).getTime(), NOW, 'z przyszłości → czas serwera');
  assert.equal(parseTakenAt('2020-01-01T00:00:00Z', NOW).getTime(), NOW, 'zbyt stare → czas serwera');
  assert.equal(parseTakenAt('bzdura', NOW).getTime(), NOW);
});

test('sanitizeSignature: poprawny podpis jest normalizowany (zaokrąglenie, przycięcie imienia)', () => {
  const r = sanitizeSignature(sig({ strokes: [[[10.04, 20.06], [30, 40]]] }), NOW);
  assert.equal(r.ok, true);
  assert.deepEqual(r.value.strokes, [[[10, 20.1], [30, 40]]]);
  assert.equal(r.value.signerName, 'Jan Kowalski');
  assert.equal(r.value.signedAt.getTime(), NOW);
});

test('sanitizeSignature: odrzuca puste, zbyt duże i wychodzące poza pole', () => {
  assert.equal(sanitizeSignature(null).ok, false);
  assert.equal(sanitizeSignature(sig({ strokes: [] })).ok, false);
  assert.equal(sanitizeSignature(sig({ strokes: [[]] })).ok, false);
  assert.equal(sanitizeSignature(sig({ width: 50 })).ok, false);
  assert.equal(sanitizeSignature(sig({ width: 'x' })).ok, false);
  assert.equal(sanitizeSignature(sig({ strokes: [[[700, 10]]] })).ok, false, 'x poza polem');
  assert.equal(sanitizeSignature(sig({ strokes: [[['a', 1]]] })).ok, false);
  assert.equal(sanitizeSignature(sig({ strokes: Array.from({ length: 61 }, () => line(2)) })).ok, false, 'za dużo kresek');
  assert.equal(sanitizeSignature(sig({ strokes: [line(2500), line(2500)] })).ok, false, 'za dużo punktów');
});

test('sanitizeSignature: imię przycięte do 80 znaków; brak imienia to pusty napis', () => {
  assert.equal(sanitizeSignature(sig({ signerName: 'x'.repeat(200) }), NOW).value.signerName.length, 80);
  assert.equal(sanitizeSignature(sig({ signerName: undefined }), NOW).value.signerName, '');
});

test('proofSummary / serializeProof: lista bez obrysów, szczegóły bez ścieżek magazynu', () => {
  const proof = {
    photos: [{ id: 'u1', pathname: 'c/r/0/u1.jpg', takenAt: new Date(NOW), size: 1000 }],
    signature: { width: 600, height: 240, strokes: [line(3)], signerName: 'Jan', signedAt: new Date(NOW) },
  };
  assert.deepEqual(proofSummary(proof), { photos: 1, signed: true });
  assert.deepEqual(proofSummary(undefined), { photos: 0, signed: false });
  const full = serializeProof(proof);
  assert.equal(full.photos[0].pathname, undefined, 'ścieżka magazynu nie wycieka');
  assert.equal(full.signature.strokes.length, 1);
  assert.equal(serializeProof({}).signature, null);
  assert.ok(MAX_PHOTOS >= 1);
});

test('carryStopProgress: dowód dostawy przechodzi razem z przystankiem przy edycji trasy', () => {
  const proof = { photos: [{ id: 'u1' }], signature: null };
  const previous = [{ orderId: 'a', completedAt: new Date(NOW), proof }, { orderId: 'b' }];
  const snapshot = [{ orderId: 'b' }, { orderId: 'a' }];
  carryStopProgress(previous, snapshot);
  assert.equal(snapshot[1].proof, proof);
  assert.equal(snapshot[0].proof, undefined);
});
