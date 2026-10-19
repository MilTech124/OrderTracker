# Lokalizator GPS w pojeździe — wybór urządzenia i integracja z Order Trackerem

Ten dokument opisuje, jak podłączyć do aplikacji **lokalizator GPS zamontowany w samochodzie**, żeby pojazd był
widoczny na **Mapie floty** (Zaplanowane trasy → „Mapa floty”) **niezależnie od telefonu kierowcy**. Znajdziesz tu
rekomendację najlepszego budżetowego urządzenia, koszty, montaż, konfigurację bramki oraz opis endpointów aplikacji.

> ℹ️ Mapa floty i lokalizatory w pojazdach są dostępne w planie **Premium**.
>
> ⚠️ Ceny i terminy w tym dokumencie są **orientacyjne** (stan: październik 2026). Przed zakupem sprawdź aktualne
> oferty. Dokument nie jest poradą prawną — fragmenty o RODO i monitoringu pracowników skonsultuj z prawnikiem.

---

## Spis treści

1. [Jak to działa (w skrócie)](#1-jak-to-działa-w-skrócie)
2. [Wybór urządzenia — rekomendacja](#2-wybór-urządzenia--rekomendacja)
3. [Karta SIM i transmisja danych](#3-karta-sim-i-transmisja-danych)
4. [Montaż w pojeździe](#4-montaż-w-pojeździe)
5. [Konfiguracja lokalizatora (Teltonika Configurator)](#5-konfiguracja-lokalizatora-teltonika-configurator)
6. [Bramka Traccar na małym serwerze VPS](#6-bramka-traccar-na-małym-serwerze-vps)
7. [Połączenie z aplikacją (klucz GPS, IMEI, endpointy)](#7-połączenie-z-aplikacją-klucz-gps-imei-endpointy)
8. [Test od początku do końca](#8-test-od-początku-do-końca)
9. [Uwagi praktyczne: RODO, koszty, bezpieczeństwo, problemy](#9-uwagi-praktyczne-rodo-koszty-bezpieczeństwo-problemy)
10. [Możliwe rozszerzenia](#10-możliwe-rozszerzenia)

---

## 1. Jak to działa (w skrócie)

```
 ┌───────────────┐   GPRS / LTE    ┌─────────────────────┐   HTTPS (JSON)   ┌───────────────────────┐
 │ Lokalizator   │ ──────────────▶ │ Bramka Traccar      │ ───────────────▶ │ Order Tracker         │
 │ w aucie       │   TCP :5027     │ (mały serwer VPS)   │   X-Api-Key      │ /api/integration/gps  │
 │ (Teltonika)   │                 │ „forwarder-only”    │                  │ → Mapa floty          │
 └───────────────┘                 └─────────────────────┘                  └───────────────────────┘
```

- **Lokalizator** wysyła pozycję (GPS), prędkość, kurs i stan stacyjki przez internet komórkowy.
- **Bramka Traccar** (darmowe oprogramowanie open source) odbiera surowy protokół urządzenia i **przekazuje pozycje
  jako JSON po HTTPS** do aplikacji. Jest potrzebna, bo Order Tracker działa na hostingu przyjmującym tylko HTTP(S) —
  nie odbierze połączeń TCP prosto z lokalizatora.
- **Order Tracker** zapisuje ostatnią pozycję pojazdu, a gdy pojazd jest na trasie w realizacji — także ślad,
  przejechany dystans i wykrywa przyjazd na przystanek (tak samo jak dla telefonu kierowcy).

Gdy w tym samym czasie raportują i telefon, i lokalizator, obowiązuje **nowszy znacznik czasu** — mapa nigdy nie
„cofa” pojazdu.

### Telefon czy lokalizator?

| | Telefon kierowcy (PWA) | Lokalizator w aucie |
|---|---|---|
| Koszt | 0 zł | sprzęt + karta SIM (patrz [rozdział 9](#9-uwagi-praktyczne-rodo-koszty-bezpieczeństwo-problemy)) |
| Zależność od kierowcy | tak: aplikacja musi być na wierzchu, ekran włączony | nie — działa cały czas, także gdy kierowca przełączy się do nawigacji |
| Przerwy w śladzie | możliwe (blokada ekranu, tło aplikacji, brak zasięgu) | rzadkie; urządzenie buforuje pozycje bez zasięgu i wysyła je później |
| Dodatkowe dane | prędkość, kierunek | stan stacyjki, napięcie, (z OBD/CAN) przebieg i paliwo |
| Gdy kierowca zmienia auto | pozycja idzie za telefonem | pozycja idzie za samochodem |

Zwykła strona internetowa (PWA) **nie śledzi lokalizacji po zablokowaniu ekranu ani gdy aplikacja jest w tle** — tak
działają przeglądarki Android Chrome i iOS. Lokalizator w aucie jest dziś jedynym rozwiązaniem, które daje pewny
ślad bez udziału kierowcy.

---

## 2. Wybór urządzenia — rekomendacja

### ✅ Rekomendowany: Teltonika FMC920

| Parametr | Wartość |
|---|---|
| Łączność | **4G LTE Cat 1** z awaryjnym 2G, GNSS (GPS/GLONASS/Galileo/BeiDou), Bluetooth LE |
| Zasilanie | 10–30 V DC (auta osobowe i dostawcze, ciężarowe 24 V), bateria rezerwowa 170 mAh |
| Wejścia/wyjścia | 5 przewodów: zasilanie, masa, **DIN1 (stacyjka)**, wejście analogowe AIN1, wyjście DOUT1 |
| Protokół | Teltonika Codec 8 / 8 Extended — obsługiwany przez Traccar |
| Cena | ok. **200–220 zł brutto** (dostępny w polskich sklepach z lokalizatorami i na Allegro) |

**Dlaczego ten model:** jest najtańszym urządzeniem z **4G**, więc nie wymaga wymiany po wygaszeniu 2G;
jest mały i prosty w montażu (stałe zasilanie + stacyjka), ma dobrze udokumentowany protokół, jest szeroko
dostępny w Polsce (łatwo o dystrybutora, wsparcie i konfigurację), a Traccar obsługuje go „z pudełka”.

### Alternatywy

| Model | Łączność | Montaż | Cena orientacyjna | Uwagi |
|---|---|---|---|---|
| **FMC920** (rekomendowany) | 4G LTE Cat 1 + 2G | 3–5 przewodów | 200–220 zł | najlepszy stosunek ceny do przyszłości |
| **FMC003** | 4G LTE Cat 1 + 2G | wtyczka OBD-II (bez przewodów) | ok. 380 zł | najłatwiejszy montaż, odczyt przebiegu i paliwa z OBD; zdarza się, że kierowca go wyjmie |
| FMB920 / FMB003 | **tylko 2G** | jak wyżej | 170–280 zł | tańsze, ale sieci 2G w Polsce będą wygaszane (T-Mobile gwarantuje 2G do końca 2027 r., Orange planuje do końca 2028 r.) — **nie polecane do nowych wdrożeń** |

Inne marki (np. Concox/Jimi, Ruptela, Queclink, Meitrack) także współpracują z Traccar, ale Teltonika wygrywa
dostępnością w Polsce i dokumentacją. **Wariant bez sprzętu:** sam telefon kierowcy (aplikacja PWA) — za darmo, ale z
ograniczeniami opisanymi w rozdziale 1.

---

## 3. Karta SIM i transmisja danych

- Potrzebna jest karta SIM **z transmisją danych** (nie wystarczy sam abonament głosowy). Dostawcy lokalizatorów
  często oferują gotowe pakiety danych — przykładowo ok. **150 zł za 12 miesięcy** transmisji w Polsce.
- Zużycie jest niewielkie: zwykle **kilka–kilkanaście MB miesięcznie na pojazd** (zależnie od częstotliwości zapisu).
- Jeśli auta jeżdżą po UE (aplikacja obsługuje trasy w PL/CZ/SK/HU/DE), wybierz kartę z **roamingiem UE** albo kartę
  wielosieciową (IoT/M2M).
- Wyłącz kod PIN karty (albo wpisz go w konfiguracji urządzenia) i sprawdź **APN** swojego operatora — będzie potrzebny
  w konfiguracji.

---

## 4. Montaż w pojeździe

Przewody FMC920 (zgodnie z instrukcją producenta):

| Przewód | Funkcja | Podłączenie |
|---|---|---|
| Czerwony | VCC 10–30 V DC | stały plus (po bezpieczniku), najlepiej za stacyjką bezpieczników |
| Czarny | GND | masa nadwozia |
| Żółty | **DIN1 — stacyjka** | plus po stacyjce (zapłon) — dzięki temu wiemy, czy silnik jest włączony |
| Szary | AIN1 | opcjonalnie (np. czujnik) |
| Biały | DOUT1 | opcjonalnie (np. blokada rozruchu — nie używamy) |

Wskazówki:

- Urządzenie ma **wbudowaną antenę GNSS i GSM** — zamontuj je tak, żeby nie było pod grubą blachą (np. za deską
  rozdzielczą, bliżej szyby, z napisem do góry).
- Montaż zlecisz warsztatowi z elektryką samochodową; model OBD (FMC003) wpina się do gniazda diagnostycznego sam.
- Po montażu sprawdź, czy diody świecą (sieć i GNSS) — pierwszy fix GPS na zewnątrz zajmuje zwykle kilkadziesiąt sekund.

---

## 5. Konfiguracja lokalizatora (Teltonika Configurator)

1. Zainstaluj darmowy program **Teltonika Configurator** (ze strony Teltonika Telematics Wiki) i podłącz urządzenie
   kablem USB do komputera.
2. Na karcie **Status** odczytaj numer **IMEI** (15 cyfr) — będzie identyfikatorem pojazdu w aplikacji. Jest też na
   naklejce urządzenia.
3. Karta **GPRS**: wpisz **APN** operatora, a w ustawieniach serwera — **domenę lub adres IP** swojego serwera Traccar
   (rozdział 6), **port 5027** i protokół **TCP**.
4. Ustaw protokół danych **Codec 8 Extended** (w nowszych wersjach firmware zwykle jest domyślny).
5. Częstotliwość zapisu — przykładowe wartości (dostosuj do potrzeb i budżetu danych):

   | Ustawienie | Wartość przykładowa |
   |---|---|
   | Zapłon włączony — zapis co | 30 s |
   | Zmiana kierunku | 10° |
   | Zmiana dystansu | 100 m |
   | Zapłon wyłączony — zapis co | 10 min |

6. Zapisz konfigurację w urządzeniu i odłącz kabel.

---

## 6. Bramka Traccar na małym serwerze VPS

**Czego potrzebujesz:** najmniejszy serwer VPS (1–2 GB RAM, system Linux z Dockerem) ze stałym adresem IP — koszt rzędu
**20–40 zł miesięcznie** (np. u Hetznera, OVH; sprawdź aktualne cenniki). Ten sam serwer może jednocześnie hostować własny
OSRM (rozdział 9).

**1. Katalog i plik `docker-compose.yml`:**

```yaml
services:
  traccar:
    image: traccar/traccar:latest
    restart: unless-stopped
    ports:
      - "5027:5027"            # Teltonika (TCP) — jedyny port otwarty na świat
    volumes:
      - ./conf/traccar.xml:/opt/traccar/conf/traccar.xml:ro
      - ./logs:/opt/traccar/logs
```

**2. Plik `conf/traccar.xml`** — Traccar jako sama bramka („forwarder-only”): nie przechowuje danych, tylko
dekoduje protokół i przekazuje każdą pozycję do aplikacji. Wzór pełnej, minimalnej konfiguracji (z bazą w pamięci) jest
na stronie *Forwarder-Only Setup* w dokumentacji Traccar — poniżej najważniejsze klucze:

```xml
<?xml version='1.0' encoding='UTF-8'?>
<!DOCTYPE properties SYSTEM 'http://java.sun.com/dtd/properties.dtd'>
<properties>
  <entry key='config.default'>./conf/default.xml</entry>

  <!-- baza w pamięci: dane trzyma Order Tracker (zob. „Forwarder-Only Setup” w dokumentacji Traccar) -->
  <entry key='database.driver'>org.h2.Driver</entry>
  <entry key='database.url'>jdbc:h2:mem:traccar</entry>
  <entry key='database.user'>sa</entry>
  <entry key='database.password'></entry>
  <entry key='database.registerUnknown'>true</entry>

  <!-- przekazywanie każdej pozycji do Order Trackera -->
  <entry key='forward.enable'>true</entry>
  <entry key='forward.type'>json</entry>
  <entry key='forward.url'>https://TWOJA_DOMENA/api/integration/gps/traccar</entry>
  <entry key='forward.header'>Authorization: Bearer gps_TWOJ_KLUCZ</entry>
  <entry key='forward.retry.enable'>true</entry>
</properties>
```

> 💡 `forward.retry.enable` sprawia, że Traccar ponawia wysyłkę, gdy aplikacja chwilowo nie odpowiada.
> `database.registerUnknown` pozwala urządzeniom łączyć się bez wcześniejszej rejestracji w Traccar — to Order Tracker
> decyduje, które IMEI zna (nieznane są ignorowane).

**3. Uruchomienie:** `docker compose up -d`, a następnie `docker compose logs -f` — po włączeniu lokalizatora w logach
pojawi się jego IMEI i kolejne pozycje.

**4. Zabezpieczenie serwera:**

- Otwórz w zaporze **tylko port 5027/tcp** (i SSH z Twojego adresu). Interfejsu webowego Traccar (port 8082)
  **nie publikuj** — w tej konfiguracji nie jest potrzebny.
- Włącz automatyczne aktualizacje bezpieczeństwa systemu i regularnie aktualizuj obraz `traccar/traccar`.
- Klucz GPS w `forward.header` traktuj jak hasło (plik ma być czytelny tylko dla administratora serwera).

---

## 7. Połączenie z aplikacją (klucz GPS, IMEI, endpointy)

### Krok po kroku

1. **Klucz GPS:** *Ustawienia → Lokalizatory GPS w pojazdach → Wygeneruj klucz* (administrator firmy w planie
   Premium). Klucz pokazuje się **tylko raz** — skopiuj go od razu do `forward.header` w Traccar. Klucz GPS jest
   **osobny** od klucza zamówień (API), więc wyciek jednego nie daje dostępu do drugiej integracji.
2. **IMEI w pojeździe:** *Pojazdy → Edytuj → ID lokalizatora GPS (IMEI)* — wpisz IMEI z kroku 2 rozdziału 5. Jeden
   lokalizator może być przypisany tylko do jednego pojazdu w firmie.
3. **Sprawdź:** w *Zaplanowane trasy → Mapa floty* pojazd z lokalizatorem pojawi się nawet bez trasy (jako „stoi”), a po
   rozpoczęciu trasy dostanie ślad i postęp.

### Endpointy

| Endpoint | Kiedy go używać |
|---|---|
| `POST /api/integration/gps/traccar` | **Bramka Traccar** — przyjmuje ładunek `forward.type=json` bez zmian |
| `POST /api/integration/gps` | inna bramka, własny skrypt, urządzenia wysyłające JSON przez HTTP |

Wspólne zasady: nagłówek `X-Api-Key: gps_TWOJ_KLUCZ` (albo `Authorization: Bearer gps_TWOJ_KLUCZ`),
`Content-Type: application/json`, limit **600 żądań na minutę na klucz**, jedno żądanie — do 200 pozycji.

### `POST /api/integration/gps` — ogólny JSON

Pojedyncza pozycja, tablica pozycji albo `{ "positions": [ ... ] }`.

| Pole | Wymagane | Typ | Opis |
|---|---|---|---|
| `deviceId` (lub `imei`) | tak | string / number | identyfikator lokalizatora (IMEI) wpisany w pojeździe |
| `lat`, `lng` | tak | number | współrzędne (stopnie dziesiętne) |
| `speed` | nie | number | prędkość w **km/h** |
| `heading` | nie | number | kurs 0–360° |
| `ts` | nie | ISO / epoka (s lub ms) | czas fixu; gdy brak — czas odbioru |
| `ignition` | nie | boolean | stan stacyjki |

```json
{
  "deviceId": "356307042441013",
  "lat": 52.2297,
  "lng": 21.0122,
  "speed": 48,
  "heading": 90,
  "ts": "2026-10-07T09:59:58Z",
  "ignition": true
}
```

### `POST /api/integration/gps/traccar` — ładunek Traccar

Traccar wysyła obiekt `{ "position": {...}, "device": {...} }` (albo tablicę takich obiektów). Aplikacja używa pól
`device.uniqueId` (IMEI), `position.latitude`, `position.longitude`, `position.speed` (**w węzłach** — aplikacja
przelicza na m/s), `position.course`, `position.fixTime`, `position.valid` i `position.attributes.ignition`.
Pozycje z `valid: false` (brak fixu GPS) są ignorowane.

```json
{
  "position": {
    "latitude": 52.2297, "longitude": 21.0122, "speed": 20, "course": 90,
    "fixTime": "2026-10-07T09:59:58.000+00:00", "valid": true,
    "attributes": { "ignition": true }
  },
  "device": { "uniqueId": "356307042441013", "name": "Renault Master" }
}
```

### Odpowiedzi

| Kod | Znaczenie |
|---|---|
| `200` | `{ "ok": true, "accepted": 3, "rejected": 0, "stale": 0, "unknownDevices": [] }` |
| `202` | przyjęto żądanie, ale **żadne urządzenie nie jest przypisane do pojazdu** (`unknownDevices` zawiera IMEI) — bramka nie ponawia wysyłki |
| `400` | brak poprawnych pozycji (wymagane: `deviceId`, `lat`, `lng`) |
| `401` | brak lub nieprawidłowy klucz GPS |
| `403` | firma nie ma planu Premium (`"code": "PREMIUM_REQUIRED"`) |
| `429` | przekroczono limit żądań (`"code": "RATE_LIMITED"`) |

`stale` to pozycje starsze niż ostatnia znana pozycja pojazdu (np. nadesłane po fakcie) — nie cofają mapy.

---

## 8. Test od początku do końca

**Test bez urządzenia (cURL)** — po wpisaniu IMEI w pojeździe wyślij próbną pozycję:

```bash
curl -X POST https://TWOJA_DOMENA/api/integration/gps \
  -H "X-Api-Key: gps_TWOJ_KLUCZ" \
  -H "Content-Type: application/json" \
  -d '{"deviceId":"356307042441013","lat":52.2297,"lng":21.0122,"speed":0,"ignition":true}'
```

Powinieneś dostać `200` z `"accepted": 1`, a pojazd pojawi się w *Mapa floty*. (`202` oznacza, że IMEI nie jest
przypisane do żadnego pojazdu.)

**Test z prawdziwym urządzeniem:**

1. Włącz lokalizator na zewnątrz (pod gołym niebem), poczekaj na diody GNSS i sieci.
2. W logach Traccar (`docker compose logs -f`) zobacz połączenie urządzenia i kolejne pozycje.
3. W aplikacji: *Zaplanowane trasy → Mapa floty* — pojazd jest widoczny z kropką „na żywo”; przejedź kilkaset metrów i
   sprawdź ruch znacznika oraz kurs.
4. Rozpocznij trasę przypisaną do tego pojazdu — w szczegółach pojawia się ślad i postęp przystanków.

---

## 9. Uwagi praktyczne: RODO, koszty, bezpieczeństwo, problemy

### RODO i monitoring pracowników

Lokalizacja pojazdu prowadzonego przez pracownika to dane osobowe. W skrócie (to nie jest porada prawna — zweryfikuj z
prawnikiem lub inspektorem ochrony danych):

- **Poinformuj kierowców** na piśmie o lokalizatorze: cel (organizacja pracy, bezpieczeństwo, rozliczanie tras), zakres
  danych, czas przechowywania i ich prawa (obowiązek informacyjny RODO, m.in. art. 13; przepisy Kodeksu pracy o
  monitoringu, m.in. art. 22² i 22³).
- **Tylko w czasie pracy.** Jeśli auto bywa używane prywatnie, zapewnij sposób wyłączenia śledzenia (np. przełącznik
  prywatny) albo zakaz użytku prywatnego.
- Aplikacja przechowuje ślad tras **ograniczony czas po zakończeniu trasy** (domyślnie 30 dni, zmienna `GPS_RETENTION_DAYS`),
  potem go czyści; ostatnia pozycja pojazdu z lokalizatora jest nadpisywana kolejnymi.
- Ogranicz dostęp do Mapy floty do osób, które jej potrzebują (rola administratora).

### Koszty (przykład: 5 pojazdów)

| Pozycja | Koszt orientacyjny |
|---|---|
| 5 × lokalizator FMC920 | ok. 1 050 zł (jednorazowo) |
| Montaż w warsztacie | zależnie od warsztatu (jednorazowo) |
| 5 × transmisja danych (pakiet na 12 mies.) | ok. 750 zł rocznie |
| VPS z bramką Traccar | ok. 240–480 zł rocznie |
| Plan Premium w Order Trackerze | wg cennika firmy |

### Własny OSRM (zalecane w produkcji)

Aplikacja liczy trasy i czasy przez OSRM. Domyślny publiczny serwer `router.project-osrm.org` jest przeznaczony do
niekomercyjnego, lekkiego użytku (do ok. 1 zapytania na sekundę, bez gwarancji dostępności). W produkcji uruchom
własną instancję (może działać na tym samym VPS co Traccar) i ustaw zmienną `OSRM_BASE_URL` w aplikacji — zob. oficjalną
dokumentację OSRM (przygotowanie danych: `osrm-extract`, `osrm-partition`, `osrm-customize`, serwer `osrm-routed`; dla
tras z więcej niż 100 punktów zwiększ `--max-table-size`).

### Rozwiązywanie problemów

| Objaw | Co sprawdzić |
|---|---|
| Pojazd nie pojawia się na mapie | IMEI wpisane w pojeździe? Plan Premium? Klucz GPS w `forward.header` poprawny? Odpowiedź `202` = nieznane IMEI |
| Urządzenie nie łączy się z Traccar | APN i PIN karty, domena/port 5027 w konfiguracji, port otwarty w zaporze, zasięg |
| Pozycja „skacze” lub jest nieaktualna | antena zasłonięta blachą, fix GNSS jeszcze nieustalony (poczekaj na zewnątrz) |
| `403 PREMIUM_REQUIRED` | firma nie ma planu Premium |
| `429 RATE_LIMITED` | zbyt częsty zapis (zwiększ okres zapisu w konfiguracji urządzenia) |
| Mapa pokazuje „brak sygnału” | brak świeżej pozycji od 10 min: wyłączony zapłon (tryb uśpienia), brak zasięgu, wyjęte urządzenie |

---

## 10. Możliwe rozszerzenia

- **Urządzenia wysyłające HTTP/JSON** (bez bramki Traccar) mogą korzystać wprost z `POST /api/integration/gps`.
- **Odczyt przebiegu i paliwa** z magistrali CAN/OBD (FMC003) — dane trafiają do Traccar jako atrybuty i mogą być
  przekazane w przyszłości do raportów.
- **Identyfikacja kierowcy** kluczykiem iButton/RFID przypisanym do kierowcy.
- Inne protokoły i producenci obsługiwani przez Traccar (setki modeli) — bez zmian w aplikacji, wystarczy wskazać port
  w konfiguracji bramki.

Pytania i uwagi — zgłoś administratorowi aplikacji.
