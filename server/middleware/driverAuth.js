const jwt = require('jsonwebtoken');
const { TtlCache } = require('../lib/ttlCache');

// Stan konta kierowcy sprawdzamy w bazie co najwyżej raz na 30 s (cache per instancja),
// żeby dezaktywowany kierowca tracił dostęp praktycznie od razu, a każdy zapis pozycji
// GPS nie kosztował dodatkowego zapytania.
const driverCache = new TtlCache({ ttlMs: 30_000, max: 2000 });

async function loadDriverState(id) {
  const cached = driverCache.get(id);
  if (cached) return cached;
  const Driver = require('../models/Driver');
  const doc = await Driver.findById(id).select('active companyId').lean();
  const state = doc
    ? { active: !!doc.active, companyId: doc.companyId ? doc.companyId.toString() : null }
    : { active: false, companyId: null, missing: true };
  driverCache.set(id, state);
  return state;
}

function clearDriverCache(id) {
  if (id) driverCache.delete(id.toString());
  else driverCache.clear();
}

// Middleware autoryzacji dla kierowców — osobny JWT z claimem { role: 'driver' }.
// `req.driver` = { id, companyId, email }. companyId pochodzi z bazy (nie z tokenu).
async function driverRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Brak tokenu kierowcy' });
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return res.status(401).json({ error: 'Nieprawidłowy token kierowcy' });
  }
  if (payload.role !== 'driver') {
    return res.status(403).json({ error: 'Token nie jest tokenem kierowcy' });
  }
  try {
    const state = await loadDriverState(payload.id);
    if (!state.active) {
      return res.status(401).json({ error: 'Konto kierowcy jest nieaktywne lub usunięte' });
    }
    req.driver = {
      id: payload.id,
      companyId: state.companyId,
      email: payload.email,
    };
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { driverRequired, clearDriverCache };
