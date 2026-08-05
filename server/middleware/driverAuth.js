const jwt = require('jsonwebtoken');

// Middleware autoryzacji dla kierowców — osobny JWT z claimem { role: 'driver' }.
// `req.driver` = { id, companyId, email }.
function driverRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Brak tokenu kierowcy' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.role !== 'driver') {
      return res.status(403).json({ error: 'Token nie jest tokenem kierowcy' });
    }
    req.driver = {
      id: payload.id,
      companyId: payload.companyId || null,
      email: payload.email,
    };
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Nieprawidłowy token kierowcy' });
  }
}

module.exports = { driverRequired };
