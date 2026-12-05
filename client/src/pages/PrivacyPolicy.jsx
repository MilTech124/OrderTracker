import { Link } from 'react-router-dom';
import LegalPage, { H, Mail, P, Phone, UL } from '../components/Layout/LegalPage.jsx';
import { PROVIDER } from '../lib/legal.js';

// Polityka ma opisywać to, co aplikacja faktycznie robi. Nowy dostawca zewnętrzny, nowe dane albo zmiana
// retencji (GPS_RETENTION_DAYS, PROOF_RETENTION_DAYS) = aktualizacja tutaj i w załączniku do regulaminu.

export default function PrivacyPolicy() {
  return (
    <LegalPage title="Polityka prywatności">
      <H>1. Kto jest administratorem danych</H>
      <P>
        Administratorem danych osobowych w opisanych niżej przypadkach jest <strong>{PROVIDER.name}</strong>,
        {' '}{PROVIDER.address}, NIP {PROVIDER.nip}, e-mail: <Mail />, telefon: <Phone />. W sprawach danych osobowych pisz na ten adres. Nie
        wyznaczyliśmy inspektora ochrony danych.
      </P>
      <P>Polityka obejmuje stronę internetową, aplikację w przeglądarce, panel kierowcy i aplikację kierowcy na telefon (w przygotowaniu).</P>

      <H>2. Dwie role: administrator i podmiot przetwarzający</H>
      <P>
        <strong>Jako administrator</strong> przetwarzamy dane osób, które do nas piszą, zakładają konto w Order Tracker,
        reprezentują firmy będące klientami lub rozliczają się z nami.
      </P>
      <P>
        <strong>Jako podmiot przetwarzający</strong> przetwarzamy dane wprowadzone do aplikacji przez firmę-klienta lub
        zbierane w jej imieniu: zamówienia (także przesłane przez API z jej sklepu lub systemu), dane odbiorców przesyłek
        (imię, nazwisko, telefon, adres, uwagi), konta i dane pracowników oraz kierowców (w tym numer prawa jazdy), dane
        pojazdów, lokalizację na trasie, zdjęcia i podpisy. Administratorem tych danych jest ta firma, a my przetwarzamy je
        na jej polecenie, na podstawie <Link className="link" to="/regulamin#powierzenie">umowy powierzenia</Link>. Jeśli
        jesteś odbiorcą przesyłki lub kierowcą, w sprawie swoich danych zwróć się najpierw do firmy, dla której realizowana
        jest dostawa lub praca.
      </P>

      <H>3. Jakie dane przetwarzamy jako administrator i po co</H>
      <UL>
        <li>
          <strong>Kontakt i wycena</strong> (e-mail, imię i nazwisko, firma, treść wiadomości): odpowiedź i przygotowanie
          oferty. Podstawa: art. 6 ust. 1 lit. b RODO (działania przed umową, gdy umowa dotyczy Ciebie) lub lit. f (obsługa
          korespondencji i przedstawicieli firm).
        </li>
        <li>
          <strong>Konto w aplikacji</strong> (imię i nazwisko, e-mail, hasło w postaci skrótu, rola, firma, plan, data
          i wersja akceptacji regulaminu): zawarcie i wykonanie umowy oraz bezpieczeństwo. Podstawa: art. 6 ust. 1 lit. b
          RODO, a dla osób działających w imieniu firmy — lit. f (wykonanie umowy z tą firmą).
        </li>
        <li>
          <strong>Dane techniczne</strong> (adres IP, rodzaj przeglądarki i urządzenia, logi serwera, nieudane logowania):
          działanie i bezpieczeństwo usługi. Podstawa: art. 6 ust. 1 lit. f RODO.
        </li>
        <li>
          <strong>Rozliczenia</strong> (dane na fakturach, płatności): obowiązki podatkowe i księgowe. Podstawa: art. 6
          ust. 1 lit. c RODO.
        </li>
        <li>
          <strong>Roszczenia i reklamacje</strong>: ustalanie, dochodzenie i obrona roszczeń oraz dowód zawarcia umowy.
          Podstawa: art. 6 ust. 1 lit. f RODO.
        </li>
      </UL>
      <P>
        Podanie danych jest dobrowolne, ale bez e-maila i hasła nie założysz konta, bez danych do faktury nie zawrzemy
        płatnej umowy, a bez adresu e-mail nie odpowiemy na pytanie. Dane o Tobie możemy też otrzymać od firmy, dla której
        pracujesz, gdy to ona zakłada Ci konto. Nie podejmujemy decyzji opartych wyłącznie na zautomatyzowanym
        przetwarzaniu, które wywoływałyby wobec Ciebie skutki prawne.
      </P>

      <H>4. Lokalizacja, aparat i aplikacja kierowcy</H>
      <UL>
        <li>
          <strong>Lokalizacja GPS</strong> (pozycja, dokładność, prędkość, kierunek, godzina) jest przekazywana tylko podczas
          rozpoczętej trasy, w planie z funkcją śledzenia. Aplikacja na telefon (po jej udostępnieniu) może ją zbierać także w tle i przy
          zablokowanym ekranie, po udzieleniu zgody w systemie telefonu. Lokalizacja może też pochodzić z lokalizatora
          zamontowanego w pojeździe. Zgodę systemową można cofnąć w ustawieniach telefonu.
        </li>
        <li>
          <strong>Aparat i podpis</strong>: zdjęcie potwierdzające dostawę i podpis odbiorcy. Aplikacja nie pobiera zdjęć
          z galerii ani nie korzysta z mikrofonu.
        </li>
        <li>
          <strong>Praca bez zasięgu</strong>: odhaczenia, pozycje, zdjęcia i podpisy czekają w pamięci telefonu i są
          wysyłane po powrocie internetu.
        </li>
        <li>
          <strong>Nawigacja</strong>: po wybraniu Google Maps, Waze lub Apple Maps adres albo współrzędne przystanku
          trafiają do tej aplikacji, na zasadach jej dostawcy. Podobnie, gdy ktoś sam udostępni trasę linkiem, kodem QR lub
          komunikatorem.
        </li>
      </UL>

      <H>5. Komu przekazujemy dane</H>
      <UL>
        <li>Vercel Inc. — hosting aplikacji i prywatny magazyn plików (zdjęcia dowodów dostawy),</li>
        <li>MongoDB — baza danych (MongoDB Atlas),</li>
        <li>
          usługi map i tras: OpenStreetMap (kafelki map, wyszukiwanie adresów — Nominatim), OSRM (wyznaczanie tras) i unpkg
          (pliki biblioteki mapowej). Trafiają do nich adresy lub współrzędne potrzebne do działania, a przy wczytywaniu map
          i plików także adres IP,
        </li>
        <li>dostawca poczty e-mail, biuro rachunkowe, obsługa prawna i informatyczna — w niezbędnym zakresie,</li>
        <li>organy publiczne, gdy wymagają tego przepisy,</li>
        <li>nabywca przedsiębiorstwa lub aplikacji, w razie ich przeniesienia.</li>
      </UL>
      <P>Nie sprzedajemy danych osobowych.</P>
      <P>
        Część dostawców ma siedzibę lub przetwarza dane poza Europejskim Obszarem Gospodarczym, m.in. w USA. Przekazywanie
        odbywa się na podstawie decyzji Komisji Europejskiej o odpowiednim stopniu ochrony (w tym EU–US Data Privacy
        Framework) lub standardowych klauzul umownych. O zastosowane zabezpieczenia i ich kopię możesz zapytać e-mailem.
      </P>

      <H>6. Cookies i pamięć urządzenia</H>
      <P>
        Strona i aplikacja <strong>nie używają</strong> cookies analitycznych ani reklamowych i nie ładują skryptów
        reklamowych. W pamięci przeglądarki lub telefonu zapisujemy to, co potrzebne do działania, którego oczekujesz: tokeny
        logowania i podstawowe dane konta kierowcy, ustawienia (motyw, kolory pilności, widok, wybraną nawigację), kolejkę
        danych czekających na wysłanie oraz pliki aplikacji przyspieszające jej uruchomienie. Dane te usuniesz, wylogowując
        się, czyszcząc dane strony lub odinstalowując aplikację. Czcionki ładujemy z własnego serwera.
      </P>
      <P>
        Narzędzia analityczne lub reklamowe, jeśli je kiedyś dodamy, uruchomimy dopiero po uzyskaniu Twojej zgody
        i po aktualizacji tej polityki.
      </P>

      <H>7. Jak długo przechowujemy dane</H>
      <UL>
        <li>dane konta: do usunięcia konta lub zakończenia umowy, a potem w niezbędnym zakresie do przedawnienia roszczeń,</li>
        <li>korespondencję: do zakończenia sprawy, a potem do przedawnienia roszczeń,</li>
        <li>dokumenty księgowe: przez okres wymagany przepisami (zwykle 5 lat od końca roku),</li>
        <li>logi techniczne: przez krótki okres potrzebny do bezpieczeństwa, zależny od ustawień dostawcy hostingu,</li>
        <li>
          ślad GPS i ostatnią pozycję na trasie: 30 dni po zakończeniu lub anulowaniu trasy, po czym są usuwane
          automatycznie przy najbliższym korzystaniu z aplikacji,
        </li>
        <li>zdjęcia i podpisy: 90 dni po zakończeniu lub anulowaniu trasy, usuwane w ten sam sposób,</li>
        <li>
          pozostałe dane firmy-klienta: przez czas trwania umowy, a po jej zakończeniu zgodnie z § 11{' '}
          <Link className="link" to="/regulamin#eksport">regulaminu</Link>.
        </li>
      </UL>

      <H>8. Twoje prawa</H>
      <P>
        Masz prawo dostępu do danych i otrzymania ich kopii, sprostowania, usunięcia, ograniczenia przetwarzania,
        przenoszenia oraz <strong>sprzeciwu wobec przetwarzania opartego na prawnie uzasadnionym interesie</strong>. Gdy
        przetwarzanie opiera się na zgodzie, możesz ją cofnąć w każdej chwili, bez wpływu na wcześniejsze przetwarzanie.
        Napisz na <Mail />. Możesz też złożyć skargę do Prezesa Urzędu Ochrony Danych Osobowych (ul. Stawki 2, 00-193
        Warszawa).
      </P>

      <H>9. Bezpieczeństwo</H>
      <P>
        Połączenie z aplikacją jest szyfrowane (HTTPS), hasła przechowujemy wyłącznie w postaci skrótów, zdjęcia dowodów
        dostawy są prywatne, a dostęp do danych firm jest rozdzielony: każda firma widzi tylko własne dane.
      </P>

      <H>10. Zmiany polityki</H>
      <P>
        Politykę aktualizujemy, gdy zmienia się aplikacja, dostawcy lub przepisy. Aktualna wersja jest zawsze pod tym
        adresem, a datę ostatniej zmiany podajemy na górze strony.
      </P>
    </LegalPage>
  );
}
