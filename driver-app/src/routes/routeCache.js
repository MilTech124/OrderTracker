// Cache tras w kv: kierowca bez zasięgu nadal widzi listę tras i szczegóły (z adnotacją „dane sprzed X min”).
// Funkcje przyjmują magazyn kv, żeby dało się je testować bez natywnych modułów.

const LIST_KEY = 'cache.routes';
const routeKey = (id) => `cache.route.${id}`;

export function createRouteCache(kv, { now = () => Date.now() } = {}) {
  return {
    async saveList(routes) {
      await kv.set(LIST_KEY, { at: now(), routes });
    },
    async loadList() {
      return kv.get(LIST_KEY); // { at, routes } | null
    },
    async saveRoute(route) {
      await kv.set(routeKey(route.id), { at: now(), route });
    },
    async loadRoute(id) {
      return kv.get(routeKey(id)); // { at, route } | null
    },
    async removeRoute(id) {
      await kv.del(routeKey(id));
    },
  };
}
