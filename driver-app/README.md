# Order Tracker Kierowca (React Native / Expo)

Natywna aplikacja kierowcy na Androida i iOS. Powód istnienia: PWA nie śledzi GPS po zablokowaniu ekranu ani gdy kierowca
przełączy się do nawigacji. Zasady produktu, zakres i decyzje: [`../WYTYCZNE_APLIKACJA_KIEROWCY.md`](../WYTYCZNE_APLIKACJA_KIEROWCY.md)
(rozdz. 6). **Nie ma własnego backendu** — używa istniejącego API (`/api/driver-auth/*`, `/api/driver/*`).

Zakres: logowanie (sesja zostaje) → lista tras → start trasy → odhaczanie przystanków (także bez zasięgu) z opcjonalnym **dowodem dostawy**
(zdjęcie, podpis klienta; zob. WYTYCZNE rozdz. 9) → zakończenie trasy,
a przez cały czas trasy w planie Premium: GPS w tle z kolejką offline. Bez map, ETA na żywo i podglądu śladu.

## Uruchomienie

```bash
cd driver-app
npm install
cp .env.example .env     # EXPO_PUBLIC_API_URL: adres API z końcówką /api
```

Śledzenie w tle wymaga **własnego builda** (development build); Expo Go go nie obsługuje. Na tym komputerze nie ma Android SDK,
więc buildy idą przez EAS Build w chmurze (konto Expo; dla iPhone'a konto Apple Developer):

```bash
npm install -g eas-cli && eas login
eas build:configure                                  # raz: nadaje projectId
eas build -p android --profile development           # APK z development clientem
eas build -p ios --profile development               # wymaga zarejestrowanego urządzenia: eas device:create
npm start                                            # Metro dla development clienta
```

Adres API dla buildów ustawiasz w [`eas.json`](./eas.json) (`env.EXPO_PUBLIC_API_URL`; w profilu `development` to adres komputera w sieci
lokalnej, nie `localhost`). Identyfikatory (`pl.ordertracker.driver`) i nazwa są w [`app.json`](./app.json) — zmień je przed pierwszym buildem.

### Testy bez bazy produkcyjnej

`server/.env` wskazuje na produkcyjny Atlas, więc **nie loguj się prawdziwym kontem kierowcy ani nie wskazuj aplikacji na `:4000`**.
Do prób służy mock, który ma te same ścieżki, statusy i kody błędów co serwer, a pozycje waliduje prawdziwym `server/lib/positionUpdate.js`:

```bash
npm run mock-api                  # :4400, plan Premium; MOCK_PLAN=basic dla planu podstawowego
# logowanie: kierowca@test.pl / test1234
curl -X POST localhost:4400/__mock/fail -d '{"positions":403}'   # scenariusze: 403, 409, 401, 500, {"all":"offline"}
```

Podgląd układu w przeglądarce (bez śledzenia w tle, token w localStorage):

```bash
EXPO_PUBLIC_API_URL=http://localhost:4400/api npx expo start --web
```

```bash
npm test                          # node --test: polityka zapisu, kolejka, wysyłka, outbox, banner, nawigacja, kontrakt z serwerem
npx expo-doctor
npx expo export --platform android --platform ios   # kompilacja bundli bez SDK
```

## Jazda testowa (rozstrzyga główne ryzyko)

Na Androidzie i iPhonie, development build, firma testowa z planem Premium (nie produkcyjna):

1. Rozpocznij trasę, zaakceptuj informację o lokalizacji i uprawnienia („Zawsze”). Na Androidzie pojawia się powiadomienie usługi.
2. Jedź 15+ minut z **zablokowanym ekranem**; potem z otwartą nawigacją (Google Maps/Waze). W „Mapie floty” ślad ma być ciągły.
3. Tryb samolotowy / tunel: pozycje zbierają się w kolejce (Ustawienia → Diagnostyka), po powrocie zasięgu idą paczkami.
4. Odhacz przystanek w trybie samolotowym → po powrocie sieci stan zgadza się z serwerem.
5. Ubij aplikację podczas trasy (Android: usługa działa dalej; iOS: wznowienie po ponownym otwarciu).
6. Zanotuj na postoju pod przystankiem, czy pojawia się „Jesteś na miejscu” (geofence wymaga ≥ 2 pozycji w odstępie ≥ 15 s).

Parametry do strojenia po jeździe: [`src/tracking/config.js`](./src/tracking/config.js) (interwały usługi, limity kolejki, zabezpieczenie
przed zapomnianym zakończeniem trasy: 16 h od startu / 2 h po ostatnim przystanku — do potwierdzenia przez właściciela).

## Struktura

```
app/                 # Expo Router: login, (app)/index (lista), (app)/route/[id], settings, battery
src/api/             # axios + endpointy kierowcy (apiError: {status, code})
src/auth/            # logowanie, token w SecureStore (AFTER_FIRST_UNLOCK — czytelny w tle)
src/tracking/        # config, recordPolicy (kopia z PWA), kolejka SQLite, sender, silnik, zadanie w tle, serwis, banner
src/routes/          # outbox odhaczeń (stan docelowy + uzgadnianie z serwerem), cache, hooki trasy
src/lib/             # format, geo, adres, nawigacja (kopie z client/src/lib)
src/ui/              # tokeny DESIGN.md (jasny/ciemny), komponenty
scripts/mock-api.js  # mock API do testów
test/                # node --test, w tym kontrakt z server/lib/positionUpdate.js
```

Pliki z komentarzem `// Źródło: client/src/lib/...` to kopie logiki z PWA; zmiany w PWA odzwierciedlaj tutaj.
Importy modułów z wariantem `.web.js` (`storage/index`, `tokenStore`, `locationTask`, `confirm`) są **bez rozszerzenia** — z jawnym
`.js` Metro nie wybrałby wariantu platformy.

## Dowód dostawy (zdjęcie, podpis)

Aparat: `expo-image-picker`, kompresja: `expo-image-manipulator` (1600 px, JPEG 0,7). Serwer zapisuje zdjęcia w prywatnym Vercel Blob, więc do prób na prawdziwym
serwerze potrzebny jest **osobny magazyn Blob dla developmentu** (`BLOB_READ_WRITE_TOKEN` w `server/.env`) i testowa firma, nie produkcyjna. Bez tokena endpoint zdjęć
odpowiada 503. Mock API przechowuje dowody w pamięci i waliduje je prawdziwym `server/lib/proof.js`. Aparat na web (podgląd) nie działa, podpis tak.

## Znane ograniczenia

- Token kierowcy ważny 7 dni bez odświeżania: po tygodniu trzeba zalogować się ponownie (kolejka pozycji zostaje). Endpoint odświeżania
  i sprawdzania wersji aplikacji wymagają zmiany serwera, więc tylko za zgodą właściciela.
- iOS: ubicie aplikacji przesunięciem zatrzymuje lokalizację do ponownego otwarcia. Android: część producentów zabija usługi w tle
  (ekran „Oszczędzanie baterii” w ustawieniach).
- Start i zakończenie trasy wymagają sieci; odhaczanie przystanków działa offline.
