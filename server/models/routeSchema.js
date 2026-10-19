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
    // Planowany czas pobytu na przystanku (min) oraz dojazd do niego — wyliczane przy
    // zapisie trasy (planowanie). Brak w trasach zapisanych przed wprowadzeniem harmonogramu.
    serviceMinutes: { type: Number, default: null },
    legDistanceMeters: { type: Number, default: null },
    legDurationSec: { type: Number, default: null },
    plannedArrivalAt: { type: Date, default: null },
    // Wykryty przyjazd kierowcy (geofence) oraz odhaczenie przystanku (data ukończenia).
    arrivedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    // Dowód dostawy (zdjęcia w Vercel Blob — tu tylko metadane; podpis jako obrysy). Zob. lib/proof.js.
    proof: {
      photos: {
        type: [{ id: String, pathname: String, takenAt: Date, size: Number, _id: false }],
        default: [],
      },
      signature: {
        type: {
          width: Number,
          height: Number,
          strokes: [[[Number]]],
          signerName: { type: String, default: '' },
          signedAt: Date,
          _id: false,
        },
        default: undefined,
      },
    },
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

    // --- Harmonogram (wyliczany przy zapisie/edycji trasy; czasy bez korków) ---
    plannedStartAt: { type: Date, default: null }, // planowany wyjazd
    plannedEndAt: { type: Date, default: null }, // planowany koniec (z powrotem, jeśli returnToBase)
    returnToBase: { type: Boolean, default: false },
    routeServiceSec: { type: Number, default: null }, // suma czasu pobytu na przystankach
    planEngine: { type: String, enum: ['osrm', 'estimate'], default: null },
    // Rzeczywisty przebieg: ustawiane przy zmianie statusu trasy.
    startedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },

    // --- Tracking GPS kierowcy / lokalizatora w pojeździe ---
    // Bieżąca pozycja (nadpisywana przy każdym raporcie)
    currentLocation: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      heading: { type: Number, default: null },
      speed: { type: Number, default: null }, // m/s
      accuracy: { type: Number, default: null }, // metry
      recordedAt: { type: Date, default: null }, // czas z urządzenia kierowcy
      receivedAt: { type: Date, default: null }, // czas wpływu na serwer
      source: { type: String, enum: ['phone', 'device'], default: null }, // telefon czy lokalizator
    },
    // Rolling buffer ostatnich pozycji (max 500, TRACK_MAX) — ślad na mapie
    track: {
      type: [
        {
          lat: Number,
          lng: Number,
          ts: Date,
          speed: { type: Number, default: null },
          _id: false,
        },
      ],
      default: [],
    },
    distanceTraveledMeters: { type: Number, default: 0 },
    // Dystans/czas całej trasy z OSRM (obliczane przy zapisie trasy)
    routeDistanceMeters: { type: Number, default: null },
    routeDurationSec: { type: Number, default: null },
    // Odcinek powrotu do siedziby (tylko gdy returnToBase) — wliczony w dystans/czas powyżej
    returnLegDistanceMeters: { type: Number, default: null },
    returnLegDurationSec: { type: Number, default: null },
    plannedRouteCoordinates: { type: [[Number]], default: [] }, // OSRM: [lng, lat], uproszczone
    remainingDistanceMeters: { type: Number, default: null },
    remainingDurationSec: { type: Number, default: null },
    remainingRouteCoordinates: { type: [[Number]], default: [] }, // OSRM: [lng, lat]
    // Odcinki od ostatniej pozycji przez nieukończone przystanki (do ETA na żywo).
    remainingLegs: {
      type: [{ durationSec: Number, distanceMeters: Number, _id: false }],
      default: [],
    },
    // Odcinek z ostatniego przystanku (lub bieżącej pozycji) do siedziby, gdy trasa kończy się powrotem.
    remainingReturnLeg: {
      type: { durationSec: Number, distanceMeters: Number, _id: false },
      default: null,
    },
    lastRoutingAt: { type: Date, default: null },
    // Pozycja kierowcy w chwili ostatniego przeliczenia drogi (do oszczędzania zapytań do OSRM)
    lastRoutingFrom: { type: { lat: Number, lng: Number, _id: false }, default: null },
    lastPositionAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// „Aktywna trasa kierowcy/pojazdu” i lista aktywnych tras do mapy floty.
routeSchema.index({ status: 1, driverId: 1 });
routeSchema.index({ status: 1, vehicleId: 1 });

module.exports = routeSchema;
