const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Driver = require('../models/Driver');
const { driverRequired } = require('../middleware/driverAuth');
const { getCompanyPlan } = require('../middleware/plan');

const router = express.Router();

// Plan firmy kierowcy (basic/premium); firma bez planu (np. dane legacy) = basic.
async function planOf(driver) {
  if (!driver.companyId) return null;
  return (await getCompanyPlan(driver.companyId)) || 'basic';
}

// Signuje JWT kierowcy (role: 'driver', 7 dni). Plan firmy w tokenie jest tylko podpowiedzią —
// źródłem prawdy jest /driver-auth/me (świeży plan) oraz egzekwowanie po stronie serwera.
async function signDriverToken(driver, companyPlan) {
  const plan = companyPlan !== undefined ? companyPlan : await planOf(driver);
  return jwt.sign(
    {
      id: driver._id.toString(),
      role: 'driver',
      email: driver.email,
      companyId: driver.companyId ? driver.companyId.toString() : null,
      companyPlan: plan,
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
    const driver = await Driver.findOne({ email: String(email).toLowerCase() });
    if (!driver) return res.status(401).json({ error: 'Nieprawidłowe dane logowania' });
    if (!driver.active) return res.status(403).json({ error: 'Konto kierowcy nieaktywne' });

    const ok = await bcrypt.compare(String(password), driver.passwordHash);
    if (!ok) return res.status(401).json({ error: 'Nieprawidłowe dane logowania' });

    const plan = await planOf(driver);
    const token = await signDriverToken(driver, plan);
    res.json({
      token,
      driver: driver.toPublicJSON(plan),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/driver-auth/me — weryfikacja tokenu, zwraca profil kierowcy ze ŚWIEŻYM planem firmy
router.get('/me', driverRequired, async (req, res, next) => {
  try {
    const driver = await Driver.findById(req.driver.id);
    if (!driver) return res.status(404).json({ error: 'Nie znaleziono kierowcy' });
    res.json({ driver: driver.toPublicJSON(await planOf(driver)) });
  } catch (err) {
    next(err);
  }
});

// POST /api/driver-auth/ack-tracking-notice — kierowca potwierdza, że zapoznał się z informacją
// o śledzeniu lokalizacji podczas realizowanej trasy (jednorazowo, na potrzeby RODO).
router.post('/ack-tracking-notice', driverRequired, async (req, res, next) => {
  try {
    const driver = await Driver.findByIdAndUpdate(
      req.driver.id,
      { trackingNoticeAckAt: new Date() },
      { new: true }
    );
    if (!driver) return res.status(404).json({ error: 'Nie znaleziono kierowcy' });
    res.json({ driver: driver.toPublicJSON(await planOf(driver)) });
  } catch (err) {
    next(err);
  }
});

module.exports = { router, signDriverToken };
