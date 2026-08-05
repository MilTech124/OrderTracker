const mongoose = require('mongoose');

const companySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    // Plan firmy: 'basic' (domyślnie) lub 'premium' (odblokowuje śledzenie GPS).
    // Zmieniany ręcznie przez superadmina — bez integracji płatności.
    plan: { type: String, enum: ['basic', 'premium'], default: 'basic', index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Company', companySchema);
