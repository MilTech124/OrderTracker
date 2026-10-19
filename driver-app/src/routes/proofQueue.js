// Kolejka dowodów dostawy (zdjęcia i podpis) wysyłanych na serwer. Działa jak outbox odhaczeń: wpisy leżą w pamięci
// telefonu (SQLite; zdjęcie jako kopia pliku w katalogu aplikacji), więc przeżywają restart i brak zasięgu.
//
// Zasady:
//  - zdjęcie: stały `uploadId` (uuid) → ponowienie po utraconej odpowiedzi nie tworzy duplikatu (serwer rozpoznaje id),
//  - podpis: jeden wpis na (trasa, przystanek), nowy zastępuje stary,
//  - po zamknięciu trasy serwer odrzuca dowody (409/404) → wpisy trasy znikają z komunikatem,
//  - „Zakończ trasę” czeka na opróżnienie kolejki (zob. useRouteDetail.finish).

const isClosedStatus = (s) => s === 404 || s === 409;

/**
 * @param {object} deps
 * @param {{put, get, list, remove, clear, count}} deps.store
 * @param {{ uploadPhoto: (entry: object) => Promise<any>, saveSignature: (entry: object) => Promise<any> }} deps.api
 *        funkcje rzucają Error z polami `status` (null = brak odpowiedzi) i `code`
 * @param {{ remove: (uri: string) => Promise<void> }} deps.files  usuwanie skopiowanych zdjęć
 */
export function createProofQueue({ store, api, files, newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}` }) {
  const flushing = new Set();

  const safeRemoveFile = async (entry) => {
    if (entry.kind === 'photo' && entry.payload?.fileUri) {
      try {
        await files.remove(entry.payload.fileUri);
      } catch {
        // plik mógł już zniknąć
      }
    }
  };

  return {
    /** Dodaje zdjęcie (plik już skopiowany do katalogu aplikacji). Zwraca uploadId. */
    async addPhoto(routeId, stopIndex, { fileUri, takenAt }) {
      const uploadId = newId();
      await store.put({ routeId, stopIndex, kind: 'photo', uploadId, payload: { fileUri, takenAt: takenAt || new Date().toISOString() } });
      return uploadId;
    },

    /** Zapisuje podpis do wysyłki; zastępuje poprzedni dla tego przystanku. */
    async setSignature(routeId, stopIndex, signature) {
      await store.put({ routeId, stopIndex, kind: 'signature', uploadId: null, payload: signature });
    },

    /** Usuwa zdjęcie, które jeszcze nie poszło na serwer (kierowca się rozmyślił). */
    async cancelPhoto(entryId) {
      const entry = await store.get(entryId);
      await store.remove(entryId);
      if (entry) await safeRemoveFile(entry);
    },

    pending: (routeId) => store.list(routeId),
    count: (routeId) => store.count(routeId),

    /**
     * Wysyła zaległe dowody trasy po kolei.
     * @returns {Promise<{sent: number, remaining: number, closed?: boolean, auth?: boolean, offline?: boolean, dropped: {kind: string, reason: string}[], error?: Error}>}
     */
    async flush(routeId) {
      if (flushing.has(routeId)) return { sent: 0, remaining: await store.count(routeId), dropped: [], busy: true };
      flushing.add(routeId);
      let sent = 0;
      const dropped = [];
      const finish = async (extra = {}) => ({ sent, remaining: await store.count(routeId), dropped, ...extra });

      try {
        const entries = await store.list(routeId);
        for (const entry of entries) {
          let wasDropped = false;
          try {
            if (entry.kind === 'photo') await api.uploadPhoto(entry);
            else await api.saveSignature(entry);
          } catch (err) {
            const status = err?.status ?? null;
            if (isClosedStatus(status) && err?.code !== 'PHOTO_LIMIT') {
              for (const e of await store.list(routeId)) await safeRemoveFile(e);
              await store.clear(routeId);
              return await finish({ closed: true, error: err });
            }
            if (status === 401) return await finish({ auth: true, error: err });
            if (status === 409 && err?.code === 'PHOTO_LIMIT') {
              dropped.push({ kind: entry.kind, reason: 'limit' });
              wasDropped = true;
            } else if (status === 400 || status === 413) {
              dropped.push({ kind: entry.kind, reason: status === 413 ? 'too-large' : 'invalid' });
              wasDropped = true;
            } else {
              // brak odpowiedzi albo błąd serwera: zostaje w kolejce, wpisy kolejne też poczekają (kolejność)
              return await finish({ offline: status === null, error: err });
            }
          }
          await store.remove(entry.id);
          await safeRemoveFile(entry);
          if (!wasDropped) sent += 1;
        }
        return await finish();
      } finally {
        flushing.delete(routeId);
      }
    },
  };
}
