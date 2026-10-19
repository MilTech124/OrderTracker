// Cykl życia trasy — wspólny dla panelu admina i aplikacji kierowcy.
//   zaplanowana → w_realizacji → zakonczona   (+ anulowana z dwóch pierwszych)
// Reguły statusów zamówień pozostają bez zmian: zapis trasy ustawia zamówienia na „w_trasie”,
// zakończenie trasy na „dostarczone”, a anulowanie/usunięcie nie zmienia statusów zamówień.

const ROUTE_STATUSES = ['zaplanowana', 'w_realizacji', 'zakonczona', 'anulowana'];

const ALLOWED_TRANSITIONS = {
  zaplanowana: ['w_realizacji', 'anulowana'],
  w_realizacji: ['zakonczona', 'anulowana'],
  zakonczona: [],
  anulowana: [],
};

const canTransition = (from, to) => (ALLOWED_TRANSITIONS[from] || []).includes(to);

// Pola ustawiane przy zmianie statusu (razem ze znacznikami czasu rzeczywistego przebiegu).
function statusChangeSet(status, now = new Date()) {
  const set = { status };
  if (status === 'w_realizacji') set.startedAt = now;
  if (status === 'zakonczona' || status === 'anulowana') set.finishedAt = now;
  return set;
}

// Zamówienia z przystanków trasy — używane przy zakończeniu trasy (→ „dostarczone”).
const orderIdsOfStops = (stops) => (stops || []).map((s) => s.orderId).filter(Boolean);

module.exports = { ROUTE_STATUSES, ALLOWED_TRANSITIONS, canTransition, statusChangeSet, orderIdsOfStops };
