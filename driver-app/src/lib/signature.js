// Podpis klienta jako obrysy (listy punktów w polu o znanych wymiarach) — zgodnie z server/lib/proof.js
// (sanitizeSignature). Czysta logika zbierania kresek z ekranu dotykowego; rysowanie robi SignaturePad.

export const MAX_POINTS = 3500; // serwer przyjmuje do 4000 punktów łącznie — zostawiamy zapas
export const MAX_STROKES = 50; // serwer: do 60
const MIN_STEP = 2; // piksele: mniejsze ruchy to drżenie palca, nie podpis

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const clamp = (v, max) => Math.min(Math.max(v, 0), max);

export const emptySignature = () => ({ strokes: [] });

export const pointCount = (strokes) => strokes.reduce((n, s) => n + s.length, 0);

/** Zaczyna nową kreskę (palec dotknął pola). Zwraca nowy stan; przy limicie kresek zwraca ten sam. */
export function startStroke(strokes, x, y, { width, height }) {
  if (strokes.length >= MAX_STROKES || pointCount(strokes) >= MAX_POINTS) return strokes;
  return [...strokes, [[clamp(x, width), clamp(y, height)]]];
}

/** Dodaje punkt do ostatniej kreski (ruch palca); pomija mikroruchy i przekroczenie limitu punktów. */
export function extendStroke(strokes, x, y, { width, height }) {
  if (!strokes.length || pointCount(strokes) >= MAX_POINTS) return strokes;
  const point = [clamp(x, width), clamp(y, height)];
  const last = strokes[strokes.length - 1];
  if (dist(last[last.length - 1], point) < MIN_STEP) return strokes;
  return [...strokes.slice(0, -1), [...last, point]];
}

/** Podpis jest „prawdziwy”, gdy ma choć jedną kreskę z ruchem (samo stuknięcie to plamka, nie podpis). */
export function hasSignature(strokes) {
  return strokes.some((s) => s.length >= 2);
}

/** Ładunek dla PUT …/signature. Kreski z jednym punktem (stuknięcia) odpadają. */
export function toSignaturePayload(strokes, { width, height }, signerName = '') {
  return {
    width: Math.round(width),
    height: Math.round(height),
    strokes: strokes.filter((s) => s.length >= 2),
    signerName: String(signerName || '').trim().slice(0, 80),
  };
}

/** Ścieżka SVG ('M x y L x y …') jednej kreski do narysowania. */
export function strokePath(stroke) {
  return stroke.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
}
