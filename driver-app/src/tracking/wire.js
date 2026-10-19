// Format punktu na drucie — zgodny z normalizePoints serwera (server/lib/positionUpdate.js), bez pola `id` z kolejki.
export const toWire = (p) => ({
  lat: p.lat,
  lng: p.lng,
  accuracy: p.accuracy ?? null,
  speed: p.speed ?? null,
  heading: p.heading ?? null,
  ts: p.ts,
});
