const express = require('express');
const mongoose = require('mongoose');
const Company = require('../models/Company');
const User = require('../models/User');
const { getOrderModel, clearModelCache } = require('../lib/getOrderModel');
const { getRouteModel, clearRouteModelCache } = require('../lib/getRouteModel');
const { authRequired, requireMinRole } = require('../middleware/auth');
const { requirePremium, clearPlanCache } = require('../middleware/plan');

const router = express.Router();
router.use(authRequired);

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

// Ustawienia planowania z wartościami domyślnymi (starsze firmy nie mają tego pola).
function serializePlanning(planning) {
  return {
    serviceMinutes: Number.isFinite(planning?.serviceMinutes) ? planning.serviceMinutes : 15,
    workdayStart: planning?.workdayStart || '08:00',
    workdayEnd: planning?.workdayEnd || '16:00',
    returnToBase: !!planning?.returnToBase,
  };
}

function serializeHeadquarters(headquarters) {
  if (!headquarters) return null;
  return {
    name: headquarters.name || 'Siedziba firmy',
    address: headquarters.address || '',
    postalCode: headquarters.postalCode || '',
    city: headquarters.city || '',
    country: headquarters.country || 'pl',
    lat: headquarters.lat ?? null,
    lng: headquarters.lng ?? null,
  };
}

// Profil firmy zalogowanego użytkownika. Endpoint jest dostępny także dla
// zwykłego pracownika, bo punkt startowy jest potrzebny do wyświetlania tras.
router.get('/current', async (req, res, next) => {
  try {
    if (!req.user.companyId) {
      return res.status(404).json({ error: 'Użytkownik nie jest przypisany do firmy' });
    }
    const company = await Company.findById(req.user.companyId).lean();
    if (!company) return res.status(404).json({ error: 'Nie znaleziono firmy' });
    res.json({
      id: company._id,
      name: company.name,
      plan: company.plan || 'basic',
      headquarters: serializeHeadquarters(company.headquarters),
      planning: serializePlanning(company.planning),
      // Kluczy API NIE zwracamy — widoczne są tylko raz, przy generowaniu.
      hasApiKey: !!company.apiKey,
      apiKeyCreatedAt: company.apiKeyCreatedAt || null,
      hasGpsKey: !!company.gpsApiKey,
      gpsApiKeyCreatedAt: company.gpsApiKeyCreatedAt || null,
    });
  } catch (err) {
    next(err);
  }
});

// Generuje (lub regeneruje) klucz API dla firmy. Zwraca klucz JEDEN RAZ —
// po odświeżeniu strony widać już tylko fakt jego istnienia.
router.post('/current/api-key', requireMinRole('admin'), async (req, res, next) => {
  try {
    if (!req.user.companyId) {
      return res.status(400).json({ error: 'Administrator nie jest przypisany do firmy' });
    }
    const apiKey = 'otk_' + require('crypto').randomBytes(20).toString('hex');
    const company = await Company.findByIdAndUpdate(
      req.user.companyId,
      { apiKey, apiKeyCreatedAt: new Date() },
      { new: true }
    );
    if (!company) return res.status(404).json({ error: 'Nie znaleziono firmy' });
    res.status(201).json({ apiKey: company.apiKey, apiKeyCreatedAt: company.apiKeyCreatedAt });
  } catch (err) {
    next(err);
  }
});

// Cofa (unieważnia) klucz API. Stary klucz natychmiast przestaje działać.
router.delete('/current/api-key', requireMinRole('admin'), async (req, res, next) => {
  try {
    if (!req.user.companyId) {
      return res.status(400).json({ error: 'Administrator nie jest przypisany do firmy' });
    }
    const company = await Company.findByIdAndUpdate(
      req.user.companyId,
      { apiKey: null, apiKeyCreatedAt: null },
      { new: true }
    );
    if (!company) return res.status(404).json({ error: 'Nie znaleziono firmy' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Admin ustawia wspólny dla firmy początek wszystkich nowych tras.
router.put('/current/headquarters', requireMinRole('admin'), async (req, res, next) => {
  try {
    if (!req.user.companyId) {
      return res.status(400).json({ error: 'Administrator nie jest przypisany do firmy' });
    }
    const { name, address, postalCode, city, country, lat, lng } = req.body || {};
    const latitude = Number(lat);
    const longitude = Number(lng);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
        !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      return res.status(400).json({ error: 'Wskaż prawidłową lokalizację siedziby na mapie' });
    }
    if (!address?.trim() && !city?.trim()) {
      return res.status(400).json({ error: 'Podaj adres lub miasto siedziby' });
    }
    const headquarters = {
      name: name?.trim() || 'Siedziba firmy',
      address: address?.trim() || '',
      postalCode: postalCode?.trim() || '',
      city: city?.trim() || '',
      country: country?.trim().toLowerCase() || 'pl',
      lat: latitude,
      lng: longitude,
    };
    const company = await Company.findByIdAndUpdate(
      req.user.companyId,
      { headquarters },
      { new: true, runValidators: true }
    );
    if (!company) return res.status(404).json({ error: 'Nie znaleziono firmy' });
    res.json({ headquarters: serializeHeadquarters(company.headquarters) });
  } catch (err) {
    next(err);
  }
});

// Admin ustawia wspólne dla firmy parametry planowania tras: przybliżony czas pobytu na
// przystanku, godziny pracy i powrót do siedziby. Używane przy „Zaplanuj mi” i do ETA.
router.put('/current/planning', requireMinRole('admin'), async (req, res, next) => {
  try {
    if (!req.user.companyId) {
      return res.status(400).json({ error: 'Administrator nie jest przypisany do firmy' });
    }
    const { serviceMinutes, workdayStart, workdayEnd, returnToBase } = req.body || {};

    const minutes = Number(serviceMinutes);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 480) {
      return res.status(400).json({ error: 'Czas pobytu na przystanku musi być liczbą całkowitą 1–480 minut' });
    }
    if (!HHMM.test(String(workdayStart)) || !HHMM.test(String(workdayEnd))) {
      return res.status(400).json({ error: 'Godziny pracy podaj w formacie GG:MM (np. 08:00)' });
    }
    if (String(workdayEnd) <= String(workdayStart)) {
      return res.status(400).json({ error: 'Koniec dnia pracy musi być późniejszy niż początek' });
    }
    if (returnToBase !== undefined && typeof returnToBase !== 'boolean') {
      return res.status(400).json({ error: 'Pole „powrót do siedziby” musi być wartością logiczną' });
    }

    const planning = {
      serviceMinutes: minutes,
      workdayStart: String(workdayStart),
      workdayEnd: String(workdayEnd),
      returnToBase: !!returnToBase,
    };
    const company = await Company.findByIdAndUpdate(
      req.user.companyId,
      { planning },
      { new: true, runValidators: true }
    );
    if (!company) return res.status(404).json({ error: 'Nie znaleziono firmy' });
    res.json({ planning: serializePlanning(company.planning) });
  } catch (err) {
    next(err);
  }
});

// Klucz GPS dla lokalizatorów w pojazdach (Premium) — osobny od klucza zamówień.
// Zwracany JEDEN RAZ przy generowaniu; po odświeżeniu widać tylko fakt jego istnienia.
router.post('/current/gps-key', requireMinRole('admin'), requirePremium(), async (req, res, next) => {
  try {
    if (!req.user.companyId) {
      return res.status(400).json({ error: 'Administrator nie jest przypisany do firmy' });
    }
    const gpsApiKey = 'gps_' + require('crypto').randomBytes(20).toString('hex');
    const company = await Company.findByIdAndUpdate(
      req.user.companyId,
      { gpsApiKey, gpsApiKeyCreatedAt: new Date() },
      { new: true }
    );
    if (!company) return res.status(404).json({ error: 'Nie znaleziono firmy' });
    res.status(201).json({ apiKey: company.gpsApiKey, apiKeyCreatedAt: company.gpsApiKeyCreatedAt });
  } catch (err) {
    next(err);
  }
});

router.delete('/current/gps-key', requireMinRole('admin'), async (req, res, next) => {
  try {
    if (!req.user.companyId) {
      return res.status(400).json({ error: 'Administrator nie jest przypisany do firmy' });
    }
    const company = await Company.findByIdAndUpdate(
      req.user.companyId,
      { gpsApiKey: null, gpsApiKeyCreatedAt: null },
      { new: true }
    );
    if (!company) return res.status(404).json({ error: 'Nie znaleziono firmy' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.use(requireMinRole('superadmin'));

// GET /api/companies – lista firm z liczbą userów i zamówień
router.get('/', async (req, res, next) => {
  try {
    const companies = await Company.find({}).sort({ name: 1 });
    const ids = companies.map((c) => c._id);

    // Liczba userów per firma (z kolekcji users)
    const userCounts = await User.aggregate([
      { $match: { companyId: { $in: ids } } },
      { $group: { _id: '$companyId', count: { $sum: 1 } } },
    ]);
    const uMap = Object.fromEntries(userCounts.map((r) => [r._id.toString(), r.count]));

    // Liczba zamówień per firma — każda firma ma własną kolekcję
    const orderCounts = await Promise.all(
      companies.map(async (c) => {
        const Model = await getOrderModel(c._id);
        const count = await Model.countDocuments({});
        return { id: c._id.toString(), count };
      })
    );
    const oMap = Object.fromEntries(orderCounts.map((r) => [r.id, r.count]));

    res.json(companies.map((c) => ({
      id: c._id,
      name: c.name,
      plan: c.plan || 'basic',
      headquarters: serializeHeadquarters(c.headquarters),
      createdAt: c.createdAt,
      userCount: uMap[c._id.toString()] || 0,
      orderCount: oMap[c._id.toString()] || 0,
    })));
  } catch (err) {
    next(err);
  }
});

// POST /api/companies
router.post('/', async (req, res, next) => {
  try {
    const { name, plan } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'Nazwa firmy jest wymagana' });
    const safePlan = plan === 'premium' ? 'premium' : 'basic';
    const company = await Company.create({ name: name.trim(), plan: safePlan });
    res.status(201).json({ id: company._id, name: company.name, plan: company.plan, createdAt: company.createdAt, userCount: 0, orderCount: 0 });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'Firma o tej nazwie już istnieje' });
    next(err);
  }
});

// PATCH /api/companies/:id/plan — zmiana planu firmy (basic <-> premium)
router.patch('/:id/plan', async (req, res, next) => {
  try {
    const { plan } = req.body;
    if (!['basic', 'premium'].includes(plan)) {
      return res.status(400).json({ error: 'Plan musi być "basic" lub "premium"' });
    }
    const company = await Company.findByIdAndUpdate(
      req.params.id,
      { plan },
      { new: true }
    );
    if (!company) return res.status(404).json({ error: 'Nie znaleziono firmy' });
    // Plan jest cache'owany po stronie serwera (middleware/plan.js) — odśwież od razu.
    clearPlanCache(company._id);
    res.json({ id: company._id, name: company.name, plan: company.plan });
  } catch (err) {
    next(err);
  }
});

// PUT /api/companies/:id
router.put('/:id', async (req, res, next) => {
  try {
    const { name } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'Nazwa firmy jest wymagana' });
    const company = await Company.findByIdAndUpdate(req.params.id, { name: name.trim() }, { new: true });
    if (!company) return res.status(404).json({ error: 'Nie znaleziono firmy' });
    // Wyczyść cache — nowa nazwa = nowy slug = nowa kolekcja
    clearModelCache(req.params.id);
    clearRouteModelCache(req.params.id);
    res.json({ id: company._id, name: company.name, createdAt: company.createdAt });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'Firma o tej nazwie już istnieje' });
    next(err);
  }
});

// DELETE /api/companies/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) return res.status(404).json({ error: 'Nie znaleziono firmy' });

    // Pobierz modele przed usunięciem firmy (potrzebujemy nazwy do kolekcji)
    const OrderModel = await getOrderModel(req.params.id);
    const RouteModel = await getRouteModel(req.params.id);

    await Company.findByIdAndDelete(req.params.id);
    await User.updateMany({ companyId: req.params.id }, { companyId: null });

    // Usuń kolekcje zamówień i tras tej firmy z MongoDB
    for (const Model of [OrderModel, RouteModel]) {
      try {
        await Model.collection.drop();
      } catch (e) {
        // Kolekcja może nie istnieć — ignoruj błąd
        if (e.codeName !== 'NamespaceNotFound') console.warn('Nie można usunąć kolekcji:', e.message);
      }
    }

    // Wyczyść cache modeli
    clearModelCache(req.params.id);
    clearRouteModelCache(req.params.id);

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
