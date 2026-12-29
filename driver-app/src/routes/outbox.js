// Outbox odhaczeń przystanków (WYTYCZNE rozdz. 6: „Odhaczanie przystanków bez zasięgu”).
//
// Endpoint PATCH …/stop/:i/complete jest PRZEŁĄCZNIKIEM, więc nie kolejkujemy kliknięć, tylko STAN DOCELOWY
// per (trasa, przystanek), w kolejności decyzji kierowcy. Przed każdym przełączeniem porównujemy stan docelowy
// ze stanem na serwerze i przełączamy tylko, gdy się różnią — dzięki temu utracona odpowiedź (żądanie doszło,
// odpowiedź nie) nie „odklika” przystanku przy ponowieniu. Po niejednoznacznej awarii następna wysyłka zaczyna
// od świeżego GET trasy.

const isClosedStatus = (s) => s === 404 || s === 409;

/**
 * @param {object} deps
 * @param {{put, list, remove, clear, count}} deps.store
 * @param {{ toggleStopComplete: Function, fetchRoute: Function }} deps.api
 */
export function createOutbox({ store, api }) {
  // Znany stan serwera per trasa: boolean[] (odhaczony?) — z GET trasy i odpowiedzi PATCH.
  const known = new Map();
  // Trasy, dla których ostatnia próba skończyła się niejednoznacznie (brak odpowiedzi) → najpierw świeży GET.
  const ambiguous = new Set();
  const flushing = new Set();
  // Ekrany z tą samą trasą (trasa, dowód dostawy) mają osobne stany — outbox mówi im o zmianach.
  const listeners = new Set();
  const emit = (routeId, result) => listeners.forEach((fn) => fn(routeId, result));

  const toDone = (stops) => (stops || []).map((s) => !!s.completedAt);

  return {
    /** Zapamiętuje stan serwera zaobserwowany przez interfejs (lista tras, szczegóły, odpowiedź). */
    observeServer(routeId, stops) {
      known.set(routeId, toDone(stops));
    },

    /** Zapisuje decyzję kierowcy (odhaczone / cofnięte); nowa decyzja zastępuje starszą dla tego przystanku. */
    async setDesired(routeId, stopIndex, desiredDone) {
      await store.put({ routeId, stopIndex, desiredDone });
      emit(routeId);
    },

    /** fn(routeId, wynik wysyłki?) po każdej nowej decyzji i po wysyłce; zwraca funkcję wypisującą. */
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    pending: (routeId) => store.list(routeId),
    count: (routeId) => store.count(routeId),
    clear: (routeId) => store.clear(routeId),

    /**
     * Wysyła zaległe odhaczenia trasy po kolei.
     * @returns {Promise<{sent: number, remaining: number, closed?: boolean, auth?: boolean, offline?: boolean, error?: Error, stops?: object[]}>}
     *   `stops` — ostatni znany stan przystanków z serwera (completedAt/arrivedAt), gdy był pobrany lub zwrócony.
     */
    async flush(routeId) {
      if (flushing.has(routeId)) return { sent: 0, remaining: await store.count(routeId), busy: true };
      flushing.add(routeId);
      let sent = 0;
      let lastStops = null;
      const finish = async (extra = {}) => {
        const result = { sent, remaining: await store.count(routeId), ...(lastStops ? { stops: lastStops } : {}), ...extra };
        emit(routeId, result);
        return result;
      };

      try {
        let entries = await store.list(routeId);
        if (!entries.length) return { sent: 0, remaining: 0 };

        // Stan serwera: świeży GET, jeśli nie znamy go albo poprzednia próba była niejednoznaczna.
        if (!known.has(routeId) || ambiguous.has(routeId)) {
          try {
            const route = await api.fetchRoute(routeId);
            known.set(routeId, toDone(route.stops));
            lastStops = route.stops;
            ambiguous.delete(routeId);
            if (route.status && route.status !== 'w_realizacji') {
              await store.clear(routeId);
              return await finish({ closed: true });
            }
          } catch (err) {
            return await failure(err);
          }
        }

        const state = known.get(routeId);
        for (const entry of entries) {
          if (state[entry.stopIndex] === entry.desiredDone) {
            await store.remove(entry.id);
            continue;
          }
          // Jedno przełączenie; po wyścigu (np. dyspozytor zmienił stan) powtarzamy raz.
          let rejected = false;
          for (let attempt = 0; attempt < 2; attempt += 1) {
            let data;
            try {
              data = await api.toggleStopComplete(routeId, entry.stopIndex);
            } catch (err) {
              if (err?.status === 400) { // nieprawidłowy indeks przystanku: ponawianie nic nie zmieni
                rejected = true;
                break;
              }
              return await failure(err);
            }
            const stops = data.stops || [];
            stops.forEach((s, i) => { state[i] = !!s.completedAt; });
            lastStops = stops;
            if (state[entry.stopIndex] === entry.desiredDone) break;
          }
          await store.remove(entry.id);
          if (!rejected) sent += 1;
        }
        known.set(routeId, state);
        return await finish();
      } finally {
        flushing.delete(routeId);
      }

      async function failure(err) {
        const status = err?.status ?? null;
        if (isClosedStatus(status)) {
          await store.clear(routeId);
          known.delete(routeId);
          return finish({ closed: true, error: err });
        }
        if (status === 401) return finish({ auth: true, error: err });
        // brak odpowiedzi albo błąd serwera: stan po stronie serwera jest niepewny
        ambiguous.add(routeId);
        return finish({ offline: status === null, error: err });
      }
    },
  };
}

/**
 * Stan przystanków widziany przez kierowcę: stan z serwera z nałożonymi niewysłanymi decyzjami (optymistycznie).
 * @returns {boolean[]}
 */
export function effectiveDone(stops, pendingEntries) {
  const done = (stops || []).map((s) => !!s.completedAt);
  for (const e of pendingEntries || []) {
    if (e.stopIndex >= 0 && e.stopIndex < done.length) done[e.stopIndex] = e.desiredDone;
  }
  return done;
}
