const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Driver = require('../models/Driver');
const Company = require('../models/Company');

const router = express.Router();

// Signuje JWT kierowcy (role: 'driver', 7 dni). Dociąga plan firmy (basic/premium),
// by panel kierowcy mógł bramkować funkcje premium (np. śledzenie GPS).
async function signDriverToken(driver) {
  let companyPlan = null;
  if (driver.companyId) {
    const company = await Company.findById(driver.companyId).lean();
    companyPlan = company?.plan || 'basic';
  }
  return jwt.sign(
    {
      id: driver._id.toString(),
      role: 'driver',
      email: driver.email,
      companyId: driver.companyId ? driver.companyId.toString() : null,
      companyPlan,
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

// POST /api/driver-auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email i hasło są wymagane' });
    }
    const driver = await Driver.findOne({ email: email.toLowerCase() });
    if (!driver) return res.status(401).json({ error: 'Nieprawidłowe dane logowania' });
    if (!driver.active) return res.status(403).json({ error: 'Konto kierowcy nieaktywne' });

    const ok = await bcrypt.compare(password, driver.passwordHash);
    if (!ok) return res.status(401).json({ error: 'Nieprawidłowe dane logowania' });

    const token = await signDriverToken(driver);
    res.json({
      token,
      driver: driver.toPublicJSON(),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/driver-auth/me — weryfikacja tokenu, zwraca profil kierowcy
const { driverRequired } = require('../middleware/driverAuth');
router.get('/me', driverRequired, async (req, res, next) => {
  try {
    const driver = await Driver.findById(req.driver.id);
    if (!driver) return res.status(404).json({ error: 'Nie znaleziono kierowcy' });
    res.json({ driver: driver.toPublicJSON() });
  } catch (err) {
    next(err);
  }
});

module.exports = { router, signDriverToken };
