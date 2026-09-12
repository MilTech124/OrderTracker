/**
 * Geokodowanie przez Nominatim (OpenStreetMap) — wersja serwerowa.
 *
 * Port logiki z client/src/lib/geocode.js do CommonJS (klient jest modułem ES
 * i nie da się go require() po stronie serwera). Używane przez endpoint
 * integracyjny POST /api/integration/orders do ustalania współrzędnych GPS
 * z adresu przesłanego przez aplikację zewnętrzną.
 *
 * Kolejność prób (z parametrem countrycodes=<code>):
 *  1. Strukturalne: street + postalcode + city
 *  2. Strukturalne: street + city (bez kodu)
 *  3. Strukturalne: postalcode + city (bez ulicy)
 *  4. Strukturalne: city
 *  5. Wolne zapytanie: pełny adres + nazwa kraju
 *  6. Wolne zapytanie: samo miasto + nazwa kraju
 *
 * Zgodność z polityką Nominatim:
 *  - GLOBALNA kolejka: maks. 1 żądanie / ~1,1 s.
 *  - Ponawianie z odczekaniem przy HTTP 429/503.
 *  - Cache wyników w pamięci.
 *  - Nagłówek User-Agent (wymóg Nominatim dla wywołań spoza przeglądarki).
 */

// Pełne nazwy krajów — minimalny zestaw dla wolnych zapytań (q).
const COUNTRY_NAMES = {
  pl: 'Polska',
  de: 'Niemcy',
  cz: 'Czechy',
  sk: 'Słowacja',
  ua: 'Ukraina',
  lt: 'Litwa',
  by: 'Białoruś',
  fr: 'Francja',
  gb: 'Wielka Brytania',
  nl: 'Holandia',
  be: 'Belgia',
  it: 'Włochy',
  es: 'Hiszpania',
  at: 'Austria',
  ch: 'Szwajcaria',
  hu: 'Węgry',
  ro: 'Rumunia',
};
const DEFAULT_COUNTRY = 'pl';

const NOMINATIM = 'https://nominatim.openstreetmap.org/search';
const MIN_INTERVAL = 1100; // ms — bezpieczny margines ponad limit 1 req/s
const USER_AGENT = process.env.NOMINATIM_USER_AGENT || 'OrderTracker/1.0 (integration)';

// ── Globalny throttle ───────────────────────────────────────────────────────
// Łańcuch obietnic gwarantuje, że WSZYSTKIE żądania do Nominatim są od siebie
// oddalone o >= MIN_INTERVAL, niezależnie od liczby równoległych wywołań.
let lastRequestAt = 0;
let queue = Promise.resolve();

function schedule(task) {
  const run = queue.then(async () => {
    const wait = lastRequestAt + MIN_INTERVAL - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastRequestAt = Date.now();
    return task();
  });
  // utrzymuj łańcuch nawet gdy zadanie rzuci błędem
  queue = run.then(() => {}, () => {});
  return run;
}

// ── Pojedyncze żądanie z ponawianiem ────────────────────────────────────────
async function nominatimFetch(params, { retries = 2 } = {}) {
  const qs = new URLSearchParams({
    format: 'json',
    limit: '1',
    'accept-language': 'pl',
    ...params,
  });

  for (let attempt = 0; ; attempt++) {
    const res = await schedule(() =>
      fetch(`${NOMINATIM}?${qs}`, {
        headers: {
          'Accept-Language': 'pl,en;q=0.9',
          'User-Agent': USER_AGENT,
        },
      })
    );
    if (res.ok) return res.json();

    // Przeciążenie / limit — odczekaj i ponów (backoff: 1,5 s, 3 s, …)
    if ((res.status === 429 || res.status === 503) && attempt < retries) {
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      continue;
    }
    throw new Error(`Nominatim HTTP ${res.status}`);
  }
}

function parseResult(data) {
  if (!Array.isArray(data) || data.length === 0) return null;
  return {
    lat: parseFloat(data[0].lat),
    lng: parseFloat(data[0].lon),
    displayName: data[0].display_name,
  };
}

// ── Cache wyników w pamięci ──────────────────────────────────────────────────
// Wartość: obiekt {lat,lng,displayName} gdy znaleziono, null gdy serwer
// jednoznacznie nic nie zwrócił. Błędów sieci/HTTP NIE cache'ujemy.
const cache = new Map();

/**
 * Geokoduje adres do współrzędnych GPS.
 *
 * W przeciwieństwie do wersji klienckiej, NIE rzuca błędu gdy nie znajdzie
 * adresu — zwraca null. Wywołujący (endpoint integracyjny) decyduje, co zrobić
 * z brakiem wyniku (u nas: zapis zamówienia bez pina).
 *
 * @param {object} input
 * @param {string} [input.address]  - ulica + numer
 * @param {string} [input.city]
 * @param {string} [input.postalCode]
 * @param {string} [input.country]  - kod ISO (np. 'pl'), domyślnie 'pl'
 * @returns {Promise<{lat:number,lng:number,displayName?:string}|null>}
 */
async function geocodeAddress({ address, city, postalCode, country = DEFAULT_COUNTRY }) {
  const street = (address || '').trim();
  const cityTrim = (city || '').trim();
  const postal = (postalCode || '').trim();
  const cc = (country || DEFAULT_COUNTRY).toLowerCase();
  const countryFullName = COUNTRY_NAMES[cc] || country.toUpperCase();

  if (!cityTrim && !street && !postal) return null;

  const cacheKey = [cc, postal, cityTrim, street].join('|').toLowerCase();
  if (cache.has(cacheKey)) return cache.get(cacheKey) || null;

  const attempts = [];

  if (street && (postal || cityTrim)) {
    attempts.push({ street, postalcode: postal, city: cityTrim, countrycodes: cc });
  }
  if (street && cityTrim) {
    attempts.push({ street, city: cityTrim, countrycodes: cc });
  }
  if (cityTrim && postal) {
    attempts.push({ postalcode: postal, city: cityTrim, countrycodes: cc });
  }
  if (cityTrim) {
    attempts.push({ city: cityTrim, countrycodes: cc });
  }

  const freeQuery = [street, postal, cityTrim, countryFullName].filter(Boolean).join(', ');
  if (freeQuery.trim()) {
    attempts.push({ q: freeQuery, countrycodes: cc });
  }
  if (cityTrim) {
    attempts.push({ q: `${cityTrim}, ${countryFullName}` });
  }

  let hadError = false;

  for (const params of attempts) {
    try {
      const data = await nominatimFetch(params);
      const result = parseResult(data);
      if (result) {
        cache.set(cacheKey, result);
        return result;
      }
    } catch (err) {
      hadError = true;
    }
    // Odstęp między próbami zapewnia globalny throttle (schedule).
  }

  // Zapamiętaj "nie znaleziono" tylko gdy serwer realnie odpowiadał.
  if (!hadError) cache.set(cacheKey, null);
  return null;
}

module.exports = { geocodeAddress, COUNTRY_NAMES, DEFAULT_COUNTRY };
