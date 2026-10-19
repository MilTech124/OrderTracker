// Parametry śledzenia w jednym miejscu — do strojenia po jeździe testowej (zob. WYTYCZNE rozdz. 5 i 6).
// Reguły częstotliwości zapisu (15 s / 30 m / 60 s, ≤ 100 m) są w recordPolicy.js i zgadzają się z PWA.

export const TASK_NAME = 'order-tracker-location';

export const BATCH_SIZE = 50; // maks. punktów w jednym POST …/positions (limit serwera)
export const QUEUE_MAX = 1000; // najstarsze pozycje wypadają po przekroczeniu
export const MAX_AGE_MS = 6 * 3_600_000; // serwer i tak odrzuca pozycje starsze niż 6 h
export const LOST_AFTER_MS = 45_000; // bez poprawnego fixu dłużej niż tyle = „brak sygnału GPS”
export const MAX_FLUSH_BATCHES = 40; // bezpiecznik pętli wysyłki (1000 / 50 = 20 paczek)

// Zabezpieczenie na wypadek zapomnienia „Zakończ trasę” (wytyczne rozdz. 6) — do potwierdzenia przez właściciela.
export const MAX_TRACKING_MS = 16 * 3_600_000; // twardy limit od startu śledzenia
export const AFTER_ALL_DONE_MS = 2 * 3_600_000; // po odhaczeniu ostatniego przystanku

// Opcje usługi lokalizacji (expo-location → startLocationUpdatesAsync). Wartości początkowe, do strojenia na urządzeniach.
// accuracy: expo-location Accuracy.BestForNavigation = 6, High = 5 — ustawiane w trackingService, żeby ten plik
// pozostał czystym JS bez importów natywnych (testy node).
export const LOCATION_OPTIONS = {
  android: {
    timeInterval: 5_000,
    distanceInterval: 0,
    foregroundService: {
      notificationTitle: 'Śledzenie trasy aktywne',
      notificationBody: 'Order Tracker przekazuje Twoją pozycję dyspozytorowi do końca trasy.',
      notificationColor: '#FFD500',
      killServiceOnDestroy: false,
    },
  },
  ios: {
    distanceInterval: 0, // bez filtra dystansu: na postoju też dostajemy pozycje (geofence „na miejscu”)
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
  },
};

export const MESSAGES = {
  denied: 'Brak zgody na lokalizację. Włącz ją w ustawieniach telefonu dla tej aplikacji.',
  foregroundOnly: 'Lokalizacja działa tylko przy włączonej aplikacji. Ustaw dostęp „Zawsze”, żeby śledzenie działało w tle.',
  unavailable: 'Nie można ustalić pozycji. Sprawdź, czy lokalizacja jest włączona w telefonie.',
  offline: 'Brak połączenia z internetem — pozycje czekają w telefonie i zostaną wysłane po powrocie zasięgu.',
  server: 'Serwer chwilowo nie odpowiada — pozycje czekają w telefonie i zostaną wysłane ponownie.',
  auth: 'Sesja wygasła. Zaloguj się ponownie — zapisane pozycje zostaną wysłane.',
};
