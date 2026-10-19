# Wytyczne: aplikacja kierowcy (PWA dziś, aplikacja natywna React Native)

Dokument zbiera ustalenia dotyczące panelu kierowcy (`/driver`, `client/src/pages/driver`). Jest punktem wyjścia
dla aplikacji natywnej (React Native / Expo, Android i iOS): to, co działa w PWA, ma działać tak samo w aplikacji.
Rozdział 6 opisuje decyzje i zakres aplikacji natywnej; zmiany w jej zakresie tylko za zgodą właściciela.
Ustalenia pochodzą z decyzji właściciela produktu; zmieniamy je tylko za jego zgodą.

## 1. Zasady produktu

- Kierowca ma jedną rękę i słońce w oczach: duże cele dotykowe (≥ 44 px, kluczowe akcje 56 px), wysoki kontrast,
  jasny i ciemny motyw, całość po polsku. Zgodnie z `PRODUCT.md`.
- Jedna główna akcja na ekranie: „Rozpocznij trasę” → „Nawiguj / Dostarczone” → „Zakończ trasę”.
- Każdy stan (brak sieci, brak GPS, brak Premium, błąd) ma osobny, czytelny komunikat. Nic nie znika po cichu.
- Czasy są **szacunkowe, bez korków** i tak zawsze podpisane.

## 2. Cykl trasy kierowcy

| Krok | Reguła |
|---|---|
| Start | Kierowca sam rozpoczyna trasę (`POST /api/driver/routes/:id/start`), status `zaplanowana` → `w_realizacji`. |
| Przystanki | Odhaczanie jest atomowe (`PATCH …/stop/:i/complete`). Odhaczenie ustawia zamówienie na `dostarczone`, cofnięcie przywraca `w_trasie`. |
| Koniec | `POST …/finish` tylko po odhaczeniu **wszystkich** przystanków (inaczej 409 `STOPS_PENDING`). Dyspozytor może zmienić status ręcznie. |
| Powrót | Gdy trasa ma „Powrót”, po ostatnim przystanku aplikacja pokazuje „Nawiguj do siedziby” i ETA powrotu. Zakończenie trasy nie wymaga fizycznego powrotu. |
| Statusy zamówień | Bez zmian: zapis trasy → `w_trasie`, zakończenie → `dostarczone`, anulowanie lub usunięcie trasy nie zmienia zamówień. |

## 3. Nawigacja (bez limitu przystanków)

- **Limit punktów w linku Google Maps jest po stronie Google** i nie da się go obejść adresem URL. Dlatego aplikacja
  prowadzi **do jednego przystanku naraz**: Google Maps, Waze lub Apple Maps (wybór zapamiętany w aplikacji), przez link
  do pojedynczego celu (`client/src/lib/navigation.js`).
- **„Dostarczone i nawiguj dalej”**: jedno dotknięcie otwiera nawigację do kolejnego celu i odhacza bieżący przystanek.
  Kolejnym celem jest następny nieukończony przystanek z lokalizacją, a na końcu siedziba (gdy trasa wraca).
  Nawigację otwieramy **synchronicznie w obsłudze dotyku**, zanim poczeka się na odpowiedź serwera, bo inaczej przeglądarka
  zablokuje otwarcie. Dostępny jest też przycisk „Tylko dostarczone”.
- Lista etapów w Google Maps zostaje jedynie jako zwinięty dodatek. Rozmiar etapu zależy od urządzenia: komputer 10 punktów,
  przeglądarka mobilna 4 (3 punkty pośrednie + cel), zgodnie z limitami Google.
- W aplikacji natywnej: te same linki (intent do Google Maps/Waze). Własnej nawigacji turn-by-turn **nie budujemy**.
  Google Navigation SDK i płatne API Google nie wchodzą w grę (decyzja: dla kierowcy wystarcza OSRM).

## 4. Czas, ETA i trasa (OSRM)

- Czasy i dystanse liczy serwer przez OSRM (publiczny serwer demonstracyjny albo własna instancja `OSRM_BASE_URL`).
  Bez korków. Przy awarii OSRM: szacunek awaryjny (linia prosta × 1,3 przy 45 km/h) i znacznik „szacunek”.
- Planowane godziny przyjazdu: godzina wyjazdu + jazda + czas na miejscu (domyślny z Ustawień, nadpisanie przy zamówieniu).
- ETA na żywo: `GET /api/driver/routes/:id/live` (Premium). Aplikacja pyta co ok. minutę, gdy ekran jest widoczny, oraz po
  odhaczeniu przystanku. Serwer przelicza trasę w OSRM tylko po przejechaniu ≥ 300 m, a gdy kierowca stoi, najwyżej co
  3 minuty; ETA starsze niż 10 minut nie jest pokazywane. Odpowiedź zawiera też `returnEtaAt` dla tras z powrotem.
- Aplikacja natywna **nie woła OSRM bezpośrednio**, wszystko przez API serwera.

## 5. Śledzenie GPS

Obowiązuje wszystko poniżej, zarówno w PWA, jak i w aplikacji natywnej. Logika w `client/src/lib/tracking/`.

- **Kiedy:** tylko dla trasy `w_realizacji` i tylko w planie Premium (serwer zwraca 403 `PREMIUM_REQUIRED`; klient
  wtedy przestaje śledzić i pokazuje wygaszony panel). Poza trasą aplikacja niczego nie śledzi.
- **Zgoda i informacja:** przed pierwszym startem jednorazowa informacja o lokalizacji (RODO), potwierdzenie zapisywane
  przez `POST /api/driver-auth/ack-tracking-notice`. Pasek „Śledzenie aktywne” jest zawsze widoczny podczas wysyłania.
- **Częstotliwość:** w ruchu punkt co ≥ 15 s lub ≥ 30 m, na postoju co 60 s. Punkty z dokładnością gorszą niż 100 m
  są odrzucane.
- **Kolejka offline:** punkty trafiają do lokalnej kolejki (do 1000, osobno dla trasy) i wysyłane są paczkami po 50
  (`POST /api/driver/routes/:id/positions`), z wykładniczym ponawianiem 2 s → 60 s. Zapis przy `online`, powrocie do
  aplikacji i zamknięciu karty. Nic nie ginie przy słabym zasięgu.
- **Stany błędów:** 401 wylogowanie, 403 `PREMIUM_REQUIRED` pauza, 404/409 (trasa zamknięta lub nieaktywna) zatrzymanie;
  brak sygnału GPS dłużej niż 45 s pokazuje stan „utracono sygnał”.
- **Geofence „na miejscu”:** serwer wykrywa przyjazd (≥ 2 punkty w odstępie ≥ 15 s w promieniu max(75 m; 1,5 × dokładność),
  do 200 m, prędkość ≤ 3 m/s) i zapisuje `arrivedAt`. Aplikacja pokazuje czas pobytu.
- **Przechowywanie:** dane lokalizacji są czyszczone po `GPS_RETENTION_DAYS` (domyślnie 30) od zakończenia trasy.
- **Ograniczenie PWA:** zwykła strona nie śledzi po zablokowaniu ekranu ani gdy kierowca przełączy się do nawigacji.
  Wake Lock, kolejka i szybki zapis po powrocie zmniejszają luki, ale nie dają gwarancji. **To jest główny powód aplikacji natywnej.**

## 6. Aplikacja natywna (React Native / Expo, Android i iOS)

### Decyzje właściciela

- **Technologia: React Native z Expo** (nie PWA i nie Capacitor). Powód: śledzenie w tle, którego PWA nie zapewnia.
  Aplikacja jest osobnym projektem (np. folder `driver-app/` obok `client/`). **Żadnego nowego backendu**: korzysta z
  istniejącego API kierowcy (`/api/driver-auth/*`, `/api/driver/*`).
- **Platformy:** Android i iOS od początku. Dystrybucja na razie **bezpośrednia**, sklepy później.
- **Zakres minimalny.** Panel kierowcy w obecnej, rozbudowanej postaci **nie jest potrzebny**. Aplikacja ma tylko:
  1. logowanie kierowcy (jednorazowe, sesja zostaje),
  2. listę przypisanych tras i wybór trasy (`GET /api/driver/routes`, `GET …/routes/:id`),
  3. rozpoczęcie trasy (`POST …/start`),
  4. odhaczanie dostarczonych przystanków (`PATCH …/stop/:i/complete`, także cofnięcie),
  5. zakończenie trasy (`POST …/finish`) po odhaczeniu wszystkich przystanków,
  6. śledzenie GPS w tle przez cały czas trwania trasy (rozdział 5).
  Mapy, ETA na żywo i podgląd śladu w aplikacji nie wchodzą do pierwszej wersji.
- **Nawigacja:** jak w rozdziale 3, otwarcie Google Maps / Waze / Apple Maps przez link do jednego przystanku
  („Dostarczone i nawiguj dalej”). Natywnie nie ma problemu z blokadą wyskakujących okien, ale kolejność działań zostaje
  ta sama: najpierw otwarcie nawigacji, potem odpowiedź serwera.

### Śledzenie w tle

- `expo-location` + `expo-task-manager`. Android: **usługa pierwszoplanowa** z powiadomieniem „Śledzenie trasy aktywne”
  (obowiązkowe, nie da się go ukryć) i uprawnieniem lokalizacji w tle. iOS: uprawnienie „Zawsze” z uzasadnieniem
  (`NSLocationAlwaysAndWhenInUseUsageDescription`) i wskaźnikiem aktywnej lokalizacji.
- Wymagany **własny build** (development build / EAS Build). Expo Go nie obsługuje lokalizacji w tle.
- Pozycje zasilają **tę samą logikę kolejki** co dziś (rozdział 5: 15 s / 30 m, kolejka 1000, paczki po 50, wykładnicze
  ponawianie, kody 401/403/404/409 jak w tabeli). Plik `client/src/lib/tracking/` ma czystą logikę, którą wolno przenieść;
  odwołania do przeglądarki (`navigator.geolocation`, Wake Lock, `localStorage`) zamienić na odpowiedniki natywne
  (kolejkę trwale w `AsyncStorage` lub SQLite, żeby przeżyła zabicie aplikacji).
- Wysyłka kolejki także z zadania w tle, nie tylko po powrocie na ekran. Śledzenie włącza się **tylko** po starcie
  trasy i wyłącza po zakończeniu, anulowaniu lub błędach 404/409. Zabezpieczenie na wypadek zapomnienia zakończenia trasy.
- Widoczny stan śledzenia: aktywne, brak sygnału GPS, liczba pozycji w kolejce, błąd wysyłki. Kierowca ma wiedzieć, że działa.
- Odhaczanie przystanków bez zasięgu: zmiana trafia do kolejki i wysyła się później (dziś PWA wymaga sieci). Kolejność
  zdarzeń zachować, bo `complete` jest przełącznikiem.

### Bezpieczeństwo i zgody

- Token kierowcy w `expo-secure-store`, nie w zwykłym storage. 401 = wylogowanie.
- Przed pierwszym śledzeniem ekran z informacją o lokalizacji (RODO) i `POST /api/driver-auth/ack-tracking-notice`.
- Śledzenie tylko w trakcie trasy w planie Premium. Politykę prywatności i uzasadnienie lokalizacji w tle przygotować
  przed publikacją w sklepach.
- Oszczędzanie baterii: ekran z instrukcją wyłączenia ograniczeń dla aplikacji (Xiaomi, Samsung, Huawei i inne zabijają
  usługi w tle). Po powrocie z nawigacji kolejka wysyła się od razu.
- Sprawdzanie wersji aplikacji z serwera i komunikat „wymagana aktualizacja”, bo przy dystrybucji poza sklepem stare
  buildy mogą psuć dane. (Endpoint do dodania po stronie serwera; przed dodaniem uzgodnić z właścicielem.)

### Dystrybucja

- **Android:** plik APK rozsyłany bezpośrednio (zgoda na instalację z nieznanych źródeł) albo wewnętrzna ścieżka
  testowa Google Play. Konto Google Play: jednorazowa opłata, ok. 25 USD.
- **iOS:** instalacja z pliku nie istnieje. Realna droga bez publicznego sklepu to **TestFlight** (konto Apple Developer,
  ok. 99 USD rocznie, buildy ważne 90 dni) albo dystrybucja ad hoc dla maks. 100 urządzeń zarejestrowanych po UDID.
  Konto deweloperskie jest potrzebne od początku. (Opłaty i limity zweryfikować przed zakupem.)
- Publikacja w sklepach później; deklaracja lokalizacji w tle jest wtedy wymagana.

### Kolejność prac

1. Szkielet Expo: logowanie i lista tras.
2. **Prototyp śledzenia w tle** (start/stop trasy, wysyłanie pozycji): test na jednym Androidzie i jednym iPhonie podczas
   jazdy z zablokowanym ekranem. To rozstrzyga główne ryzyko, zanim powstanie reszta.
3. Odhaczanie przystanków, zakończenie trasy, nawigacja, kolejka offline.
4. Build i testy na realnych telefonach, dystrybucja bezpośrednia.

### Lokalizator w pojeździe (alternatywa niezależna od telefonu)

Opisany w `INTEGRACJA_GPS_FLOTA.md`. Wybrany lokalizator to **SinoTrack ST-902 4G** (wpinany w OBD-II), protokół H02,
port Traccar **5013**, konfiguracja SMS-em. W Traccar i w polu „ID lokalizatora” pojazdu używa się numeru **„ID:” z
obudowy, nie IMEI**. Wymaga własnej bramki Traccar na VPS (urządzenie wysyła surowy TCP, hosting typu Vercel go nie
przyjmie). Aplikacja natywna może go zastąpić, więc VPS nie jest warunkiem startu.

## 7. Czego nie robimy (decyzje właściciela)

Bez linku i ETA SMS dla klienta, okien czasowych i podziału na dni, historii,
raportów i alertów, własnej nawigacji turn-by-turn oraz płatnych usług Google. Zmiana wymaga osobnej decyzji.
W aplikacji natywnej dodatkowo: bez rozbudowanego panelu kierowcy (mapy, ETA na żywo, podgląd śladu), tylko zakres z
rozdziału 6.

## 9. Dowód dostawy: zdjęcie, podpis, „jedź dalej” (decyzja właściciela z 2026-10-17)

Po dojechaniu do celu kierowca wybiera: **zdjęcie** (do 3), **podpis klienta** albo **jedzie dalej** bez dowodu. Wszystko opcjonalne.

- **Przepływ w aplikacji:** na ekranie trasy przycisk „Dowód” otwiera ekran dowodu (`driver-app/app/(app)/proof/[id].jsx`). Główna akcja
  „Dostarczone i dalej” odhacza przystanek i otwiera nawigację, jak w rozdz. 3. Dowód można dodać też po odhaczeniu (aparat w wierszu „Zrobione”).
- **Gdzie leżą dane:** zdjęcia w **Vercel Blob** jako pliki **prywatne** (zapis i odczyt tylko przez serwer; ścieżka `<firma>/<trasa>/<przystanek>/<uploadId>.jpg`),
  w Mongo tylko metadane (`stops[].proof.photos`). Podpis to **obrysy** (`stops[].proof.signature`, lista punktów w polu o znanych wymiarach), nie obraz.
- **Zdjęcia:** aplikacja skaluje do 1600 px i JPEG 0,7 (~0,3–1 MB), bo funkcje Vercela przyjmują ok. 4,5 MB. Serwer sprawdza sygnaturę JPEG i limit 4 MB.
- **Offline:** zdjęcia i podpisy trafiają do kolejki w telefonie (SQLite, zdjęcie jako kopia pliku), wysyłają się po powrocie zasięgu. `X-Upload-Id` (uuid)
  czyni ponowienie idempotentnym. „Zakończ trasę” czeka na opróżnienie kolejki, bo po zamknięciu trasy serwer odrzuca dowody (409).
- **API kierowcy:** `POST …/stop/:i/photos` (surowy JPEG, 409 `PHOTO_LIMIT`), `DELETE …/stop/:i/photos/:photoId`, `PUT …/stop/:i/signature`.
  **API dyspozytora:** `GET /api/routes/:id/stop/:i/photos/:photoId` (strumień z Blob, tylko uwierzytelniony dyspozytor firmy); szczegóły trasy zawierają `proof`.
- **Panel web:** w „Zaplanowanych trasach” → szczegóły, przy przystanku miniatury (powiększenie) i podpis (`client/src/components/Route/StopProof.jsx`).
- **RODO:** zdjęcia i podpisy to dane osobowe klientów. Retencja: `PROOF_RETENTION_DAYS` (domyślnie 90) po zakończeniu/anulowaniu trasy; serwer usuwa pliki
  i czyści `proof`. Firma jako administrator danych informuje klientów (poza zakresem kodu).
- **Plan:** dowody działają w obu planach (nie są funkcją Premium).

## 8. Mapa kodu

| Obszar | Pliki |
|---|---|
| Ekran trasy | `client/src/pages/driver/DriverActiveRoute.jsx`, `DriverDashboard.jsx` |
| Śledzenie | `client/src/lib/tracking/*`, `context/TrackingContext.jsx`, `lib/useDriverTracking.js`, `components/driver/*` |
| Nawigacja | `client/src/lib/navigation.js`, `lib/googleMapsLink.js` |
| ETA | `client/src/lib/useLiveEta.js`, `server/lib/fleet.js`, `server/lib/routingRefresh.js` |
| API kierowcy | `server/routes/driverTracking.routes.js`, `driverAuth.routes.js`, `server/lib/positionUpdate.js`, `geofence.js` |
| Dowód dostawy | serwer: `server/lib/proof.js`, `blobStore.js`, `retention.js` (`purgeOldProof`), `routes/driverTracking.routes.js`; aplikacja: `driver-app/src/routes/proofQueue.js`, `src/proof/files.js`, `src/ui/SignaturePad.jsx`; panel: `client/src/components/Route/StopProof.jsx` |
| Aplikacja natywna | `driver-app/` (zob. `driver-app/README.md`): `src/tracking/*` (GPS w tle, kolejka SQLite, wysyłka), `src/routes/outbox.js` (odhaczanie offline), `app/*` (ekrany), `scripts/mock-api.js`, `test/contract.test.js` (zgodność z serwerem) |
