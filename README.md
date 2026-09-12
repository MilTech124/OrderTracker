# Order Tracker

Aplikacja do trackowania zamówień na mapie. Stack: **React + Vite (client)**, **Node.js + Express + MongoDB (server)**, **Leaflet + OpenStreetMap** (mapa), **Nominatim** (geokodowanie), **Google Maps Directions URL** (eksport tras).

Dwie role:
- `user` – dodaje i zarządza własnymi zamówieniami, widzi tylko swoje pinezki.
- `admin` – widzi wszystkie zamówienia, filtruje, planuje trasę (drag&drop kolejności) i eksportuje do Google Maps.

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
# uzupełnij MONGODB_URI i JWT_SECRET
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

---

## Funkcje

### User
- Rejestracja / logowanie
- Dodawanie zamówień: tytuł, imię, nazwisko, kod pocztowy, miasto, adres, data dostawy, szczegóły
- Automatyczne geokodowanie adresu przez Nominatim → pinezka na mapie
- Edycja, zmiana statusu (Nowe / W trasie / Dostarczone / Anulowane), usuwanie
- Mapa z własnymi zamówieniami, popup z danymi

### Admin
- Widok wszystkich zamówień z filtrami (użytkownik, status, data dostawy)
- Lista wszystkich użytkowników
- **Planowanie trasy**: zaznacz zamówienia checkboxami → drag&drop kolejności → trasa drogowa od zapisanej siedziby firmy → eksport do Google Maps
- Auto-podział na kilka linków przy >10 punktach (limit Google Maps URL)

### Kierowcy (Driver tracking)
Osobny panel pod `/driver/login` z własnym kontem (`Driver`, niezależnym od `User`).
- Admin tworzy kierowców w panelu **Kierowcy** (`/admin/drivers`).
- Admin przypisuje kierowcę do trasy w **Zaplanowane trasy** → szczegóły trasy.
- Po ustawieniu statusu trasy na **w realizacji**, kierowca widzi trasę w swoim panelu.
- **GPS**: kierowca otwiera trasę w telefonie → przeglądarka wysyła pozycję co ~20 s
  (`navigator.geolocation.watchPosition`), wymaga zgody na lokalizację.
- **Dystans i geometria trasy** liczone przez OSRM od siedziby, a podczas jazdy
  okresowo od bieżącej pozycji do nieukończonych przystanków (domyślnie publiczny `router.project-osrm.org`,
  można podmienić zmienną `OSRM_BASE_URL` na własny kontener).
- **Ślad (track)**: rolling buffer max 500 ostatnich pozycji; przyrost przebytego
  dystansu liczony haversine lokalnie.
- **Podgląd admina**: w szczegółach aktywnej trasy mapa pokazuje marker kierowcy,
  jego ślad i pozostałą drogę, odświeżane co 15 s; panel śledzenia pokazuje
  status online, dystans przebyty/pozostały, ostatnią aktualizację i liczbę
  odhaczonych przystanków. Pełne dane: `GET /api/routes/:id/track`.
- Kierowca odhacza przystanki w swoim panelu (`PATCH /api/driver/routes/:id/stop/:i/complete`),
  co automatycznie zmienia status zamówienia na `dostarczone`.

#### Endpointy API kierowców
- `POST /api/driver-auth/login` — logowanie kierowcy (zwraca JWT z `role: 'driver'`)
- `GET  /api/driver-auth/me` — profil zalogowanego kierowcy
- `GET  /api/driver/routes` — moje aktywne trasy (zaplanowane + w realizacji)
- `GET  /api/driver/routes/:id` — szczegóły mojej trasy (z danymi trackingowymi)
- `POST /api/driver/routes/:id/position` — raport pozycji `{ lat, lng, heading?, speed?, accuracy?, recordedAt? }`
- `PATCH /api/driver/routes/:id/stop/:stopIndex/complete` — toggle odhaczenia przystanku
- `GET  /api/routes/:id/track` — pełne dane śledzenia dla admina
- `GET/POST/PUT/DELETE /api/drivers` — CRUD kierowców (admin+)
- `GET /api/companies/current` i `PUT /api/companies/current/headquarters` — siedziba firmy

#### Migracja `driverId` (User → Driver)
Wcześniej `routeSchema.driverId` wskazywało na `User`. Po zmianie referencji na `Driver`
stare ID zostają (bez błędu — po prostu `populate`/lookup zwróci null). Aby podmienić
stare ID na konta `Driver`:

```js
// Dla każdej trasy ze starym driverId:
// 1. Znajdź User po starym driverId → pobierz email/imię.
// 2. Utwórz lub znajdź Driver o tym samym emailu.
// 3. Zaktualizuj route.driverId na ID tego Drivera.
```
Skrypt jednorazowy można napisać wzorując się na `server/seed.js`. Nowe trasy korzystają
już poprawnie z modelu `Driver`.

---

## Integracja API (przyjmowanie zamówień z zewnątrz)

Order-tracker posiada publiczny endpoint, który pozwala **innym aplikacjom**
(sklepom internetowym, systemom ERP/CRM, formularzom) wysyłać zamówienia
jednym przyciskiem. Autoryzacja przez **klucz API** (jeden na firmę, generowany
w panelu Ustawienia → Zarządzanie firmą). Adres jest automatycznie geokodowany
przez Nominatim, więc aplikacja zewnętrzna wysyła same dane adresowe.

- `POST /api/integration/orders` — utworzenie zamówienia (nagłówek `X-Api-Key`)
- `POST /api/companies/current/api-key` — generowanie klucza API (admin)
- `DELETE /api/companies/current/api-key` — cofnięcie klucza (admin)

Pełna dokumentacja, lista pól i przykłady kodu (PHP, JavaScript, Python, cURL):
**[INTEGRACJA_API.md](./INTEGRACJA_API.md)**.

---

## Stack

| Warstwa | Technologia |
|---|---|
| Frontend | React 18, Vite, React Router, Tailwind, react-leaflet, @dnd-kit |
| Backend | Express, Mongoose, JWT, bcryptjs |
| Baza | MongoDB Atlas (free tier M0) |
| Mapa | Leaflet + OpenStreetMap |
| Geokodowanie | Nominatim (OSM) |
| Routing trasy | Google Maps Directions URL |
| Dystans/śledzenie kierowcy | OSRM (`router.project-osrm.org`), `navigator.geolocation` |

---

## Struktura

```
Order-tracker/
├─ server/        # Express API
├─ client/        # React + Vite SPA
├─ README.md
└─ INTEGRACJA_API.md  # Dokumentacja API do integracji z aplikacjami zewnętrznymi
```
