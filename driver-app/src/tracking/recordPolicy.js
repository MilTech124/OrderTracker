// Źródło: client/src/lib/tracking/recordPolicy.js — kopia dla aplikacji natywnej; zmiany w PWA odzwierciedlaj tutaj.
// Kiedy zapisać kolejną pozycję GPS do wysłania. Cel: gładki ślad bez zalewania serwera
// (wcześniej w ruchu wysyłka szła niemal co sekundę) i bez oszczędzania na dokładności.

import { haversineMeters } from '../lib/geo.js';

export const POLICY = {
  maxAccuracyM: 100, // gorsze fixy odrzucamy (miasto/budynki potrafią dać ±500 m)
  movingSpeedMps: 1, // powyżej ≈ 3,6 km/h uznajemy, że pojazd się porusza
  movingIntervalMs: 15_000, // w ruchu: co najmniej co 15 s ...
  movingDistanceM: 30, // ... albo po przesunięciu o 30 m
  stationaryIntervalMs: 60_000, // na postoju: „puls” raz na minutę
};

// last — ostatnia ZAPISANA pozycja {lat,lng,ts}, fix — {lat,lng,ts,speed,accuracy}.
// Zwraca true, gdy pozycję warto dodać do kolejki.
export function shouldRecord(last, fix, policy = POLICY) {
  if (Number.isFinite(fix.accuracy) && fix.accuracy > policy.maxAccuracyM) return false;
  if (!last) return true;
  const dt = fix.ts - last.ts;
  if (dt <= 0) return false;
  const distance = haversineMeters(last, fix);
  const speed = Number.isFinite(fix.speed) ? fix.speed : distance / (dt / 1000);
  if (speed >= policy.movingSpeedMps) {
    return dt >= policy.movingIntervalMs || distance >= policy.movingDistanceM;
  }
  return dt >= policy.stationaryIntervalMs;
}

// Odstęp między kolejnymi próbami wysyłki po błędzie: 2 s, 4 s, 8 s ... max 60 s.
export function backoffMs(attempt) {
  return Math.min(60_000, 2000 * 2 ** Math.max(0, attempt - 1));
}
