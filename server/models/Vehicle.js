const mongoose = require('mongoose');

const vehicleSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true, default: null },
    name: { type: String, required: true, trim: true },
    plate: { type: String, required: true, trim: true },
    capacity: { type: String, default: '' },
    notes: { type: String, default: '' },
    // Identyfikator lokalizatora GPS zamontowanego w pojeździe (zwykle IMEI) — łączy
    // pozycje z urządzenia z pojazdem. Puste = null (nigdy ''), bo indeks unikalności
    // obejmuje wszystkie napisy.
    trackerId: {
      type: String,
      default: null,
      set: (v) => (typeof v === 'string' && v.trim() ? v.trim() : null),
    },
    // Ostatnia pozycja z lokalizatora (niezależna od tego, czy pojazd jest na trasie).
    lastPosition: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      speed: { type: Number, default: null }, // m/s
      heading: { type: Number, default: null },
      ts: { type: Date, default: null }, // czas fixu z urządzenia
      receivedAt: { type: Date, default: null },
      ignition: { type: Boolean, default: null },
      source: { type: String, default: null },
    },
  },
  { timestamps: true }
);

// Jeden lokalizator = jeden pojazd w firmie (pojazdy bez lokalizatora nie biorą udziału w indeksie).
vehicleSchema.index(
  { companyId: 1, trackerId: 1 },
  { unique: true, partialFilterExpression: { trackerId: { $type: 'string' } } }
);

module.exports = mongoose.model('Vehicle', vehicleSchema);
