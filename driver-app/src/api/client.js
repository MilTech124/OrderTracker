// Klient HTTP dla API kierowcy (`/api/driver-auth/*`, `/api/driver/*`) — odpowiednik client/src/lib/driverApi.js.
// Token czytany z SecureStore przy każdym żądaniu (działa też w zadaniu w tle). 401 czyści token i powiadamia
// subskrybentów (AuthContext przechodzi do logowania); kolejka pozycji zostaje, więc po zalogowaniu wysyłka wraca.
import axios from 'axios';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { clearToken, getToken } from '../auth/tokenStore';

const configured = process.env.EXPO_PUBLIC_API_URL || Constants.expoConfig?.extra?.apiUrl || '';

// Adres API z konfiguracji (eas.json / .env); bez niego logowanie pokaże czytelny błąd zamiast „Network Error”.
export const API_BASE_URL = String(configured).replace(/\/+$/, '');

export const driverApi = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15_000, // zawieszone połączenie nie może blokować wysyłki pozycji
  headers: {
    'X-Client': `driver-app/${Constants.expoConfig?.version || '0'} (${Platform.OS})`,
  },
});

const unauthorizedListeners = new Set();
export function onUnauthorized(fn) {
  unauthorizedListeners.add(fn);
  return () => unauthorizedListeners.delete(fn);
}

driverApi.interceptors.request.use(async (config) => {
  const token = await getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

driverApi.interceptors.response.use(
  (res) => res,
  async (err) => {
    // 401 z logowania to „błędne dane”, nie wygasła sesja.
    if (err.response?.status === 401 && !String(err.config?.url || '').includes('/driver-auth/login')) {
      await clearToken();
      unauthorizedListeners.forEach((fn) => fn());
    }
    return Promise.reject(err);
  },
);

/** Błąd axios → { status (null przy braku odpowiedzi), code, message } do pokazania kierowcy. */
export function apiError(err, fallback = 'Coś poszło nie tak. Spróbuj ponownie.') {
  const status = err?.response?.status ?? null;
  const code = err?.response?.data?.code ?? null;
  let message = err?.response?.data?.error;
  if (!message) {
    if (!API_BASE_URL) message = 'Brak adresu serwera w konfiguracji aplikacji (EXPO_PUBLIC_API_URL).';
    else if (status === null) message = 'Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.';
    else message = fallback;
  }
  return Object.assign(new Error(message), { status, code });
}
