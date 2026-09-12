const mongoose = require('mongoose');

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    // Plan firmy: 'basic' (domyślnie) lub 'premium' (odblokowuje śledzenie GPS).
    // Zmieniany ręcznie przez superadmina — bez integracji płatności.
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
    // Klucz API do integracji z aplikacjami zewnętrznymi (POST /api/integration/orders).
    // Jeden klucz na firmę. Indeksowany dla szybkiego wyszukiwania firmy po kluczu.
    apiKey: { type: String, default: null, index: true },
    apiKeyCreatedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Company', companySchema);
