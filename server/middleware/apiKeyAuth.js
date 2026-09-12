const Company = require('../models/Company');

// Autoryzacja przez klucz API (integracja z aplikacjami zewnętrznymi).
//
// Klucz czytamy z nagłówka:
//   X-Api-Key: <klucz>
// albo dla wygody z:
//   Authorization: Bearer <klucz>
//
// Po znalezieniu firmy ustawia req.company na jej dokument (Mongoose lean).
// Niezależny od JWT — aplikacje zewnętrzne nie potrzebują konta użytkownika.
async function apiKeyRequired(req, res, next) {
  try {
    const header = req.headers['x-api-key'];
    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const key = header || bearer;

    if (!key || typeof key !== 'string') {
      return res.status(401).json({ error: 'Brak klucza API. Podaj nagłówek X-Api-Key.' });
    }

    const company = await Company.findOne({ apiKey: key }).lean();
    if (!company) {
      return res.status(401).json({ error: 'Nieprawidłowy klucz API' });
    }

    req.company = company;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { apiKeyRequired };
