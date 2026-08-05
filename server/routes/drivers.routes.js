const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Driver = require('../models/Driver');
const Vehicle = require('../models/Vehicle');
const { getRouteModel } = require('../lib/getRouteModel');
const { authRequired, requireMinRole } = require('../middleware/auth');
const { signDriverToken } = require('./driverAuth.routes');

const router = express.Router();
router.use(authRequired, requireMinRole('admin'));

function serializeDriver(d) {
  const obj = d.toPublicJSON ? d.toPublicJSON() : d;
  return obj;
}

// Filtr zakresu — admin widzi tylko kierowców swojej firmy
function scopeFilter(req) {
  if (req.user.role === 'superadmin') {
    return req.query.companyId
      ? { companyId: new mongoose.Types.ObjectId(req.query.companyId) }
      : {};
  }
  return {
    companyId: req.user.companyId ? new mongoose.Types.ObjectId(req.user.companyId) : null,
  };
}

// GET /api/drivers
router.get('/', async (req, res, next) => {
  try {
    const drivers = await Driver.find(scopeFilter(req)).sort({ fullName: 1 });
    res.json(drivers.map(serializeDriver));
  } catch (err) {
    next(err);
  }
});

// GET /api/drivers/:id
router.get('/:id', async (req, res, next) => {
  try {
    const driver = await Driver.findOne({ _id: req.params.id, ...scopeFilter(req) });
    if (!driver) return res.status(404).json({ error: 'Nie znaleziono kierowcy' });
    res.json(serializeDriver(driver));
  } catch (err) {
    next(err);
  }
});

// POST /api/drivers — admin tworzy konto kierowcy w swojej firmie.
// Zwraca także token (opcjonalnie, by admin mógł pokazać kierowcy dane logowania).
router.post('/', async (req, res, next) => {
  try {
    const { email, password, fullName, phone, licenseNumber, defaultVehicleId, active } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email i hasło są wymagane' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Hasło musi mieć min. 6 znaków' });
    }
    if (!fullName?.trim()) {
      return res.status(400).json({ error: 'Imię i nazwisko są wymagane' });
    }

    const existing = await Driver.findOne({ email: email.toLowerCase() });
    if (existing) return res.status(409).json({ error: 'Kierowca z tym emailem już istnieje' });

    const passwordHash = await bcrypt.hash(password, 10);
    const driver = await Driver.create({
      companyId: req.user.companyId || null,
      email: email.toLowerCase(),
      passwordHash,
      fullName: fullName.trim(),
      phone: phone || '',
      licenseNumber: licenseNumber || '',
      defaultVehicleId: defaultVehicleId || null,
      active: active !== undefined ? !!active : true,
    });

    res.status(201).json(serializeDriver(driver));
  } catch (err) {
    next(err);
  }
});

// PUT /api/drivers/:id — aktualizacja danych. Hasło zmieniane tylko jeśli podano.
router.put('/:id', async (req, res, next) => {
  try {
    const driver = await Driver.findOne({ _id: req.params.id, ...scopeFilter(req) });
    if (!driver) return res.status(404).json({ error: 'Nie znaleziono kierowcy' });

    const { email, password, fullName, phone, licenseNumber, defaultVehicleId, active } = req.body;

    if (email !== undefined) {
      const conflict = await Driver.findOne({ email: email.toLowerCase(), _id: { $ne: driver._id } });
      if (conflict) return res.status(409).json({ error: 'Email zajęty' });
      driver.email = email.toLowerCase().trim();
    }
    if (password !== undefined) {
      if (password.length < 6) return res.status(400).json({ error: 'Hasło musi mieć min. 6 znaków' });
      driver.passwordHash = await bcrypt.hash(password, 10);
    }
    if (fullName !== undefined) driver.fullName = fullName.trim();
    if (phone !== undefined) driver.phone = phone;
    if (licenseNumber !== undefined) driver.licenseNumber = licenseNumber;
    if (defaultVehicleId !== undefined) driver.defaultVehicleId = defaultVehicleId || null;
    if (active !== undefined) driver.active = !!active;

    await driver.save();
    res.json(serializeDriver(driver));
  } catch (err) {
    next(err);
  }
});

// DELETE /api/drivers/:id — blokowane, gdy kierowca na aktywnej trasie
router.delete('/:id', async (req, res, next) => {
  try {
    const driver = await Driver.findOne({ _id: req.params.id, ...scopeFilter(req) });
    if (!driver) return res.status(404).json({ error: 'Nie znaleziono kierowcy' });

    const RouteModel = await getRouteModel(driver.companyId);
    const activeRoute = await RouteModel.exists({
      driverId: driver._id,
      status: { $in: ['zaplanowana', 'w_realizacji'] },
    });
    if (activeRoute) {
      return res.status(409).json({ error: 'Kierowca jest przypisany do aktywnej trasy' });
    }

    await driver.deleteOne();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
