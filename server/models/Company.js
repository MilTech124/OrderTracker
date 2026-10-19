const mongoose = require('mongoose');

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    // Plan firmy: 'basic' (domyślnie) lub 'premium' (odblokowuje śledzenie GPS kierowców,
    // mapę floty i lokalizatory w pojazdach). Zmieniany ręcznie przez superadmina — bez
    // integracji płatności. Egzekwowany po stronie serwera (middleware/plan.js).
    plan: { type: String, enum: ['basic', 'premium'], default: 'basic', index: true },
    headquarters: {
      name: { type: String, default: 'Siedziba firmy', trim: true },
      address: { type: String, default: '', trim: true },
      postalCode: { type: String, default: '', trim: true },
      city: { type: String, default: '', trim: true },
      country: { type: String, default: 'pl', lowercase: true, trim: true },
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    // Ustawienia planowania tras (wspólne dla całej firmy, używane też po stronie serwera
    // do wyliczania harmonogramu). Brak pola w starszych dokumentach = wartości domyślne.
    planning: {
      // Przybliżony czas pobytu na przystanku (min); zamówienie może go nadpisać (np. montaż).
      serviceMinutes: { type: Number, default: 15, min: 1, max: 480 },
      workdayStart: { type: String, default: '08:00' }, // HH:MM
      workdayEnd: { type: String, default: '16:00' }, // HH:MM
      // Czy trasa wraca do siedziby (wlicza powrót do czasu i dystansu).
      returnToBase: { type: Boolean, default: false },
    },
    // Klucz API do integracji z aplikacjami zewnętrznymi (POST /api/integration/orders).
    // Jeden klucz na firmę. Indeksowany dla szybkiego wyszukiwania firmy po kluczu.
    apiKey: { type: String, default: null, index: true },
    apiKeyCreatedAt: { type: Date, default: null },
    // Osobny klucz dla lokalizatorów GPS w pojazdach (POST /api/integration/gps/*) —
    // wyciek klucza zamówień nie pozwala podszyć się pod pozycje pojazdów i odwrotnie.
    gpsApiKey: { type: String, default: null, index: true },
    gpsApiKeyCreatedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Company', companySchema);
