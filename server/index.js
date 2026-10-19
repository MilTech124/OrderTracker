require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const connectDB = require('./db');
const authRoutes = require('./routes/auth.routes');
const ordersRoutes = require('./routes/orders.routes');
const usersRoutes = require('./routes/users.routes');
const companiesRoutes = require('./routes/companies.routes');
const vehiclesRoutes = require('./routes/vehicles.routes');
const plannedRoutesRoutes = require('./routes/plannedRoutes.routes');
const driversRoutes = require('./routes/drivers.routes');
const driverAuthRoutes = require('./routes/driverAuth.routes').router;
const driverTrackingRoutes = require('./routes/driverTracking.routes');
const integrationRoutes = require('./routes/integration.routes');
const gpsRoutes = require('./routes/gps.routes');
const errorHandler = require('./middleware/errorHandler');
const { loginLimiter, registerLimiter, integrationLimiter } = require('./middleware/rateLimit');

const app = express();

// Za proxy (Vercel/Render) prawdziwy adres klienta jest w X-Forwarded-For — potrzebny
// limitom żądań. Jeden poziom proxy.
app.set('trust proxy', 1);

// Na Vercel (serverless) łączymy z DB przy każdym żądaniu — db.js cachuje połączenie
// Lokalnie łączymy raz przy starcie serwera
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

// API zwraca wyłącznie JSON — CSP nie ma tu znaczenia; ważne są pozostałe nagłówki
// bezpieczeństwa. CORP „cross-origin”, bo klient w trybie dev działa na innym porcie.
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));

const normalizeOrigin = (origin) => String(origin || '').trim().replace(/\/+$/, '').toLowerCase();
const ALLOWED_ORIGINS = [
  ...String(process.env.CLIENT_ORIGIN || '').split(','),
  'http://localhost:5173',
].map(normalizeOrigin).filter(Boolean);

app.use(
  cors({
    origin: (origin, cb) => {
      // Na Vercel frontend i backend są na tym samym domenie — przepuszczamy wszystko
      if (process.env.VERCEL) return cb(null, true);
      // Brak nagłówka Origin (np. curl, ten sam origin) lub dokładne dopasowanie z listy
      // (wcześniej było startsWith, które przepuszczało np. http://localhost:5173.evil.com).
      if (!origin || ALLOWED_ORIGINS.includes(normalizeOrigin(origin))) {
        cb(null, true);
      } else {
        const err = new Error(`CORS: origin ${origin} nie jest dozwolony`);
        err.status = 403;
        cb(err);
      }
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => res.json({ ok: true }));

// Spowolnienie zgadywania haseł i masowej rejestracji.
app.use('/api/auth/login', loginLimiter);
app.use('/api/driver-auth/login', loginLimiter);
app.use('/api/auth/register', registerLimiter);
// Integracje po kluczu API (zamówienia i lokalizatory GPS).
app.use('/api/integration', integrationLimiter);

app.use('/api/auth', authRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/companies', companiesRoutes);
app.use('/api/vehicles', vehiclesRoutes);
app.use('/api/routes', plannedRoutesRoutes);
app.use('/api/drivers', driversRoutes);
app.use('/api/driver-auth', driverAuthRoutes);
app.use('/api/driver', driverTrackingRoutes);
app.use('/api/integration/orders', integrationRoutes);
app.use('/api/integration/gps', gpsRoutes);

app.use(errorHandler);

// Lokalnie: uruchom serwer HTTP
// Na Vercel: plik jest importowany jako serverless function, listen() nie potrzebne
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 4000;
  app.listen(PORT, () => console.log(`Server na :${PORT}`));
}

// Vercel importuje ten moduł i używa wyeksportowanego `app`
module.exports = app;
