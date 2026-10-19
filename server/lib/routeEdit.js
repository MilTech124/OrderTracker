// Edycja przystanków trasy z zachowaniem postępu kierowcy.
//
// Przy zmianie listy przystanków (usunięcie, zmiana kolejności, dodanie) serwer buduje nowe
// snapshoty z zamówień. Wcześniej taki zapis kasował `completedAt` wszystkich przystanków —
// kierowca tracił odhaczenia w trakcie realizacji. Tu przenosimy `completedAt`, `arrivedAt` i `proof` na
// przystanki, które zostały w trasie (dopasowanie po `orderId`; przy duplikatach — po kolei).

const idOf = (stop) => (stop?.orderId ? stop.orderId.toString() : null);

// previous — dotychczasowe przystanki (zwykłe obiekty), snapshot — nowe przystanki w nowej kolejności.
// Zwraca ten sam `snapshot` z uzupełnionym postępem.
function carryStopProgress(previous, snapshot) {
  const pool = (previous || []).slice();
  snapshot.forEach((stop) => {
    const id = idOf(stop);
    if (!id) return;
    const at = pool.findIndex((p) => idOf(p) === id);
    if (at < 0) return;
    const [old] = pool.splice(at, 1);
    stop.completedAt = old.completedAt || null;
    stop.arrivedAt = old.arrivedAt || null;
    if (old.proof) stop.proof = old.proof; // dowód dostawy idzie razem z przystankiem
  });
  return snapshot;
}

// Zamówienia dodane do trasy (są w nowej liście, nie było ich w poprzedniej).
function addedOrderIds(previous, snapshot) {
  const before = new Set((previous || []).map(idOf).filter(Boolean));
  return snapshot.map((s) => s.orderId).filter((id) => id && !before.has(id.toString()));
}

module.exports = { carryStopProgress, addedOrderIds };
