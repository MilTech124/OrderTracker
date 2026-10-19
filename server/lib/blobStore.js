// Cienka warstwa nad Vercel Blob dla zdjęć dowodu dostawy. Pliki są PRYWATNE (access: 'private'): odczyt tylko
// z serwera (token BLOB_READ_WRITE_TOKEN), więc adres pliku nie wycieka, a zdjęcie widzi wyłącznie uwierzytelniony dyspozytor.
// Osobny moduł, żeby testy i mock mogły go podmienić (zob. setBlobClient).

let client = null;

function defaultClient() {
  // leniwie: serwer startuje i bez tokena (np. lokalnie); błąd dopiero przy próbie użycia
  return require('@vercel/blob');
}

function blob() {
  return client || defaultClient();
}

function storageError() {
  const err = new Error('Magazyn zdjęć nie jest skonfigurowany (brak BLOB_READ_WRITE_TOKEN)');
  err.status = 503;
  err.code = 'STORAGE_NOT_CONFIGURED';
  return err;
}

function ensureConfigured() {
  if (!client && !process.env.BLOB_READ_WRITE_TOKEN) throw storageError();
}

// Zapis: ta sama ścieżka nadpisuje (ponowienie wysyłki o tym samym X-Upload-Id nie tworzy duplikatu).
async function putPhoto(pathname, buffer) {
  ensureConfigured();
  await blob().put(pathname, buffer, {
    access: 'private',
    contentType: 'image/jpeg',
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}

// Odczyt: { stream (web ReadableStream), contentType, size } albo null, gdy pliku nie ma.
async function getPhoto(pathname) {
  ensureConfigured();
  const result = await blob().get(pathname, { access: 'private' });
  if (!result || !result.stream) return null;
  return {
    stream: result.stream,
    contentType: result.blob?.contentType || 'image/jpeg',
    size: result.blob?.size ?? null,
  };
}

// Usuwanie jest „best effort”: brak pliku lub chwilowy błąd nie powinien psuć zapytania.
async function deletePhotos(pathnames) {
  const list = (pathnames || []).filter(Boolean);
  if (!list.length || (!client && !process.env.BLOB_READ_WRITE_TOKEN)) return;
  try {
    await blob().del(list);
  } catch (err) {
    console.warn('Usuwanie zdjęć z Blob nie powiodło się:', err.message);
  }
}

function setBlobClient(fake) {
  client = fake;
}

module.exports = { putPhoto, getPhoto, deletePhotos, setBlobClient };
