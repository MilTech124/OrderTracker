// Retencja danych lokalizacji: ślad GPS, pozycja bieżąca i pozostała droga tras zakończonych
// lub anulowanych są czyszczone po GPS_RETENTION_DAYS (domyślnie 30). Plan trasy, dystans
// przebyty i przystanki zostają — to dane biznesowe, a nie ślad przemieszczania się kierowcy.
//
// Vercel (serverless) nie ma procesu w tle, więc czyszczenie jest „oportunistyczne”: wołane
// z listy tras (najwyżej raz na godzinę na kolekcję i instancję) oraz — opcjonalnie — z crona.

const GPS_RETENTION_DAYS = (() => {
  const n = Number(process.env.GPS_RETENTION_DAYS);
  return Number.isFinite(n) && n >= 1 ? n : 30;
})();

const PURGE_INTERVAL_MS = 3_600_000;
const lastPurge = new Map(); // nazwa kolekcji → czas ostatniego czyszczenia

function purgeFilter(cutoff) {
  return {
    status: { $in: ['zakonczona', 'anulowana'] },
    $and: [
      // data zakończenia (nowe trasy) albo ostatnia modyfikacja (trasy sprzed finishedAt)
      { $or: [{ finishedAt: { $lt: cutoff } }, { finishedAt: null, updatedAt: { $lt: cutoff } }] },
      {
        $or: [
          { 'track.0': { $exists: true } },
          { 'currentLocation.lat': { $ne: null } },
          { 'remainingRouteCoordinates.0': { $exists: true } },
        ],
      },
    ],
  };
}

const purgeUpdate = () => ({
  $set: {
    track: [],
    remainingRouteCoordinates: [],
    remainingLegs: [],
    remainingReturnLeg: null,
    remainingDistanceMeters: null,
    remainingDurationSec: null,
    currentLocation: {
      lat: null, lng: null, heading: null, speed: null, accuracy: null, recordedAt: null, receivedAt: null, source: null,
    },
    lastPositionAt: null,
  },
});

// Czyści dane lokalizacji starych tras w kolekcji firmy. Zwraca liczbę zmienionych dokumentów
// albo null, gdy czyszczenie zostało pominięte (niedawno wykonane).
async function purgeOldTracking(RouteModel, { now = Date.now(), force = false } = {}) {
  const key = RouteModel.collection?.name || 'routes';
  if (!force && now - (lastPurge.get(key) || 0) < PURGE_INTERVAL_MS) return null;
  lastPurge.set(key, now);
  const cutoff = new Date(now - GPS_RETENTION_DAYS * 86_400_000);
  const result = await RouteModel.updateMany(purgeFilter(cutoff), purgeUpdate(), { timestamps: false });
  return result.modifiedCount ?? 0;
}

// ── Dowód dostawy (zdjęcia w Blob + podpis) ──────────────────────────────────────────────────────
// Zdjęcia i podpisy klientów to dane osobowe: po PROOF_RETENTION_DAYS (domyślnie 90) od zakończenia/anulowania trasy
// usuwamy pliki z magazynu i czyścimy pole `proof` przystanków. Reszta przystanku (adres, odhaczenie) zostaje.

const PROOF_RETENTION_DAYS = (() => {
  const n = Number(process.env.PROOF_RETENTION_DAYS);
  return Number.isFinite(n) && n >= 1 ? n : 90;
})();

const PROOF_BATCH = 25; // tras na jedno czyszczenie (kolejne porcje przy następnych wywołaniach)
const lastProofPurge = new Map();

function proofPurgeFilter(cutoff) {
  return {
    status: { $in: ['zakonczona', 'anulowana'] },
    $and: [
      { $or: [{ finishedAt: { $lt: cutoff } }, { finishedAt: null, updatedAt: { $lt: cutoff } }] },
      { $or: [{ 'stops.proof.photos.0': { $exists: true } }, { 'stops.proof.signature.signedAt': { $exists: true } }] },
    ],
  };
}

// Ścieżki plików ze wszystkich przystanków tras (zwykłe obiekty).
function proofPathnames(routes) {
  const out = [];
  for (const r of routes) {
    for (const s of r.stops || []) {
      for (const p of s.proof?.photos || []) if (p.pathname) out.push(p.pathname);
    }
  }
  return out;
}

// Usuwa stare dowody w kolekcji firmy. deleteFiles — funkcja usuwająca pliki (domyślnie Vercel Blob); w razie błędu
// usuwania plików wpisy w bazie ZOSTAJĄ, żeby następne czyszczenie spróbowało ponownie.
async function purgeOldProof(RouteModel, { now = Date.now(), force = false, deleteFiles } = {}) {
  const key = RouteModel.collection?.name || 'routes';
  if (!force && now - (lastProofPurge.get(key) || 0) < PURGE_INTERVAL_MS) return null;
  lastProofPurge.set(key, now);
  const remove = deleteFiles || require('./blobStore').deletePhotos;
  const cutoff = new Date(now - PROOF_RETENTION_DAYS * 86_400_000);
  const routes = await RouteModel.find(proofPurgeFilter(cutoff)).select('stops.proof').limit(PROOF_BATCH).lean();
  if (!routes.length) return 0;
  await remove(proofPathnames(routes));
  const result = await RouteModel.updateMany(
    { _id: { $in: routes.map((r) => r._id) } },
    { $unset: { 'stops.$[].proof': '' } },
    { timestamps: false }
  );
  return result.modifiedCount ?? 0;
}

module.exports = {
  GPS_RETENTION_DAYS, purgeOldTracking, purgeFilter, purgeUpdate,
  PROOF_RETENTION_DAYS, purgeOldProof, proofPurgeFilter, proofPathnames,
};
