// Jednolita obsługa błędów: ciało zawsze { error: string } (po polsku), opcjonalnie { code }.
// Błędy klienta Mongoose (zły identyfikator, walidacja, duplikat) zwracamy jako 4xx, a nie 500,
// a szczegóły błędów serwera nie wyciekają do odpowiedzi.
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  let status = err.status || err.statusCode || 500;
  let message = err.message || 'Błąd serwera';
  let code = err.code && typeof err.code === 'string' ? err.code : undefined;

  if (err.name === 'CastError') {
    status = 400;
    message = 'Nieprawidłowy identyfikator lub wartość';
  } else if (err.name === 'ValidationError') {
    status = 400;
    message = Object.values(err.errors || {}).map((e) => e.message).join('; ') || 'Nieprawidłowe dane';
  } else if (err.code === 11000) {
    status = 409;
    message = 'Taka wartość już istnieje';
    code = 'DUPLICATE';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Zbyt duże żądanie';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Nieprawidłowy JSON w treści żądania';
  }

  if (status >= 500) {
    console.error('[error]', err);
    message = 'Błąd serwera';
    code = undefined;
  }
  res.status(status).json({ error: message, ...(code ? { code } : {}) });
}

module.exports = errorHandler;
