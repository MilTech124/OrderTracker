// Dzieli ślad GPS na odcinki ciągłe. Gdy odstęp czasu między punktami jest większy niż gapMs
// (np. aplikacja była w tle albo zabrakło zasięgu), ślad się przerywa — mapa nie rysuje wtedy
// linii „na skróty” przez miejsce, w którym nie mamy danych. Przerwy zwracamy osobno, żeby
// można je było narysować przerywaną, bladą linią.

const DEFAULT_GAP_MS = 120_000;

/**
 * track: [{lat, lng, ts}] → { segments: [[ [lat,lng], ... ], ...], gaps: [[ [lat,lng], [lat,lng] ], ...] }
 */
export function trackSegments(track, gapMs = DEFAULT_GAP_MS) {
  const segments = [];
  const gaps = [];
  let current = [];
  let prev = null;

  for (const p of track || []) {
    if (!p || p.lat == null || p.lng == null) continue;
    const ts = p.ts ? new Date(p.ts).getTime() : NaN;
    if (prev && Number.isFinite(ts) && Number.isFinite(prev.ts) && ts - prev.ts > gapMs) {
      if (current.length) segments.push(current);
      gaps.push([[prev.lat, prev.lng], [p.lat, p.lng]]);
      current = [];
    }
    current.push([p.lat, p.lng]);
    prev = { lat: p.lat, lng: p.lng, ts };
  }
  if (current.length) segments.push(current);
  return { segments, gaps };
}

/** Styl linii przerwy w śladzie: blada, przerywana. */
export const GAP_STYLE = { color: '#2f6fde', weight: 3, opacity: 0.45, dashArray: '4 8', lineCap: 'round' };
