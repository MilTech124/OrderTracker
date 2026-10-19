// Serwis śledzenia dla interfejsu: uprawnienia, start/stop usługi lokalizacji, wznowienie po restarcie aplikacji.
// Zasady (WYTYCZNE rozdz. 5 i 6): śledzimy tylko trasę w realizacji i tylko w planie Premium; po „Rozpocznij trasę”
// startuje usługa pierwszoplanowa (Android) / lokalizacja w tle (iOS); po zakończeniu lub błędach 404/409 zatrzymujemy.
import * as Location from 'expo-location';
import { Alert, Linking, PermissionsAndroid, Platform } from 'react-native';
import { flusher, queue, sessions } from './runtime.js';
import { isLocationTaskRunning, startLocationUpdates, stopLocationUpdates } from './locationTask';

/** 'granted' (zawsze) | 'foreground-only' | 'denied' | 'unknown' */
export async function getPermissionState() {
  try {
    const fg = await Location.getForegroundPermissionsAsync();
    if (!fg.granted) return fg.canAskAgain === false || fg.status === 'denied' ? 'denied' : 'unknown';
    const bg = await Location.getBackgroundPermissionsAsync();
    return bg.granted ? 'granted' : 'foreground-only';
  } catch {
    return 'unknown';
  }
}

/**
 * Prosi o uprawnienia po kolei: „podczas używania”, potem „zawsze” (Android 11+/iOS wymagają osobnego kroku),
 * oraz powiadomienia (Android 13+, żeby powiadomienie usługi było widoczne). Zwraca stan jak getPermissionState.
 * Wywołuj z gestu użytkownika, PO ekranie z informacją o lokalizacji.
 */
export async function requestTrackingPermissions() {
  try {
    const fg = await Location.requestForegroundPermissionsAsync();
    if (!fg.granted) return fg.canAskAgain === false ? 'denied' : 'unknown';
    if (Platform.OS === 'android' && Platform.Version >= 33) {
      await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS').catch(() => {});
    }
    await Location.requestBackgroundPermissionsAsync();
  } catch {
    // odmowa lub brak obsługi — stan zwróci getPermissionState
  }
  return getPermissionState();
}

/**
 * Włącza śledzenie trasy. Gdy trwa już sesja dla tej samej trasy i kierowcy (np. po restarcie aplikacji),
 * zachowuje jej stan i kolejkę, tylko upewnia się, że usługa działa.
 * @returns {Promise<{ok: boolean, reason?: string}>}
 */
export async function startTracking({ routeId, driverId }) {
  const permission = await getPermissionState();
  if (permission === 'denied' || permission === 'unknown') return { ok: false, reason: permission };

  const existing = await sessions.get();
  const sameSession = existing && existing.routeId === routeId && existing.driverId === driverId;
  if (!sameSession || existing.paused === 'timeout' || existing.paused === 'route-closed' || existing.paused === 'premium') {
    await queue.clearOthers(routeId); // pozycje innej trasy nie trafią do tej
    await sessions.start({ routeId, driverId, now: Date.now() });
  } else if (existing.paused === 'auth') {
    await sessions.patch({ paused: null, lastError: null, nextAttemptAt: 0 });
  }
  try {
    if (!(await isLocationTaskRunning())) await startLocationUpdates();
  } catch (err) {
    return { ok: false, reason: err?.message || 'start-failed' };
  }
  flusher.flush({ force: true }).catch(() => {});
  return { ok: true };
}

/**
 * Wyłącza śledzenie. flushRemaining — najpierw próba wysłania zaległych pozycji.
 * clearQueue — trasa zamknięta: kolejka nie ma już po co czekać (przy wylogowaniu zostaje na później).
 */
export async function stopTracking({ flushRemaining = false, clearQueue = false } = {}) {
  const session = await sessions.get();
  if (flushRemaining && session && !session.paused) {
    try {
      await flusher.flush({ force: true });
    } catch {
      // brak sieci — pozycje zostają w kolejce
    }
  }
  try {
    await stopLocationUpdates();
  } catch {
    // już zatrzymane
  }
  if (clearQueue && session) await queue.clear(session.routeId);
  await sessions.clear();
}

/**
 * Wznowienie po starcie lub powrocie aplikacji (WYTYCZNE rozdz. 6): trasa w realizacji + Premium + potwierdzona informacja
 * → usługa działa; brak aktywnej trasy → zatrzymaj. Nie pokazuje żadnych okien — gdy brakuje uprawnień, pasek stanu o tym mówi.
 * @param {{ activeRoute: object|null, driver: object|null, premium: boolean }} args
 */
export async function reconcileTracking({ activeRoute, driver, premium }) {
  if (Platform.OS === 'web') return { running: false }; // podgląd w przeglądarce: bez śledzenia
  const session = await sessions.get();
  if (!activeRoute || !premium || !driver) {
    if (session || (await isLocationTaskRunning().catch(() => false))) {
      await stopTracking({ flushRemaining: !!session, clearQueue: !activeRoute });
    }
    return { running: false };
  }
  if (!driver.trackingNoticeAckAt) return { running: false, needsNotice: true };
  if (session && session.routeId === activeRoute.id && session.paused && session.paused !== 'auth') {
    return { running: false, paused: session.paused };
  }
  const result = await startTracking({ routeId: activeRoute.id, driverId: driver.id });
  return { running: result.ok, reason: result.reason };
}

/** Po ponownym zalogowaniu: zdejmuje pauzę „auth” i wysyła zaległe pozycje. */
export async function resumeAfterLogin() {
  const session = await sessions.get();
  if (session?.paused === 'auth') {
    await sessions.patch({ paused: null, lastError: null, nextAttemptAt: 0 });
  }
  flusher.flush({ force: true }).catch(() => {});
}

/** „Spróbuj ponownie” po utracie sygnału: restart usługi lokalizacji. */
export async function retryTracking() {
  try {
    await stopLocationUpdates();
  } catch { /* ignoruj */ }
  try {
    await startLocationUpdates();
  } catch { /* pasek stanu pokaże problem */ }
  flusher.flush({ force: true }).catch(() => {});
}

/** Odhaczono ostatni przystanek (albo cofnięto): zabezpieczenie „2 h po ostatnim przystanku” liczy się od tej chwili. */
export function markAllDone(allDone) {
  return sessions.patch({ allDoneAt: allDone ? Date.now() : null });
}

export function openAppSettings() {
  Linking.openSettings().catch(() => {
    Alert.alert('Ustawienia', 'Otwórz ustawienia telefonu i włącz lokalizację „Zawsze” dla tej aplikacji.');
  });
}
