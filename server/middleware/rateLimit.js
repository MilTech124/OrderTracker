const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

// Limity żądań liczone w pamięci instancji. Na Vercel (serverless) każda instancja ma
// własny licznik, więc to ochrona „best effort” (spowalnia zgadywanie haseł i zalewanie
// endpointów), a nie twardy limit globalny. Wymaga app.set('trust proxy', 1) w index.js.

function limiter({ windowMs, limit, message, keyGenerator, skipSuccessfulRequests = false }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipSuccessfulRequests,
    message: { error: message, code: 'RATE_LIMITED' },
    ...(keyGenerator ? { keyGenerator } : {}),
  });
}

// Logowanie/rejestracja: liczymy tylko nieudane próby (błędne hasło), z IP klienta.
const loginLimiter = limiter({
  windowMs: 15 * 60_000,
  limit: 20,
  skipSuccessfulRequests: true,
  message: 'Zbyt wiele nieudanych prób logowania. Spróbuj ponownie za kilka minut.',
});

const registerLimiter = limiter({
  windowMs: 60 * 60_000,
  limit: 20,
  message: 'Zbyt wiele prób rejestracji z tego adresu. Spróbuj ponownie później.',
});

// Integracje po kluczu API (zamówienia, lokalizatory GPS): limit na klucz.
const integrationLimiter = limiter({
  windowMs: 60_000,
  limit: 600,
  message: 'Przekroczono limit żądań dla tego klucza API. Zwolnij i spróbuj ponownie za chwilę.',
  keyGenerator: (req) => {
    const key = req.headers['x-api-key'];
    return typeof key === 'string' && key ? `key:${key}` : ipKeyGenerator(req.ip);
  },
});

// Pozycje GPS z telefonu kierowcy: limit na kierowcę (po autoryzacji).
const driverPositionLimiter = limiter({
  windowMs: 60_000,
  limit: 120,
  message: 'Zbyt wiele raportów pozycji. Aplikacja ponowi wysyłkę za chwilę.',
  keyGenerator: (req) => (req.driver?.id ? `driver:${req.driver.id}` : ipKeyGenerator(req.ip)),
});

module.exports = { loginLimiter, registerLimiter, integrationLimiter, driverPositionLimiter };
