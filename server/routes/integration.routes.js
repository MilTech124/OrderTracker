const express = require('express');
const mongoose = require('mongoose');
const { apiKeyRequired } = require('../middleware/apiKeyAuth');
const { getOrderModel } = require('../lib/getOrderModel');
const { geocodeAddress } = require('../lib/nominatim');
const User = require('../models/User');

const router = express.Router();

// Wszystkie endpointy integracyjne autoryzowane kluczem API (nie JWT).
router.use(apiKeyRequired('orders'));

const VALID_STATUSES = ['nowe', 'w_trakcie', 'w_trasie', 'dostarczone', 'anulowane'];

// POST /api/integration/orders
//
// Tworzy zamówienie w kolekcji firmy powiązanej z kluczem API.
// Adres (bez współrzędnych) jest automatycznie geokodowany przez Nominatim;
// jeśli geokodowanie się nie uda, zamówienie i tak zostaje zapisane (bez pina).
//
// Odpowiedź 201 (zwięzła — wystarcza aplikacji zewnętrznej):
//   { id, title, status, addressGeocoded, lat, lng, createdAt }
router.post('/', async (req, res, next) => {
  try {
    const b = req.body || {};
    const title = typeof b.title === 'string' ? b.title.trim() : '';
    if (!title) {
      return res.status(400).json({ error: 'Pole "title" jest wymagane' });
    }

    const companyId = req.company._id;

    // Pole userId jest wymagane w schemacie zamówienia, ale zamówienia z integracji
    // nie mają konkretnego autora-użytkownika. Przypisujemy admina firmy (lub
    // dowolnego jej pracownika), żeby nie modyfikować schematu i zachować zgodność
    // z istniejącymi filtrami buildScopeFilter().
    const owner = await User.findOne({ companyId, role: 'admin' }).lean()
      || await User.findOne({ companyId }).lean();
    if (!owner) {
      return res.status(500).json({
        error: 'Firma nie ma żadnego użytkownika-admina. Dodaj administratora w panelu.',
      });
    }

    // ── Geokodowanie ──────────────────────────────────────────────────────────
    let location = undefined;
    let addressGeocoded = false;

    const hasExplicitCoords =
      typeof b.lat === 'number' && typeof b.lng === 'number' &&
      isFinite(b.lat) && isFinite(b.lng);

    if (hasExplicitCoords) {
      // Aplikacja zewnętrzna podała własne współrzędne — szanujemy je.
      location = { type: 'Point', coordinates: [b.lng, b.lat] };
      addressGeocoded = true;
    } else {
      const street = (b.address || '').trim();
      const city = (b.city || '').trim();
      const postal = (b.postalCode || '').trim();
      const country = (b.country || 'pl').toString().toLowerCase();

      if (street || city || postal) {
        const geo = await geocodeAddress({ address: street, city, postalCode: postal, country });
        if (geo) {
          location = { type: 'Point', coordinates: [geo.lng, geo.lat] };
          addressGeocoded = true;
        }
        // geo === null → geokodowanie nie udało się; zapisujemy bez pina.
      }
      // Brak jakiegokolwiek adresu → bez wywołania Nominatim, bez pina.
    }

    const status = VALID_STATUSES.includes(b.status) ? b.status : 'nowe';
    const submittedByName = typeof b.submittedByName === 'string'
      ? Array.from(b.submittedByName.trim().replace(/\s+/gu, ' ')).slice(0, 120).join('').trimEnd()
      : '';

    // Opcjonalny czas na miejscu (min) — nadpisuje domyślny czas pobytu firmy (np. montaż).
    let serviceMinutes = null;
    if (b.serviceMinutes !== undefined && b.serviceMinutes !== null && b.serviceMinutes !== '') {
      const n = Number(b.serviceMinutes);
      if (!Number.isFinite(n) || n < 0 || n > 600) {
        return res.status(400).json({ error: 'Pole "serviceMinutes" musi być liczbą od 0 do 600' });
      }
      serviceMinutes = Math.round(n);
    }

    const doc = {
      userId: owner._id,
      companyId,
      title,
      firstName: typeof b.firstName === 'string' ? b.firstName : '',
      lastName: typeof b.lastName === 'string' ? b.lastName : '',
      phone: typeof b.phone === 'string' ? b.phone : '',
      postalCode: typeof b.postalCode === 'string' ? b.postalCode : '',
      city: typeof b.city === 'string' ? b.city : '',
      address: typeof b.address === 'string' ? b.address : '',
      country: typeof b.country === 'string' ? b.country.toLowerCase() : 'pl',
      deliveryDate: b.deliveryDate ? new Date(b.deliveryDate) : undefined,
      details: typeof b.details === 'string' ? b.details : '',
      submittedByName,
      amount: b.amount != null && b.amount !== '' ? Number(b.amount) : null,
      serviceMinutes,
      status,
      ...(location ? { location } : {}),
    };

    const OrderModel = await getOrderModel(companyId);
    const order = await OrderModel.create(doc);

    const [lng, lat] = order.location?.coordinates || [];
    res.status(201).json({
      id: order._id,
      title: order.title,
      status: order.status,
      addressGeocoded,
      lat: lat ?? null,
      lng: lng ?? null,
      createdAt: order.createdAt,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
