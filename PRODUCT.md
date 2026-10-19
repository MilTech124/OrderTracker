# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Głównym użytkownikiem jest dyspozytor / pracownik biura firmy transportowej lub dostawczej: pracuje na dużym ekranie, przyjmuje i porządkuje zamówienia, planuje trasy na mapie, przypisuje kierowców i pojazdy. Drugorzędni, ale realni użytkownicy: kierowcy (telefon, PWA, w aucie, odhaczają przystanki, GPS), zwykli użytkownicy firmy wprowadzający własne zamówienia, super admin zarządzający firmami i planami.

## Product Purpose
Order Tracker to wieloosobowa (multi-tenant, osobne dane per firma) aplikacja do śledzenia zamówień na mapie, planowania tras dostaw (przycisk „Zaplanuj mi” układa najkrótszą trasę od siedziby, szacuje czas z pobytem u klienta, ręczna kolejność drag&drop; liczba przystanków nie jest ograniczona, a podział na etapy dotyczy tylko podglądu w Google Maps), prowadzenia tras w realizacji z podglądem kierowców na żywo i mapą floty (plan premium, telefon kierowcy albo lokalizator GPS w aucie) oraz przyjmowania zamówień z zewnętrznych systemów przez API. Sukces: dyspozytor w kilka sekund widzi co jest pilne, a zamówienie od wpisania do dostarczenia przechodzi bez tarcia.

## Positioning
Zamówienia, mapa, trasa i kierowca w jednym narzędziu: z listy „nowych" zamówień buduje się trasę na mapie, a ta po starcie realizacji żyje jako ślad GPS kierowcy. Pilność liczona z daty dostawy (kolor pinezki), kolejki statusów, plany basic/premium.

## Operating Context
Biuro: duży monitor, długie sesje, wiele zamówień naraz, filtry, import/eksport CSV. Kierowca: smartfon w aucie (PWA, geolokalizacja z kolejką offline: w ruchu co ≥15 s lub 30 m, na postoju co minutę; tylko podczas trasy w realizacji), dzień i noc. Wszystko po polsku, waluta PLN, polskie adresy (geokodowanie Nominatim, mapa OSM/Leaflet, OSRM).

## Capabilities and Constraints
- Stack klienta: React 18 + Vite + Tailwind 3 + react-leaflet + lucide-react + @dnd-kit; zostaje bez zmian. Brak nowych ciężkich zależności bez powodu.
- Role: `user`, `admin`, `superadmin`, osobny `driver` (osobny layout `/driver`).
- Statusy zamówień: nowe, w_trakcie, w_trasie, dostarczone, anulowane. Statusy tras: zaplanowana, w_realizacji, zakonczona, anulowana. Pilność: po terminie / pilne / wkrótce / później / brak daty (kolory konfigurowalne w Ustawieniach).
- Cykl życia trasy i reguły statusów zamówień (zapis trasy → w_trasie, zakończenie → dostarczone, anulowanie/usunięcie nie zmienia statusów) nie mogą się zmienić. Kierowca może sam rozpocząć i zakończyć trasę (zakończenie dopiero po odhaczeniu wszystkich przystanków); dyspozytor nadal może zmienić status.
- Funkcje Premium (śledzenie GPS, mapa floty, lokalizatory w pojazdach) są egzekwowane po stronie serwera, nie tylko w interfejsie.
- Dane lokalizacji są zbierane wyłącznie podczas trasy w realizacji i czyszczone po `GPS_RETENTION_DAYS` (domyślnie 30) od jej zakończenia.
- Strona planowania pokazuje tylko zamówienia `nowe`.
- PWA (manifest, ikony w `client/public`).
- Cały UI po polsku.

## Brand Commitments
Nazwa: „Order Tracker" (skrót „Orders" w PWA). Poprzednia identyfikacja (indygo, gradienty) nie jest wiążąca. Redesign ma ją zastąpić.

## Evidence on Hand
Brak logo, zdjęć ani opinii klientów. Brak obrazów generowanych: grafiki w UI (ilustracje, tła, puste stany, pinezki) tworzone jako wektorowe SVG w repozytorium. Danych demonstracyjnych w UI nie wolno przedstawiać jako prawdziwych klientów.

## Product Principles
1. Najpierw to, co pilne: pilność i status czytelne bez klikania.
2. Mapa i lista to jedna przestrzeń robocza, nie dwa osobne ekrany.
3. Dyspozytor pracuje długo i szybko: gęstość informacji bez chaosu, jedna akcja główna na widok.
4. Kierowca ma jedną rękę i słońce w oczach: duże cele dotykowe, wysoki kontrast.
5. Każdy stan (pusty, ładowanie, błąd) jest zaprojektowany, nie pominięty.

## Accessibility & Inclusion
Jasny i ciemny motyw z przełącznikiem (domyślnie wg systemu, wybór zapamiętany). Kontrast co najmniej WCAG AA, widoczny focus, cele dotykowe ≥ 44 px dla kierowcy, szanowanie `prefers-reduced-motion`.
