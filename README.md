# Order Tracker

Aplikacja do trackowania zamówień na mapie i planowania tras dostaw. Stack: **React + Vite (client, PWA)**, **Node.js + Express + MongoDB (server)**, **Leaflet + OpenStreetMap** (mapa), **Nominatim** (geokodowanie), **OSRM** (trasy drogowe, czasy przejazdu), **Google Maps** (podgląd/nawigacja).

Role:
- `user` – dodaje i zarządza własnymi zamówieniami, widzi tylko swoje pinezki.
- `admin` – dyspozytor firmy: wszystkie zamówienia, planowanie tras, kierowcy, pojazdy, ustawienia firmy.
- `superadmin` – zarządza firmami i ich planami (Basic / Premium).
- `driver` – osobne konto kierowcy z własnym panelem na telefonie (`/driver`).

---

## Uruchomienie

### 1. Wymagania
- Node.js 18+
- Konto MongoDB Atlas (darmowy klaster M0) lub lokalny MongoDB

### 2. Backend (`server/`)
```bash
cd server
npm install
cp .env.example .env
# uzupełnij MONGODB_URI i JWT_SECRET (pozostałe zmienne są opisane w .env.example)
npm run dev
```
Serwer startuje na `http://localhost:4000`.

### 3. Frontend (`client/`)
W drugim terminalu:
```bash
cd client
npm install
npm run dev
```
Klient startuje na `http://localhost:5173`.

### 4. Pierwszy admin
Po rejestracji nowego konta, w bazie MongoDB ustaw rolę admina:
```js
db.users.updateOne({ email: 'twoj@email.com' }, { $set: { role: 'admin' } })
```
Po wylogowaniu i ponownym logowaniu rola będzie aktywna.

### 5. Testy
```bash
cd server && npm test   # optymalizator tras, OSRM, harmonogram, GPS, middleware, schemat (bez bazy)
cd client && npm test   # formatery, linki Google Maps, planowanie, kontroler śledzenia GPS
cd driver-app && npm test   # aplikacja kierowcy: śledzenie, outbox, kontrakt z serwerem
```
Testy nie łączą się z bazą ani z siecią.

---

## Funkcje

### User
- Rejestracja / logowanie
- Dodawanie zamówień: tytuł, imię, nazwisko, kod pocztowy, miasto, adres, data dostawy, szczegóły, **czas na miejscu (min)**
- Automatyczne geokodowanie adresu przez Nominatim → pinezka na mapie
- Edycja, zmiana statusu (Nowe / W trasie / Dostarczone / Anulowane), usuwanie
- Mapa z własnymi zamówieniami, popup z danymi

### Admin
- Widok wszystkich zamówień z filtrami (użytkownik, status, data dostawy), import/eksport CSV
- Lista użytkowników, kierowców i pojazdów (w tym identyfikator lokalizatora GPS)
- **Planowanie trasy** (`/admin/routes`): zaznacz zamówienia (także „zaznacz wszystkie widoczne”) → **„Zaplanuj mi”**
  układa kolejność o najkrótszym czasie jazdy od siedziby firmy (dokładnie do 15 przystanków, powyżej heurystyka
  z lokalnym przeszukiwaniem) albo ułóż ręcznie przeciągając. Planer pokazuje dystans, czas jazdy, **czas na miejscu**,
  szacowany powrót i godzinę przyjazdu do każdego przystanku (czasy szacunkowe, bez korków), ostrzega o przekroczeniu
  dnia pracy i rysuje trasę drogową na mapie. **Liczba przystanków nie jest ograniczona.**
  Po zaznaczeniu **„Powrót”** trasa kończy się w siedzibie: powrót wchodzi do optymalizacji (kolejność i ostatni przystanek
  dobierane tak, by cała pętla była najkrótsza), do dystansu, czasu i godziny końca, do linku nawigacji, udostępnianego tekstu,
  szczegółów trasy oraz panelu kierowcy (po ostatnim przystanku „Nawiguj do siedziby” i ETA powrotu; mapa floty pokazuje „wraca do siedziby”).
- **Ustawienia → Planowanie tras:** przybliżony czas pobytu w punkcie (można go nadpisać przy zamówieniu, np. montaż 90 min,
  albo przy przystanku w planerze), godziny pracy, powrót do siedziby.
- **Zaplanowane trasy:** karty z podsumowaniem czasów, szczegóły z harmonogramem, start/koniec realizacji, udostępnianie
  (WhatsApp / schowek). Podgląd w Google Maps jest dzielony na etapy po 10 punktów (limit samego Google); kierowca w aplikacji
  nawiguje do każdego przystanku po kolei, bez limitu.
- **Mapa floty (Premium):** zakładka w „Zaplanowanych trasach” — pojazdy na trasach w realizacji z kursem, świeżością sygnału
  (na żywo / nieaktualny / brak sygnału), postępem, następnym przystankiem i opóźnieniem; podgląd trasy i śladu wybranego pojazdu.
  Źródłem pozycji jest telefon kierowcy lub lokalizator w aucie.

### Kierowcy (Driver tracking, plan Premium)
Osobny panel pod `/driver/login` z własnym kontem (`Driver`, niezależnym od `User`).
- Admin tworzy kierowców w panelu **Kierowcy** (`/admin/drivers`) i przypisuje ich do tras.
- Kierowca w panelu sam **rozpoczyna** trasę („Rozpocznij trasę”), odhacza przystanki i **kończy** trasę (po odhaczeniu
  wszystkich). Dyspozytor nadal może zmienić status w „Zaplanowanych trasach”.
- **GPS tylko podczas trasy w realizacji.** Przed pierwszym śledzeniem kierowca potwierdza informację o lokalizacji.
  Pozycje: w ruchu co ≥15 s lub 30 m, na postoju co minutę; niedokładne fixy (>100 m) są odrzucane. Pozycje trafiają do
  **kolejki zapisanej w telefonie** i są wysyłane paczkami z ponawianiem, więc brak zasięgu nie powoduje dziur w śladzie.
  Aplikacja trzyma ekran włączony (Screen Wake Lock), pilnuje sygnału GPS i pokazuje pasek stanu śledzenia.
- **Ograniczenie platformy:** zwykła strona/PWA nie śledzi po zablokowaniu ekranu ani gdy kierowca przełączy się do
  aplikacji nawigacji (luka w śladzie jest wtedy zaznaczona na mapie). Pewny ślad daje **lokalizator w aucie** —
  zob. [INTEGRACJA_GPS_FLOTA.md](./INTEGRACJA_GPS_FLOTA.md).
- **Geofence „na miejscu”:** serwer wykrywa przyjazd na przystanek (dwa fixy w promieniu ≥75 m, odstęp ≥15 s) i zapisuje
  `arrivedAt` — widać realny czas pobytu.
- **ETA na żywo:** pozostała droga i szacowane przyjazdy liczone przez OSRM (odświeżane najwyżej raz na minutę).
- **Retencja:** ślad GPS tras zakończonych/anulowanych jest czyszczony po `GPS_RETENTION_DAYS` (domyślnie 30 dni).
- Premium jest **egzekwowane po stronie serwera** (endpointy śledzenia, mapa floty, lokalizatory).

#### Endpointy API kierowców
- `POST /api/driver-auth/login` — logowanie kierowcy (zwraca JWT z `role: 'driver'` i świeży plan firmy)
- `GET  /api/driver-auth/me` — profil zalogowanego kierowcy
- `POST /api/driver-auth/ack-tracking-notice` — potwierdzenie informacji o lokalizacji
- `GET  /api/driver/routes` — moje aktywne trasy (zaplanowane + w realizacji), bez śladu i geometrii
- `GET  /api/driver/routes/:id` — szczegóły mojej trasy (ślad, droga)
- `POST /api/driver/routes/:id/start` / `finish` — rozpoczęcie / zakończenie trasy
- `POST /api/driver/routes/:id/positions` — paczka pozycji `{ points: [{ lat, lng, ts, heading?, speed?, accuracy? }] }` (do 50; Premium)
- `POST /api/driver/routes/:id/position` — pojedyncza pozycja (zgodność wsteczna)
- `GET  /api/driver/routes/:id/live` — pozostała droga i ETA przystanków (Premium)
- `POST /api/driver/routes/:id/stop/:stopIndex/photos` — zdjęcie dowodu dostawy (surowy JPEG, nagłówek `X-Upload-Id`, do 3 na przystanek; plik w Vercel Blob)
- `DELETE /api/driver/routes/:id/stop/:stopIndex/photos/:photoId` — usunięcie zdjęcia zrobionego przez pomyłkę
- `PUT /api/driver/routes/:id/stop/:stopIndex/signature` — podpis klienta jako obrysy `{ width, height, strokes, signerName? }`
- `PATCH /api/driver/routes/:id/stop/:stopIndex/complete` — przełączenie odhaczenia przystanku (cofnięcie przywraca zamówienie do `w_trasie`)

#### Endpointy API dyspozytora
- `POST /api/routes/plan` — „Zaplanuj mi” / przeliczenie czasów bez zapisu `{ orderIds, optimize, returnToBase, departAt, serviceMinutes, geometry }`
- `GET/POST/PUT/PATCH/DELETE /api/routes` — trasy (lista bez geometrii; `GET /:id` z geometrią; zapis liczy harmonogram)
- `GET  /api/routes/fleet` — mapa floty (Premium)
- `GET  /api/routes/:id/track` — pełne dane śledzenia trasy (Premium)
- `GET  /api/routes/:id/stop/:stopIndex/photos/:photoId` — zdjęcie dowodu dostawy (strumień z prywatnego Blob; szczegóły trasy zawierają `proof`)
- `GET/POST/PUT/DELETE /api/drivers`, `/api/vehicles` — kierowcy i pojazdy (pojazd: `trackerId` = IMEI lokalizatora)
- `GET /api/companies/current`, `PUT /api/companies/current/headquarters`, `PUT /api/companies/current/planning` — siedziba i ustawienia planowania
- `POST/DELETE /api/companies/current/api-key` — klucz API zamówień; `POST/DELETE /api/companies/current/gps-key` — klucz GPS (Premium)

---

## Strona główna

Niezalogowani widzą stronę produktu pod `/` (`client/src/pages/Landing.jsx`, komponenty w `client/src/components/landing/`); zalogowani i kierowcy trafiają do swoich paneli jak dotąd.
Treść, ceny i kontakt są w jednym pliku: `client/src/components/landing/content.js`.

**Przed publikacją podmień:** adres e-mail kontaktowy (`CONTACT.email`, teraz `kontakt@twoja-domena.pl`), adres w `client/public/sitemap.xml` i (opcjonalnie) `og:image` z pełnym adresem domeny.
Ceny (5 500 zł jednorazowo, 450 zł/mies.) są informacyjne, obecnie bez płatności online. Do potwierdzenia: czy cena obejmuje plan Premium.

**Efekty 3D i interakcje** (`client/src/components/landing/`): scena „trasa ożywa” (`RouteStage.jsx` + `three/routeScene.js`, czyste `three`) w pięciu aktach sterowanych przewijaniem:
przystanki spadają na miasto, trasa rysuje się sama, kamera jedzie za furgonetką, nad przystankiem wyskakuje karta dowodu (zdjęcie + podpis), na końcu kamera odlatuje nad flotę.
Do tego pochylenie 3D ekranów za kursorem (`Tilt`), paralaksa warstw w hero, magnetyczne przyciski, odsłanianie sekcji, tablica odjazdów z prawdziwymi klapkami (split-flap), pasek postępu w nawigacji.
`three` ładuje się leniwie w osobnym chunku (ok. 139 KB gzip) dopiero blisko sekcji, a renderowanie staje, gdy scena nie jest widoczna lub karta jest ukryta.
Bez WebGL i przy `prefers-reduced-motion` strona pokazuje statyczną wersję tej samej opowieści; na telefonie mniejsza rozdzielczość renderu.

Zrzuty ekranu w `client/public/landing/` (WebP) to prawdziwe ekrany: panel z konta demonstracyjnego (tylko odczyt, nazwy i dane osobowe podmienione w DOM na neutralne dane demo)
i aplikacja kierowcy z podglądu web na mocku API. Po zmianie wyglądu aplikacji zrzuty warto odświeżyć. Mapa floty jest ilustracją, bo dane demo nie mają świeżych pozycji.

---

## Integracje (klucz API firmy)

### Zamówienia z zewnątrz
Order Tracker posiada publiczny endpoint, który pozwala **innym aplikacjom**
(sklepom internetowym, systemom ERP/CRM, formularzom) wysyłać zamówienia
jednym przyciskiem. Autoryzacja przez **klucz API** (jeden na firmę, generowany
w panelu Ustawienia). Adres jest automatycznie geokodowany
przez Nominatim, więc aplikacja zewnętrzna wysyła same dane adresowe.

- `POST /api/integration/orders` — utworzenie zamówienia (nagłówek `X-Api-Key`)

Pełna dokumentacja, lista pól i przykłady kodu (PHP, JavaScript, Python, cURL):
**[INTEGRACJA_API.md](./INTEGRACJA_API.md)**.

### Lokalizatory GPS w pojazdach (Premium)
Lokalizator w aucie (np. Teltonika FMC920) wysyła pozycje przez bramkę Traccar do endpointów
`POST /api/integration/gps` i `POST /api/integration/gps/traccar` (osobny **klucz GPS**). Pojazd łączy się z urządzeniem
przez pole „ID lokalizatora (IMEI)”. Wybór sprzętu, koszty, montaż, konfiguracja bramki i opis endpointów:
**[INTEGRACJA_GPS_FLOTA.md](./INTEGRACJA_GPS_FLOTA.md)**.

---

## Zmienne środowiskowe serwera

Pełna lista z opisami: [`server/.env.example`](./server/.env.example). Najważniejsze: `MONGODB_URI`, `JWT_SECRET`,
`CLIENT_ORIGIN`, `BLOB_READ_WRITE_TOKEN` (magazyn zdjęć dowodu dostawy, Vercel Blob; zależność `@vercel/blob` jest też w głównym `package.json`), `PROOF_RETENTION_DAYS` (domyślnie 90), `OSRM_BASE_URL` (w produkcji własna instancja OSRM — publiczny serwer demo jest tylko do lekkiego,
niekomercyjnego użytku), `GPS_RETENTION_DAYS`.

Wdrożenie: Vercel (frontend + funkcja serverless `api/index.js`, `maxDuration` 30 s w `vercel.json`). Zależności serwera
muszą być także w głównym `package.json` (bundel funkcji). Serwerless nie obsługuje WebSocketów ani zadań w tle —
stąd odpytywanie (polling) na mapie floty i oportunistyczna retencja danych.

---

## Stack

| Warstwa | Technologia |
|---|---|
| Frontend | React 18, Vite (PWA), React Router, Tailwind, react-leaflet, @dnd-kit |
| Backend | Express, Mongoose, JWT, bcryptjs, helmet, express-rate-limit |
| Baza | MongoDB Atlas (free tier M0) |
| Mapa | Leaflet + OpenStreetMap |
| Geokodowanie | Nominatim (OSM) |
| Trasy, czasy, ETA | OSRM (`/route`, `/table`), własny optymalizator (Held-Karp + 2-opt/Or-opt + ILS) |
| Śledzenie kierowcy | `navigator.geolocation` + kolejka offline + Wake Lock; lokalizatory GPS przez Traccar |
| Nawigacja | Google Maps / Waze / Apple Maps (linki do przystanku), podgląd trasy w Google Maps |

---

## Struktura

```
Order-tracker/
├─ server/        # Express API (routes/, lib/ — optymalizator, OSRM, GPS, middleware/, models/, test/)
├─ client/        # React + Vite SPA/PWA (pages/, components/, lib/, lib/tracking/, test/)
├─ driver-app/    # aplikacja kierowcy: React Native / Expo, Android + iOS (GPS w tle) — zob. driver-app/README.md
├─ api/           # funkcja serverless Vercel (re-eksport serwera)
├─ README.md
├─ INTEGRACJA_API.md        # Dokumentacja API do integracji zamówień
└─ INTEGRACJA_GPS_FLOTA.md  # Lokalizatory GPS w pojazdach: wybór, montaż, bramka Traccar, endpointy
└─ WYTYCZNE_APLIKACJA_KIEROWCY.md  # Zasady panelu kierowcy i wymagania dla przyszłej aplikacji natywnej
```
