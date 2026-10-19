---
name: Order Tracker
description: Zamówienia, trasy i kierowcy czytane jak żółty dworcowy rozkład „Odjazdy": czarna szyna, żółć sygnałowa, sztywna siatka wierszy.
colors:
  signal-yellow: "#FFD500"
  signal-soft: "#FFF6C2"
  signal-soft-dark: "#3A3306"
  ink: "#121212"
  rail-black: "#141414"
  rail-black-dark: "#090908"
  paper: "#EEEFEB"
  paper-dark: "#121310"
  surface: "#FFFFFF"
  surface-dark: "#1C1D1A"
  line: "#E1E2DC"
  line-strong: "#C9CBC3"
  text-muted: "#5A5D54"
  text-faint: "#6F7268"
  danger: "#C8261E"
  success: "#187A3F"
  status-new: "#2F6FDE"
  status-in-progress: "#E58A00"
  status-on-route: "#0B8A7B"
  status-delivered: "#1E9E55"
  status-cancelled: "#8A8D84"
typography:
  display:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.025em"
    fontVariation: "'wdth' 85"
  headline:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 800
    lineHeight: 1.2
  title:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 800
    lineHeight: 1.3
  body:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    lineHeight: 1.3
  column-head:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 800
    letterSpacing: "0.08em"
    fontVariation: "'wdth' 85"
  numeral:
    fontFamily: "Archivo, ui-sans-serif, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 800
    lineHeight: 1
    fontFeature: "'tnum'"
    fontVariation: "'wdth' 75"
rounded:
  sm: "3px"
  md: "5px"
  lg: "6px"
  xl: "8px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.signal-yellow}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    height: "40px"
    padding: "0 16px"
  button-primary-hover:
    backgroundColor: "#FFE033"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    height: "40px"
    padding: "0 16px"
  button-dark:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    height: "40px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    height: "40px"
    padding: "8px 12px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xl}"
  group-header-today:
    backgroundColor: "{colors.signal-yellow}"
    textColor: "{colors.ink}"
    height: "36px"
  group-header-overdue:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.surface}"
    height: "36px"
  nav-item-active:
    backgroundColor: "{colors.signal-yellow}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    height: "40px"
  status-badge:
    backgroundColor: "#EEEFEB"
    textColor: "#2F312B"
    rounded: "{rounded.md}"
    height: "24px"
    padding: "0 8px"
---

# Design System: Order Tracker

## Overview

**Creative North Star: "Żółty Rozkład Odjazdów"**

Order Tracker wygląda jak dworcowa tablica odjazdów: sztywna siatka wierszy, godzina albo liczba dni jako bohater wiersza, czarna szyna po lewej i sygnałowa żółć używana jak znak drogowy, czyli zawsze jako wypełnienie z czarnym tekstem. Zamówienia to wiersze tablicy, grupowane dniami; trasa to linia z numerowanymi stacjami; kierowca dostaje jeden duży przystanek naraz. Aplikacja ma wyglądać jak narzędzie z charakterem, a nie jak szablon panelu SaaS.

Gęstość jest wysoka, ale uporządkowana: dyspozytor pracuje długo i szybko, więc ozdobniki ustępują czytelności. Kolor niesie informację (pilność, status), a nie dekoracje. Jasny i ciemny motyw to ten sam świat, nie dwa osobne: szyna jest czarna w obu, żółć pozostaje żółcią.

Odrzucone wprost: indygowy panel z białymi kartami, kafelki z ikonami jako struktura strony, gradienty, szkło i rozmycia, twarde cienie przesunięte.

**Key Characteristics:**
- Czarna szyna nawigacji (248px) i żółć sygnałowa jako jedyny akcent.
- Wiersze w siatce, grupowane dniami; pasek „Dziś" żółty, „Po terminie" czerwony.
- Komórka dni do dostawy ma ten sam kolor co pinezka na mapie.
- Stany zamknięte są pieczętowane (dostarczone ✓, anulowane), nic nie znika.
- Cyfry (godziny, daty, kwoty) zawsze w jednej skali: wąski Archivo, cyfry tabelaryczne.
- Trasa jako linia z okrągłymi stacjami; tablica rejestracyjna PL jako rzeczywisty przedmiot.

## Colors

Paleta jest powściągliwa: neutralny „asfalt i papier" plus jedna żółć sygnałowa; kolory statusów i pilności są semantyczne i używane tylko tam, gdzie niosą znaczenie.

### Primary
- **Żółć sygnałowa** (#FFD500): przyciski główne, aktywna pozycja nawigacji, pasek „Dziś", zaznaczenia, kółka stacji trasy, kursor zaznaczenia tekstu. Zawsze jako wypełnienie z czarnym tekstem (#121212).
- **Żółć wyciszona** (#FFF6C2 w jasnym, #3A3306 w ciemnym): tło zaznaczonego lub edytowanego wiersza.

### Neutral
- **Tusz** (#121212; w ciemnym motywie #F7F7F2): tekst główny, grube linie rozkładu, tło paska nagłówka szuflady.
- **Szyna** (#141414; w ciemnym #090908): tło nawigacji, nagłówków grup dni, nagłówka tabeli.
- **Papier** (#EEEFEB; ciemny #121310): tło aplikacji, chłodna szarość, nie krem.
- **Powierzchnia** (#FFFFFF; ciemny #1C1D1A): karty, pola, tablica.
- **Linia** (#E1E2DC) i **linia mocna** (#C9CBC3): separatory wierszy i obramowania pól.
- **Tekst wyciszony** (#5A5D54) i **tekst słaby** (#6F7268): opisy, etykiety, placeholdery (≥ 4.5:1 na powierzchni).

### Semantic
- **Niebezpieczeństwo** (#C8261E): grupa „Po terminie", przyciski usuwania, błędy.
- **Sukces** (#187A3F): „Zakończ trasę", klucz aktywny, odhaczone etapy (z białym tekstem).
- **Statusy zamówień**: nowe #2F6FDE, w trakcie #E58A00, w trasie #0B8A7B, dostarczone #1E9E55, anulowane #8A8D84. Pokazywane jako kwadracik przy etykiecie, w filtrach jako wypełnienie aktywnej komórki.
- **Pilność** (konfigurowalna w Ustawieniach): po terminie #7F1D1D, pilne #EF4444, wkrótce #EAB308, później #22C55E, brak daty #94A3B8. Kolor komórki dni na liście i pinezki na mapie.

### Named Rules
**The Signal Fill Rule.** Żółć występuje wyłącznie jako wypełnienie z czarnym tekstem lub jako obrys fokusu pola; nigdy jako tekst ani ikona na białym tle (kontrast < 2:1).

**The One Meaning Rule.** Kolor niesie jedno znaczenie naraz: pilność (komórka dni, pinezka) albo status (kwadracik, filtr). Nie mieszaj ich w jednym elemencie.

**The Both Themes Rule.** Skale `slate`, `red`, `amber`… są zmiennymi CSS, które w ciemnym motywie odwracają się same. Pełne wypełnienia z białym tekstem używają stałych `danger` / `success`, nie skal, bo skale się odwracają.

## Typography

**Display / Body / Label:** Archivo (Google Fonts, oś szerokości 62–125 i waga 100–900), z `ui-sans-serif, system-ui` jako zapasem. Kod i klucze API: `ui-monospace`.

**Character:** Jeden kształt dla wszystkiego, jak napisy na tablicach informacyjnych. Nagłówki i cyfry używają węższego ścięcia (wdth 75–90), co daje „dworcowy" rytm bez drugiego kroju.

### Hierarchy
- **Display** (800, 26–30px, 1.15, wdth 85): tytuł strony pod grubą linią.
- **Headline** (800, 18–20px): tytuły okien i sekcji, nazwa trasy na karcie.
- **Title** (800, 15px): tytuł zamówienia w wierszu, nazwa przystanku.
- **Body** (400, 14px, 1.5): treść i formularze; na telefonie pola mają 16px (bez zoomu iOS).
- **Label** (700, 12px): etykiety pól, znaczniki statusu.
- **Column head** (800, 11px, +0.08em, wielkie litery, wdth 85): nagłówki tabeli, nagłówki grup dni, etykiety grup w nawigacji.
- **Numeral** (800, 14 / 18 / 24 / 36px, tabelaryczne, wdth 75): godziny, daty, liczniki, kwoty, numery stacji (klasy `.num`, `.num-sm|md|lg|xl`).

### Named Rules
**The One Numeral Scale Rule.** Każda liczba o znaczeniu (kwota, dzień, licznik) używa klasy `.num` w jednym z czterech rozmiarów. Żadnych przypadkowych rozmiarów cyfr.

**The Narrow Is Native Rule.** Wąskie ścięcie stosuje się do nagłówków, cyfr i napisów na szynie. Treść ciągła zostaje w normalnej szerokości.

## Layout

Aplikacja biurowa to szyna 248px po lewej i obszar roboczy. Widok zamówień to dwie kolumny pełnej wysokości (lista ~1.1fr, mapa 1fr), z niezależnym przewijaniem; nagłówki grup dni przyklejają się u góry listy. Planowanie tras to mapa na całą wysokość pomiędzy dwoma panelami (zamówienia, nowa trasa), które się zwijają, a mapa dostosowuje rozmiar. Strony zasobów (kierowcy, pojazdy, trasy) to siatki kart do 3 kolumn pod nagłówkiem strony.

Poniżej 1024px szyna zamienia się w górny pasek 56px i dolne zakładki 64px (pięć miejsc, ostatnie „Więcej" otwiera szufladę); widoki lista/mapa przełączają się segmentem. Panel kierowcy ma własny, pionowy układ do 768px szerokości z dużymi elementami dotykowymi (≥ 48px, główne akcje 52–56px).

Rytm odstępów: 4 / 8 / 12 / 16 / 24px. Wiersze tablicy: padding 12px pionowo, 12–16px poziomo, wysokość ~84px (trzy linie treści + komórka dni na całą wysokość).

## Elevation & Depth

System jest płaski i tonalny. Głębię dają obrysy 1px (linia), grube czarne linie nagłówków (3px) i zmiana tła (papier → powierzchnia → slate-50), a nie cienie. Cienie występują tylko tam, gdzie element faktycznie leży nad treścią: okna, szuflady, dymki i przyciski na mapie.

### Shadow Vocabulary
- **Pop** (`box-shadow: 0 14px 36px -10px rgba(18,18,18,.35), 0 2px 8px rgba(18,18,18,.14)`): okna dialogowe, szuflada, dymki mapy, plakietki nad mapą.
- **Pin** (`filter: drop-shadow(0 2px 3px rgba(0,0,0,.45))`): pinezki i stacje na mapie.

### Named Rules
**The Flat Until Floating Rule.** Powierzchnie w przepływie strony nie mają cieni. Cień dostaje tylko to, co się unosi nad stroną.

## Shapes

Język form jest prostokątny jak znaki informacyjne: promienie 3–8px (przyciski i pola 6px, karty 8px, znaczniki statusu 4–5px), okręgi tylko dla „stacji" trasy, awatarów i markerów. Stany i znaczniki mają kwadratowe wskaźniki (8px) zamiast kropek. Grube linie (3px) pod nagłówkami stron i sekcji są sygnaturą, a nie ozdobą: zawsze nazywają początek treści.

Tablica rejestracyjna PL (niebieski pasek „PL", białe pole, czarny mono, obwódka 2px) to jedyny „przedmiot fizyczny" i zawsze jest biała, także w ciemnym motywie.

## Components

### Buttons
- **Shape:** łagodny prostokąt (6px), wysokość 40px (`btn-sm` 34px, główne akcje kierowcy 52–56px), waga 800.
- **Primary:** żółć sygnałowa, tekst tusz, obrys 1px #121212; hover rozjaśnia do #FFE033.
- **Secondary:** powierzchnia, obrys linii mocnej; hover: obrys tuszem.
- **Dark / Danger / Ghost:** tusz na odwrót; stały czerwony #C8261E; przezroczysty z szarym tekstem.
- **Focus:** obrys 2px tuszem z odsunięciem 2px (globalnie `:focus-visible`).

### Chips / Filtry
- **Komórka statusu:** wysokość 36px, obrys 2px; po wybraniu przyjmuje kolor statusu (tekst dobrany do kontrastu), „Wszystkie" przyjmuje tusz.
- **Znacznik statusu** (`.badge`): 24px, obrys linii, kwadracik w kolorze statusu + etykieta. Stany zamknięte pokazuje pieczątka (`.stamp`): obrys 2px, wielkie litery, obrót −2.5°.

### Cards / Containers
- **Corner Style:** 8px. **Background:** powierzchnia. **Border:** 1px linia; hover kart interaktywnych: obrys tuszem. **Shadow:** brak. **Padding:** 16px (kierowca 16–20px).
- Karty tras mają 6px pasek w kolorze statusu u góry (nie z boku).

### Inputs / Fields
- **Style:** tło powierzchni, obrys 1px linia mocna, promień 6px, wysokość 40px; select z własną strzałką.
- **Focus:** obrys tuszem + halo 3px żółtej (`signal / 60%`).
- **Error:** czerwona ramka komunikatu nad lub pod polem, tekst nazywa problem i krok.

### Navigation
- **Szyna:** czarna, logo (żółta tabliczka z linią trasy), grupy „Praca" i „Zasoby", pozycje 40px; aktywna: żółte wypełnienie z czarnym tekstem. Na dole: przełącznik motywu i blok użytkownika z wylogowaniem.
- **Telefon:** czarny pasek górny z nazwą sekcji; dolne zakładki, aktywna ma żółtą „pigułkę" 56×30px pod ikoną.

### Tablica zamówień (sygnatura)
Wiersz: lewa komórka dni (52px szerokości, na całą wysokość wiersza, kolor pilności) + trzy linie (tytuł i kwota; klient i status; adres i akcje). Nagłówki grup: wąski czarny pasek 36px (żółty „Dziś", czerwony „Po terminie", szary „Zakończone", zwijane).

### Stacje trasy (sygnatura)
Pionowa czarna linia 4px przez żółte okręgi z numerem (czarna obwódka 3px); siedziba to czarny kwadrat z żółtą obwódką. Ta sama forma w panelu planowania, szczegółach trasy i liście przystanków kierowcy.

### Mapa
Kafelki OSM wyciszone (saturacja 0.55; w ciemnym motywie odwrócone). Pinezki w kolorze pilności/statusu z białym obrysem; skupienia to czarne kwadraty z żółtą liczbą; trasa to żółta linia z czarnym obrysem (czytelna na jasnej i ciemnej mapie); kierowca to pulsujący żółty znacznik z furgonetką.

## Do's and Don'ts

### Do:
- **Do** używać żółci sygnałowej (#FFD500) wyłącznie jako wypełnienia z tekstem #121212.
- **Do** grupować listy czasowe dniami z paskiem „Dziś" i trzymać kolor komórki dni zgodny z pinezką na mapie.
- **Do** pieczętować stany zamknięte zamiast je ukrywać (dostarczone ✓, anulowane).
- **Do** składać każdą liczbę o znaczeniu w skali `.num` (cyfry tabelaryczne).
- **Do** projektować pusty, ładowany i błędny stan każdego widoku (ilustracja + zdanie, co dalej).
- **Do** utrzymywać cele dotykowe kierowcy ≥ 48px, a pól formularza na telefonie ≥ 16px.
- **Do** szanować `prefers-reduced-motion`; ruch tylko dla stanu (okno, szuflada, panel).

### Don't:
- **Don't** używać żółci jako koloru tekstu, ikony lub cienkiej linii na białym tle.
- **Don't** stawiać indygowych akcentów, gradientów, szkła ani rozmycia jako dekoracji.
- **Don't** budować stron z kafelków „ikona + nagłówek + tekst" jednakowej wielkości.
- **Don't** dodawać nadtytułów (kicker) nad nagłówkami; nagłówek niesie się sam.
- **Don't** stosować kolorowego paska z boku karty ani twardych przesuniętych cieni.
- **Don't** używać emoji ani znaków Unicode zamiast ikon (ikony: lucide-react, jedna waga kreski).
- **Don't** mieszać koloru pilności i statusu w jednym elemencie.
- **Don't** używać pełnych wypełnień ze skal `red-600`, `green-700` z białym tekstem; służą do tego `danger` i `success`.


## Strona główna (landing, `/` dla niezalogowanych)

Ten sam świat „Żółty Rozkład Odjazdów”, ale w skali strony Persuade: pełnoszerokie pasy czerni (#141414 w obu motywach) i żółci (#FFD500), nagłówki w wąskim kroju Archivo (wdth 76–80)
do 5,9 rem, godziny jako bohater (`.num` do 4,4 rem, tablica „Odjazdy” do 2,75 rem). Żółć dalej wyłącznie jako wypełnienie z tuszem #121212 albo jako cyfry i etykiety na czarnej szynie.
- **Teza w pierwszym ekranie:** nagłówek z żółtą „plakietką” słowa „odjazd”, zrzut panelu z nałożonym telefonem kierowcy oraz tablica „Odjazdy” (`DepartureBoard`).
  Jedyny autorski ruch strony: godziny na tablicy „przeskakują” o minutę (`.board-flip`), wyłączane przez `prefers-reduced-motion`.
- **Dowód zamiast ozdób:** prawdziwe zrzuty (`ScreenFrame`: obrys 2 px tuszu, cień „Pop”; `PhoneFrame`: ramka telefonu w CSS), ilustracja mapy floty jako rysunek SVG w tej samej grafice trasy.
- **Sekcje:** planowanie, zamówienia, trasy, aplikacja kierowcy (czarna), dowód dostawy (żółta, trzy opcje jako stacje 1–2–3), flota (Premium), „Jak to działa” (linia ze stacjami), cennik (dwie karty + tabela funkcji), FAQ (`<details>`), żółty pas zamykający, stopka.
- **Zakazy:** bez nadtytułów, bez siatki jednakowych kafelków, bez wymyślonych logotypów klientów i opinii; dane na ekranach opisane jako demonstracyjne.

### Landing: warstwa 3D i interakcje
Scena 3D jest w tym samym świecie (płaskie, tonalne bryły, czerń #141414 i żółć #FFD500, trasa jako żółta linia z czarnym obrysem, przystanki jako okrągłe stacje z numerem). Ruch niesie znaczenie:
postęp przewijania = postęp trasy. Pozostałe efekty (pochylenie ekranów, magnetyczne przyciski, klapki tablicy) są sterowane wskaźnikiem myszy i wyłączane na dotyku oraz przy `prefers-reduced-motion`.
