# Integracja API — wysyłanie zamówień do Order-trackera

Ten dokument opisuje, jak podłączyć **inną aplikację** (sklep internetowy, system
ERP, CRM, formularz na stronie) tak, aby jednym przyciskiem wysyłać zamówienia
do Order-trackera, gdzie zostaną zapisane i wyświetlone na mapie.

---

## Spis treści

1. [Jak to działa (w skrócie)](#1-jak-to-działa-w-skrócie)
2. [Jak uzyskać klucz API](#2-jak-uzyskać-klucz-api)
3. [Endpoint](#3-endpoint)
4. [Nagłówki](#4-nagłówki)
5. [Pola zamówienia (co wysyłać)](#5-pola-zamówienia-co-wysyłać)
6. [Jak działa geokodowanie adresu](#6-jak-działa-geokodowanie-adresu)
7. [Odpowiedzi serwera](#7-odpowiedzi-serwera)
8. [Przykłady kodu (gotowe do skopiowania)](#8-przykłady-kodu-gotowe-do-skopiowania)
   - [cURL](#curl)
   - [PHP](#php)
   - [JavaScript (fetch)](#javascript-fetch)
   - [JavaScript (axios)](#javascript-axios)
   - [Python](#python)
9. [Jak dodać przycisk „Wyślij do Order-trackera"](#9-jak-dodać-przycisk-wyślij-do-order-trackera)
10. [Uwagi praktyczne](#10-uwagi-praktyczne)
11. [Możliwe rozszerzenia w przyszłości](#11-możliwe-rozszerzenia-w-przyszłości)

---

## 1. Jak to działa (w skrócie)

```
┌─────────────────────┐     POST + X-Api-Key     ┌─────────────────────┐
│  Twoja aplikacja    │  ──────────────────────► │   Order-tracker     │
│  (sklep / ERP / CRM)│   { title, adres, ... }  │                     │
└─────────────────────┘                          │  1. sprawdza klucz  │
                                                  │  2. zapisuje zamów. │
                  ◄────────────────────────────  │  3. geokoduje adres │
┌─────────────────────┐     201 Created           │     (Nominatim)     │
│  Twoja aplikacja    │  { id, addressGeocoded }  └─────────────────────┘
│  dostaje ID         │
└─────────────────────┘
```

W Twojej aplikacji robisz **jeden adres HTTP** (POST) z danymi zamówienia.
Order-tracker przyjmuje je, sam ustala współrzędne GPS z adresu (żeby pokazać
pin na mapie) i zwraca ID nowego zamówienia. To wszystko.

---

## 2. Jak uzyskać klucz API

Klucz generuje **administrator firmy** w panelu Order-trackera:

1. Zaloguj się do Order-trackera jako administrator.
2. Wejdź w **Ustawienia** (ikona zębatki).
3. W sekcji **„Zarządzanie firmą"** znajdź blok **„Klucz API — integracja"**.
4. Kliknij **„Wygeneruj klucz API"**.
5. Klucz pojawi się raz w polu tekstowym (format `otk_xxxxxxxxx...`).
   **Skopiuj go natychmiast** — nie będzie więcej pokazany.

> ⚠️ Traktuj klucz jak hasło. Kto go zna, może wysyłać zamówienia do Twojego
> konta. Nie umieszczaj go w publicznym kodzie (np. w plikach frontendu
> wysyłanych do przeglądarki) — używaj go tylko po stronie serwera.

Klucz można w każdej chwili **cofnąć** lub **wygenerować nowy** (stary przestaje
działać natychmiast).

---

## 3. Endpoint

| Metoda | URL |
|--------|-----|
| `POST` | `https://www.ordertracker.eu/api/integration/orders` |


---

## 4. Nagłówki

| Nagłówek | Wartość | Wymagany |
|----------|---------|----------|
| `X-Api-Key` | Twój klucz API (np. `otk_abc123...`) | **TAK** |
| `Content-Type` | `application/json` | **TAK** |

> Alternatywnie klucz można wysłać jako `Authorization: Bearer <klucz>`
> (przydatne w bibliotekach, które wymuszają ten nagłówek). Preferowany jest
> jednak nagłówek `X-Api-Key`.

---

## 5. Pola zamówienia (co wysyłać)

Wysyłasz obiekt JSON z poniższymi polami. **Tylko `title` jest wymagane.**

| Pole | Wymagane | Typ | Domyślnie | Opis |
|------|----------|-----|-----------|------|
| `title` | ✅ **TAK** | string | — | Nazwa lub numer zamówienia, np. `"ZAM/2026/1234"`. Bez tego — błąd 400. |
| `firstName` | nie | string | `""` | Imię klienta / odbiorcy. |
| `lastName` | nie | string | `""` | Nazwisko klienta. |
| `phone` | nie | string | `""` | Numer telefonu. |
| `postalCode` | **zalecane** | string | `""` | Kod pocztowy, np. `"00-123"`. Ważne dla dokładnego geokodowania. |
| `city` | **zalecane** | string | `""` | Miasto, np. `"Warszawa"`. Ważne dla geokodowania. |
| `address` | **zalecane** | string | `""` | Ulica i numer, np. `"ul. Marszałkowska 10"`. Ważne dla geokodowania. |
| `country` | nie | string | `"pl"` | Kod kraju (ISO 3166-1 alfa-2), np. `"pl"`, `"de"`, `"cz"`. |
| `deliveryDate` | nie | string (data ISO) | — | Planowana data dostawy, np. `"2026-08-15"`. |
| `details` | nie | string | `""` | Opis i uwagi do zamówienia. Lista wyświetla tekst pod przyciskiem „Szczegóły zamówienia” z zachowaniem podziału na wiersze. |
| `status` | nie | string | `"nowe"` | Początkowy status. Wartość `reklamacja` oznacza „Reklamacje” i udostępnia zamówienie do planowania tras. |
| `submittedByName` | nie | string | `""` | Nazwa pracownika, który wysłał zamówienie. Na liście pojawia się jako „Wysłał(a)”. Maksymalnie 120 znaków. Pole służy wyłącznie do wyświetlania. |
| `amount` | nie | number | `null` | Kwota zamówienia (np. `149.90`). |
| `serviceMinutes` | nie | number (0–600) | `null` | Przybliżony czas pobytu u klienta w minutach (np. `90` dla montażu). Gdy pominięty, planer trasy używa domyślnego czasu pobytu z Ustawień firmy. |
| `lat`, `lng` | nie | number | automatycznie | Współrzędne GPS. **Pomiń** — serwer sam ustala z adresu. |

Partnerstal przekazuje w `details` numer PST, szerokość i głębokość garażu, kolor ścian, typ spadu oraz liczbę i typy bram. Użyj sekwencji `\n` w JSON, aby rozdzielić parametry i uwagi na osobne wiersze. W wydruku zapisanej trasy ten opis pojawia się w kolumnie „Uwagi” przy danym przystanku.

### Minimalne zamówienie (tylko wymagane pole)

```json
{
  "title": "ZAM/2026/0001"
}
```

### Pełne zamówienie

```json
{
  "title": "ZAM/2026/1234",
  "firstName": "Jan",
  "lastName": "Kowalski",
  "phone": "+48 600 100 200",
  "postalCode": "00-123",
  "city": "Warszawa",
  "address": "ul. Marszałkowska 10",
  "country": "pl",
  "deliveryDate": "2026-08-15",
  "details": "Dostawa do portu, piętro 2",
  "amount": 149.90
}
```

> 💡 **Pola adresowe są oznaczone „zalecane", nie „wymagane"** — zamówienie
> zostanie zapisane nawet bez nich. Ale bez adresu serwer nie ustali pinu na
> mapie (zob. punkt 6). Im pełniejszy adres, tym dokładniejsza lokalizacja.

---

## 6. Jak działa geokodowanie adresu

Jeśli w zamówieniu **nie podasz** `lat`/`lng` (zwykła sytuacja), serwer sam
zamienia adres na współrzędne GPS przez darmową usługę [Nominatim /
OpenStreetMap](https://nominatim.openstreetmap.org/), aby wyświetlić pin na
mapie.

- Serwer probuje kilku strategii: ulica+kod+miasto → ulica+miasto → kod+miasto →
  samo miasto → pełny tekst → miasto+kraj.
- **Im pełniejszy adres, tym dokładniejszy pin.**
- Jeśli Nominatim nie znajdzie adresu (np. literówka, niepełny adres) —
  **zamówienie i tak zostaje zapisane**, ale bez pina na mapie. W odpowiedzi
  dostaniesz `addressGeocoded: false` — wtedy możesz poprawić adres i wysłać
  ponownie, albo ustawić pin ręcznie w panelu.

W odpowiedzi pola `lat`/`lng` mówią, czy udało się geokodować:

```json
{ "addressGeocoded": true,  "lat": 52.2297, "lng": 21.0122 }   // ✅ ok
{ "addressGeocoded": false, "lat": null,    "lng": null }       // ⚠️ bez pina
```

> ⏱️ Geokodowanie ma limit ok. **1 zamówienia na sekundę** (polityka Nominatim).
> Jeśli wysyłasz wiele zamówień (np. import zbiorczy), rozsyp je w czasie albo
> podawaj własne `lat`/`lng` — wtedy limit nie obowiązuje.

---

## 7. Odpowiedzi serwera

### ✅ 201 Created — sukces

```json
{
  "id": "668b1f2e8a9b3c0012a4d5e6",
  "title": "ZAM/2026/1234",
  "status": "nowe",
  "addressGeocoded": true,
  "lat": 52.2297,
  "lng": 21.0122,
  "createdAt": "2026-08-07T10:30:00.000Z"
}
```

| Kod | Znaczenie | Kiedy |
|-----|-----------|-------|
| **201** | Sukces — zamówienie utworzone | Klucz poprawny, `title` obecny. |
| **400** | Błąd danych | Brak pola `title` lub jest puste. |
| **401** | Nieautoryzowano | Brak nagłówka `X-Api-Key`, błędny lub cofnięty klucz. |
| **500** | Błąd serwera | Np. firma nie ma użytkownika-admina. Spróbuj ponownie / skontaktuj się z obsługą. |

### Przykładowe błędy

400 — brak title:
```json
{ "error": "Pole \"title\" jest wymagane" }
```

401 — błędny klucz:
```json
{ "error": "Nieprawidłowy klucz API" }
```

401 — brak klucza:
```json
{ "error": "Brak klucza API. Podaj nagłówek X-Api-Key." }
```

---

## 8. Przykłady kodu (gotowe do skopiowania)

Pamiętaj podstawić `otk_...` — Twój klucz API.

### cURL

**Minimalne zamówienie:**
```bash
curl -X POST https://www.ordertracker.eu/api/integration/orders \
  -H "X-Api-Key: otk_TWOJ_KLUCZ" \
  -H "Content-Type: application/json" \
  -d '{"title": "ZAM/2026/0001"}'
```

**Pełne zamówienie:**
```bash
curl -X POST https://www.ordertracker.eu/api/integration/orders \
  -H "X-Api-Key: otk_TWOJ_KLUCZ" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "ZAM/2026/1234",
    "firstName": "Jan",
    "lastName": "Kowalski",
    "phone": "+48 600 100 200",
    "postalCode": "00-123",
    "city": "Warszawa",
    "address": "ul. Marszałkowska 10",
    "deliveryDate": "2026-08-15",
    "amount": 149.90
  }'
```

### PHP

**Przez cURL (zalecane):**
```php
<?php
$payload = [
  'title'      => 'ZAM/2026/1234',
  'firstName'  => 'Jan',
  'lastName'   => 'Kowalski',
  'phone'      => '+48 600 100 200',
  'postalCode' => '00-123',
  'city'       => 'Warszawa',
  'address'    => 'ul. Marszałkowska 10',
  'deliveryDate' => '2026-08-15',
  'amount'     => 149.90,
];

$ch = curl_init('https://www.ordertracker.eu/api/integration/orders');
curl_setopt_array($ch, [
  CURLOPT_POST           => true,
  CURLOPT_POSTFIELDS     => json_encode($payload),
  CURLOPT_HTTPHEADER     => [
    'X-Api-Key: otk_TWOJ_KLUCZ',
    'Content-Type: application/json',
  ],
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_TIMEOUT        => 15,
]);

$response = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

$result = json_decode($response, true);

if ($httpCode === 201) {
  echo "Zamówienie utworzone, ID: " . $result['id'];
  if (!$result['addressGeocoded']) {
    echo " (uwaga: nie udało się zlokalizować adresu na mapie)";
  }
} else {
  echo "Błąd ($httpCode): " . ($result['error'] ?? 'nieznany');
}
```

**Przez `file_get_contents`:**
```php
<?php
$payload = json_encode(['title' => 'ZAM/2026/0001']);
$context = stream_context_create([
  'http' => [
    'method'  => 'POST',
    'header'  => "X-Api-Key: otk_TWOJ_KLUCZ\r\n" .
                 "Content-Type: application/json\r\n",
    'content' => $payload,
    'timeout' => 15,
  ],
]);
$response = file_get_contents('https://www.ordertracker.eu/api/integration/orders', false, $context);
$result = json_decode($response, true);
echo "ID: " . ($result['id'] ?? 'błąd');
```

### JavaScript (fetch)

```javascript
const payload = {
  title: 'ZAM/2026/1234',
  firstName: 'Jan',
  lastName: 'Kowalski',
  phone: '+48 600 100 200',
  postalCode: '00-123',
  city: 'Warszawa',
  address: 'ul. Marszałkowska 10',
  deliveryDate: '2026-08-15',
  amount: 149.90,
};

const res = await fetch('https://www.ordertracker.eu/api/integration/orders', {
  method: 'POST',
  headers: {
    'X-Api-Key': 'otk_TWOJ_KLUCZ',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify(payload),
});

const data = await res.json();
if (res.ok) {
  console.log('Zamówienie utworzone, ID:', data.id);
  if (!data.addressGeocoded) {
    console.warn('Adres nie został zlokalizowany na mapie — popraw ręcznie w panelu.');
  }
} else {
  console.error('Błąd:', data.error);
}
```

### JavaScript (axios)

```javascript
import axios from 'axios';

try {
  const { data } = await axios.post(
    'https://www.ordertracker.eu/api/integration/orders',
    { title: 'ZAM/2026/1234', city: 'Warszawa', address: 'ul. Marszałkowska 10' },
    { headers: { 'X-Api-Key': 'otk_TWOJ_KLUCZ' } }
  );
  console.log('Utworzono, ID:', data.id);
} catch (err) {
  console.error('Błąd:', err.response?.data?.error || err.message);
}
```

### Python

```python
import requests

payload = {
    "title": "ZAM/2026/1234",
    "firstName": "Jan",
    "lastName": "Kowalski",
    "phone": "+48 600 100 200",
    "postalCode": "00-123",
    "city": "Warszawa",
    "address": "ul. Marszałkowska 10",
    "deliveryDate": "2026-08-15",
    "amount": 149.90,
}

resp = requests.post(
    "https://www.ordertracker.eu/api/integration/orders",
    json=payload,
    headers={"X-Api-Key": "otk_TWOJ_KLUCZ"},
    timeout=15,
)

data = resp.json()
if resp.status_code == 201:
    print(f"Zamówienie utworzone, ID: {data['id']}")
    if not data.get("addressGeocoded"):
        print("Uwaga: adres nie został zlokalizowany na mapie.")
else:
    print(f"Błąd ({resp.status_code}): {data.get('error')}")
```

---

## 9. Jak dodać przycisk „Wyślij do Order-trackera"

Ogólny przepis na dodanie przycisku w dowolnej aplikacji:

1. **Skonfiguruj raz** — zapisz klucz API i domenę Order-trackera w zmiennych
   środowiskowych swojej aplikacji (`ORDER_TRACKER_API_KEY`, `ORDER_TRACKER_URL`).
   Nigdy nie hardkoduj klucza w kodzie ani nie wysyłaj go do przeglądarki.

2. **Dodaj akcję** (np. w kontrolerze, funkcji obsługi kliknięcia):
   ```text
   gdy użytkownik klika "Wyślij do Order-trackera":
     1. Zbierz dane zamówienia z formularza/bazy
     2. Wyślij POST na {ORDER_TRACKER_URL}/api/integration/orders
        z nagłówkiem X-Api-Key i danymi w ciele JSON
     3. Jeśli odpowiedź 201:
          - zapisz zwrócone ID (przyda się do późniejszej weryfikacji)
          - pokaż komunikat "Wysłano pomyślnie"
     4. Jeśli odpowiedź 400:
          - pokaż komunikat o braku nazwy zamówienia
     5. Jeśli odpowiedź 401:
          - klucz jest niepoprawny / cofnięty — powiadom admina
     6. Jeśli odpowiedź 5xx / błąd sieci:
          - zaoferuj ponowienie (zamówienie mogło nie dotrzeć)
   ```

3. **Komunikat dla użytkownika** — pokaż, czy się udało, i czy adres został
   zlokalizowany (`addressGeocoded`). Jeśli `false`, możesz poprosić o dokładniejszy
   adres i wysłać ponownie.

4. **Idempotencja (opcjonalnie)** — API obecnie nie wymaga identyfikatora
   zewnętrznego. Jeśli użytkownik kliknie przycisk dwa razy, utworzą się dwa
   zamówienia. Aby temu zapobiec, blokuj przycisk po kliknięciu albo dodaj
   własne sprawdzenie „czy już wysłano" w swojej aplikacji.

---

## 10. Uwagi praktyczne

- **Bezpieczeństwo klucza** — używaj go tylko po stronie serwera. Nie umieszczaj
  w kodzie frontendu, nie commituj do repozytorium. Najlepiej w zmiennej
  środowiskowej.
- **Limit geokodowania** — ok. 1 zamówienia/sekundę dla zamówień bez własnych
  współrzędnych (polityka Nominatim). Dla dużych wolumenów podawaj `lat`/`lng`.
- **Cofanie klucza** — w panelu (Ustawienia → Klucz API → Cofnij) możesz w każdej
  chwili unieważnić klucz. Działa natychmiast.
- **Regeneracja klucza** — generowanie nowego klucza automatycznie unieważnia
  stary. Zaktualizuj klucz we wszystkich aplikacjach, które go używają.
- **CORS** — to API jest przeznaczone do wywołań **z serwera do serwera** (np.
  PHP, Node.js, Python). Wywołania bezpośrednio z przeglądarki mogą wymagać
  konfiguracji CORS — lepiej ich unikać i wołać API ze swojego backendu.
- **Wersjonowanie** — endpoint jest pod stałym adresem `/api/integration/orders`.
  Ewentualne zmiany łamiące kompatybilność pojawią się pod nową ścieżką.

---

## 11. Możliwe rozszerzenia w przyszłości

Funkcje, które można dodać na życzenie:

- **Odczyt statusu zamówienia** — endpoint `GET` zwracający aktualny status
  (np. czy już dostarczone), po ID otrzymanym przy tworzeniu.
- **Webhooki** — Order-tracker sam powiadamia Twoją aplikację, gdy status
  zamówienia się zmieni (np. „dostarczone"), zamiast odpytywania.
- **Idempotencja** — pole `externalId`, które zapobiega duplikatom przy ponownym
  wysłaniu tego samego zamówienia.
- **Identyfikatory wielu źródeł** — osobne klucze per aplikacja (np. „Sklep",
  „ERP"), z osobnym nazewnictwem i możliwością cofnięcia pojedynczego klucza.
- **Audyt** — log wywołań API (kto, kiedy, jakie zamówienie utworzył).

Jeśli potrzebujesz którejś z tych funkcji — daj znać.
