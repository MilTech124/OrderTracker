const mongoose = require('mongoose');

// Kierowca — osobne konto (login/hasło), niezależne od User.
// Analogicznie do Vehicle: globalna kolekcja z companyId w dokumencie.
// Trasy (routeSchema) referencjonują Driver przez driverId.
const driverSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true, default: null },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, default: '' },
    licenseNumber: { type: String, default: '' },
    defaultVehicleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', default: null },
    active: { type: Boolean, default: true },
    // Kiedy kierowca potwierdził informację o śledzeniu lokalizacji podczas trasy.
    trackingNoticeAckAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// companyPlan — świeży plan firmy (basic/premium), doklejany przez wywołującego, bo plan
// leży w innym dokumencie. Panel kierowcy używa go do wygaszania funkcji premium.
driverSchema.methods.toPublicJSON = function (companyPlan = null) {
  return {
    id: this._id,
    companyId: this.companyId || null,
    email: this.email,
    fullName: this.fullName,
    phone: this.phone || '',
    licenseNumber: this.licenseNumber || '',
    defaultVehicleId: this.defaultVehicleId || null,
    active: this.active,
    companyPlan,
    trackingNoticeAckAt: this.trackingNoticeAckAt || null,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('Driver', driverSchema, 'drivers');
