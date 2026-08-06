const mongoose = require('mongoose');

// Schema wyeksportowana osobno — używana przez dynamiczne modele per-firma
// (kolekcje routes_<slug>), analogicznie do orderSchema.

const stopSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    title: { type: String, default: '' },
    firstName: { type: String, default: '' },
    lastName: { type: String, default: '' },
    phone: { type: String, default: '' },
    address: { type: String, default: '' },
    postalCode: { type: String, default: '' },
    city: { type: String, default: '' },
    country: { type: String, default: 'pl' },
    lat: { type: Number, default: null },
    lng: { type: Number, default: null },
    amount: { type: Number, default: null },
    deliveryDate: { type: Date, default: null },
    // Odhaczenie przystanku przez kierowcę (data ukończenia)
    completedAt: { type: Date, default: null },
  },
  { _id: false }
);

const routeSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true, default: null },
    title: { type: String, required: true, trim: true },
    vehicleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', default: null },
    driverId: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', default: null },
    status: {
      type: String,
      enum: ['zaplanowana', 'w_realizacji', 'zakonczona', 'anulowana'],
      default: 'zaplanowana',
    },
    plannedDate: { type: Date, default: null },
    // Snapshot siedziby w chwili planowania. Dzięki temu późniejsza zmiana
    // adresu firmy nie zmienia już zapisanej i przekazanej kierowcy trasy.
    startPoint: {
      name: { type: String, default: '' },
      address: { type: String, default: '' },
      postalCode: { type: String, default: '' },
      city: { type: String, default: '' },
      country: { type: String, default: 'pl' },
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    // Snapshoty przystanków — trasa przeżywa edycje/usunięcia zamówień
    stops: { type: [stopSchema], default: [] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

    // --- Tracking GPS kierowcy ---
    // Bieżąca pozycja (nadpisywana przy każdym raporcie)
    currentLocation: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      heading: { type: Number, default: null },
      speed: { type: Number, default: null }, // m/s
      accuracy: { type: Number, default: null }, // metry
      recordedAt: { type: Date, default: null }, // czas z urządzenia kierowcy
      receivedAt: { type: Date, default: null }, // czas wpływu na serwer
    },
    // Rolling buffer ostatnich pozycji (max 100) — ślad na mapie
    track: {
      type: [
        {
          lat: Number,
          lng: Number,
          ts: Date,
          speed: { type: Number, default: null },
        },
      ],
      default: [],
    },
    distanceTraveledMeters: { type: Number, default: 0 },
    // Dystans/czas całej trasy z OSRM (obliczane raz, przy pierwszym starcie)
    routeDistanceMeters: { type: Number, default: null },
    routeDurationSec: { type: Number, default: null },
    plannedRouteCoordinates: { type: [[Number]], default: [] }, // OSRM: [lng, lat]
    remainingDistanceMeters: { type: Number, default: null },
    remainingDurationSec: { type: Number, default: null },
    remainingRouteCoordinates: { type: [[Number]], default: [] }, // OSRM: [lng, lat]
    lastRoutingAt: { type: Date, default: null },
    lastPositionAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = routeSchema;
