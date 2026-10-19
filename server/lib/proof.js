// Dowód dostawy przy przystanku: zdjęcia (pliki w Vercel Blob, w bazie tylko metadane) i podpis klienta
// (obrysy w bazie, bez obrazu). Moduł jest czysty — nie dotyka bazy ani sieci — żeby dało się go testować.
//
// Podpis trzymamy jako listę obrysów [[ [x,y], ... ], ...] w polu o znanych wymiarach, a nie jako SVG/obraz:
// panel rysuje go sam, więc cudzy kod nie trafia do strony (brak XSS), a dokument zostaje mały.

const MAX_PHOTOS = 3;
const MAX_PHOTO_BYTES = 4_000_000; // funkcje Vercela przyjmują ok. 4,5 MB; aplikacja wysyła ~0,3–1 MB
const MAX_STROKES = 60;
const MAX_POINTS = 4000; // suma punktów we wszystkich obrysach
const MIN_SIDE = 100;
const MAX_SIDE = 2000;
const MAX_SIGNER_NAME = 80;
const UPLOAD_ID_RE = /^[A-Za-z0-9-]{8,64}$/;

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const round1 = (v) => Math.round(v * 10) / 10;

/** Identyfikator wysyłki generowany przez aplikację (uuid); trafia do ścieżki pliku, więc tylko bezpieczne znaki. */
function isValidUploadId(id) {
  return typeof id === 'string' && UPLOAD_ID_RE.test(id);
}

/** Sygnatura JPEG (FF D8 FF) — serwer nie ufa nagłówkowi Content-Type. */
function isJpeg(buffer) {
  return Buffer.isBuffer(buffer) && buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
}

/** Ścieżka pliku w magazynie: oddzielnie dla firmy, trasy i przystanku; deterministyczna (idempotencja ponowień). */
function photoPathname(companyId, routeId, stopIndex, uploadId) {
  return `${companyId || 'none'}/${routeId}/${stopIndex}/${uploadId}.jpg`;
}

/** Czas zrobienia zdjęcia z urządzenia, jeśli wiarygodny; w przeciwnym razie czas serwera. */
function parseTakenAt(value, now = Date.now()) {
  const ms = value ? new Date(value).getTime() : NaN;
  if (!Number.isFinite(ms) || ms > now + 5 * 60_000 || ms < now - 7 * 86_400_000) return new Date(now);
  return new Date(ms);
}

/**
 * Waliduje i normalizuje podpis z aplikacji.
 * @returns {{ ok: true, value: object } | { ok: false, error: string }}
 */
function sanitizeSignature(body, now = Date.now()) {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Brak podpisu' };
  const { width, height, strokes } = body;
  if (!isNum(width) || !isNum(height) || width < MIN_SIDE || width > MAX_SIDE || height < MIN_SIDE || height > MAX_SIDE) {
    return { ok: false, error: 'Nieprawidłowe wymiary pola podpisu' };
  }
  if (!Array.isArray(strokes) || strokes.length === 0) return { ok: false, error: 'Podpis jest pusty' };
  if (strokes.length > MAX_STROKES) return { ok: false, error: 'Podpis ma zbyt wiele kresek' };

  let total = 0;
  const clean = [];
  for (const stroke of strokes) {
    if (!Array.isArray(stroke) || stroke.length === 0) continue;
    const points = [];
    for (const p of stroke) {
      if (!Array.isArray(p) || !isNum(p[0]) || !isNum(p[1])) return { ok: false, error: 'Nieprawidłowe punkty podpisu' };
      if (p[0] < 0 || p[0] > width || p[1] < 0 || p[1] > height) return { ok: false, error: 'Podpis wychodzi poza pole' };
      points.push([round1(p[0]), round1(p[1])]);
    }
    total += points.length;
    if (total > MAX_POINTS) return { ok: false, error: 'Podpis jest zbyt szczegółowy' };
    clean.push(points);
  }
  if (!clean.length) return { ok: false, error: 'Podpis jest pusty' };

  const signerName = typeof body.signerName === 'string' ? body.signerName.trim().slice(0, MAX_SIGNER_NAME) : '';
  return {
    ok: true,
    value: { width: round1(width), height: round1(height), strokes: clean, signerName, signedAt: new Date(now) },
  };
}

/** Krótka postać (lista tras): bez obrysów podpisu — samo „jest/nie ma” i liczba zdjęć. */
function proofSummary(proof) {
  return {
    photos: (proof?.photos || []).length,
    // lista tras jest czytana bez obrysów (projekcja), więc o podpisie świadczy signedAt
    signed: !!(proof?.signature && (proof.signature.signedAt || (proof.signature.strokes || []).length)),
  };
}

/** Pełna postać (szczegóły trasy): zdjęcia bez ścieżek magazynu, podpis z obrysami. */
function serializeProof(proof) {
  const sig = proof?.signature;
  return {
    photos: (proof?.photos || []).map((p) => ({ id: p.id, takenAt: p.takenAt || null, size: p.size ?? null })),
    signature: sig && sig.strokes && sig.strokes.length
      ? { width: sig.width, height: sig.height, strokes: sig.strokes, signerName: sig.signerName || '', signedAt: sig.signedAt || null }
      : null,
  };
}

module.exports = {
  MAX_PHOTOS,
  MAX_PHOTO_BYTES,
  isValidUploadId,
  isJpeg,
  photoPathname,
  parseTakenAt,
  sanitizeSignature,
  proofSummary,
  serializeProof,
};
