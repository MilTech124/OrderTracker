// Podgląd w przeglądarce: token w localStorage (SecureStore nie działa na web). Tylko do oglądania układu.
const KEY = 'driverToken';

export async function getToken() {
  try {
    return globalThis.localStorage?.getItem(KEY) || null;
  } catch {
    return null;
  }
}

export async function setToken(token) {
  globalThis.localStorage?.setItem(KEY, token);
}

export async function clearToken() {
  try {
    globalThis.localStorage?.removeItem(KEY);
  } catch {
    // brak dostępu do localStorage
  }
}
