const Company = require('../models/Company');

// Autoryzacja przez klucz API (integracje z aplikacjami zewnętrznymi i lokalizatorami GPS).
//
// Klucz czytamy z nagłówka:
//   X-Api-Key: <klucz>
// albo dla wygody z:
//   Authorization: Bearer <klucz>
//
// scope wybiera pole firmy z kluczem:
//   'orders' (domyślnie) → Company.apiKey      (POST /api/integration/orders)
//   'gps'                → Company.gpsApiKey   (POST /api/integration/gps/*)
// Klucze są rozdzielone, więc wyciek jednego nie daje dostępu do drugiej integracji.
//
// Po znalezieniu firmy ustawia req.company na jej dokument (Mongoose lean).
// Niezależny od JWT — aplikacje zewnętrzne nie potrzebują konta użytkownika.
const KEY_FIELD = { orders: 'apiKey', gps: 'gpsApiKey' };

function apiKeyRequired(scope = 'orders') {
  const field = KEY_FIELD[scope];
  if (!field) throw new Error(`apiKeyRequired: nieznany zakres "${scope}"`);

  return async function apiKeyMiddleware(req, res, next) {
    try {
      const header = req.headers['x-api-key'];
      const authHeader = req.headers.authorization || '';
      const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
      const key = header || bearer;

      if (!key || typeof key !== 'string') {
        return res.status(401).json({ error: 'Brak klucza API. Podaj nagłówek X-Api-Key.' });
      }

      const company = await Company.findOne({ [field]: key }).lean();
      if (!company) {
        return res.status(401).json({ error: 'Nieprawidłowy klucz API' });
      }

      req.company = company;
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = { apiKeyRequired };
