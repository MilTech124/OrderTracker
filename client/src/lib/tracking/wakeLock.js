// Screen Wake Lock: ekran nie wygasa podczas trasy, dzięki czemu przeglądarka nie wstrzymuje
// GPS. Blokada jest zwalniana automatycznie, gdy karta znika z ekranu (np. po przełączeniu do
// Google Maps lub zablokowaniu telefonu), dlatego po powrocie ponawiamy ją sami.
// Stany: 'unsupported' (stara przeglądarka), 'off', 'on'.

export function createWakeLock({
  nav = typeof navigator !== 'undefined' ? navigator : null,
  doc = typeof document !== 'undefined' ? document : null,
} = {}) {
  const supported = !!nav?.wakeLock?.request;
  let sentinel = null;
  let wanted = false;
  let state = supported ? 'off' : 'unsupported';
  const listeners = new Set();

  const emit = () => listeners.forEach((fn) => fn(state));
  const visible = () => !doc || doc.visibilityState === 'visible';

  async function acquire() {
    if (!supported || !wanted || !visible() || sentinel) return;
    try {
      const lock = await nav.wakeLock.request('screen');
      if (!wanted) {
        // zwolniono w trakcie oczekiwania na przyznanie blokady
        try { await lock.release(); } catch { /* ignoruj */ }
        return;
      }
      sentinel = lock;
      state = 'on';
      lock.addEventListener?.('release', () => {
        if (sentinel === lock) {
          sentinel = null;
          state = 'off';
          emit();
        }
      });
    } catch {
      state = 'off'; // np. oszczędzanie baterii albo brak gestu użytkownika (iOS)
    }
    emit();
  }

  function onVisibility() {
    if (wanted && visible() && !sentinel) acquire();
  }

  return {
    supported,
    get state() { return state; },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    // Najlepiej wywołać z gestu użytkownika (kliknięcie „Rozpocznij trasę”) — Safari tego wymaga.
    async request() {
      if (!supported) return;
      wanted = true;
      doc?.addEventListener?.('visibilitychange', onVisibility);
      await acquire();
    },
    async release() {
      wanted = false;
      doc?.removeEventListener?.('visibilitychange', onVisibility);
      if (sentinel) {
        const lock = sentinel;
        sentinel = null;
        try { await lock.release(); } catch { /* ignoruj */ }
      }
      state = supported ? 'off' : 'unsupported';
      emit();
    },
  };
}
