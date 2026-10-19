import axios from 'axios';

// Osobna instancja dla API kierowcy — własny klucz tokenu, niezależny od sesji admina/usera.
const baseURL = import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? 'http://localhost:4000/api' : '/api');

export const driverApiBaseURL = baseURL;

// Limit czasu żądania: zawieszone połączenie w tunelu nie może blokować wysyłki pozycji.
export const driverApi = axios.create({ baseURL, timeout: 15_000 });

driverApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('driverToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

driverApi.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('driverToken');
      localStorage.removeItem('driver');
      if (!window.location.pathname.startsWith('/driver/login')) {
        window.location.href = '/driver/login';
      }
    }
    return Promise.reject(err);
  }
);
