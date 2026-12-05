import { Link } from 'react-router-dom';
import LegalPage, { H, Mail, OL, P, Phone, UL } from '../components/Layout/LegalPage.jsx';
import { PROVIDER } from '../lib/legal.js';

// Regulamin usługi (B2B). Model: sprzedajemy wyłącznie DOSTĘP do aplikacji (SaaS), nigdy program ani prawa do niego.
// Terminy w § 11 wynikają z art. 25 rozporządzenia (UE) 2023/2854 (Data Act) — nie skracać ani nie wydłużać bez sprawdzenia.
// Okresy 30 i 90 dni muszą zgadzać się z GPS_RETENTION_DAYS i PROOF_RETENTION_DAYS na serwerze.

export default function Terms() {
  return (
    <LegalPage title="Regulamin usługi Order Tracker">
      <P>
        <strong>Najważniejsze w skrócie:</strong> sprzedajemy dostęp do działającej usługi internetowej, a nie program,
        jego kod ani prawa do niego. Dotyczy to także opłaty jednorazowej, przy której zapewniamy dostęp przez co
        najmniej 12 miesięcy. Aplikacja się rozwija, więc jej funkcje i wygląd mogą się zmieniać. Aplikacja kierowcy na
        telefon jest jeszcze w przygotowaniu i jest objęta osobną opłatą roczną. Usługa jest przeznaczona dla firm.
        Wiążące są poniższe paragrafy.
      </P>

      <H id="postanowienia">§ 1. Usługodawca i zakres regulaminu</H>
      <OL>
        <li>
          Usługodawcą jest <strong>{PROVIDER.name}</strong>, {PROVIDER.address}, NIP {PROVIDER.nip}, e-mail: <Mail />,
          telefon: <Phone /> (dalej: „Usługodawca”).
        </li>
        <li>
          Regulamin określa zasady świadczenia usług drogą elektroniczną w ramach Order Tracker: aplikacji w przeglądarce,
          panelu kierowcy, aplikacji kierowcy na telefon (w przygotowaniu, § 5 ust. 1) oraz interfejsów API (dalej łącznie: „Usługa” lub „Aplikacja”).
        </li>
        <li>
          Integralną częścią regulaminu jest <a className="link" href="#powierzenie">załącznik — umowa powierzenia przetwarzania danych</a>.
          Zasady przetwarzania danych, których administratorem jest Usługodawca, opisuje{' '}
          <Link className="link" to="/polityka-prywatnosci">polityka prywatności</Link>.
        </li>
        <li>
          Indywidualna umowa lub przyjęta przez Klienta oferta mają pierwszeństwo przed regulaminem w zakresie, w jakim
          regulują daną sprawę inaczej. Regulaminów i wzorców umów Klienta nie stosuje się, chyba że Usługodawca przyjmie je
          wyraźnie na piśmie lub w formie dokumentowej.
        </li>
      </OL>

      <H id="klient">§ 2. Dla kogo jest Usługa i zawarcie umowy</H>
      <OL>
        <li>
          Usługa jest przeznaczona wyłącznie dla przedsiębiorców i innych podmiotów działających w celu zawodowym (dalej:
          „Klient”). Nie jest oferowana konsumentom.
        </li>
        <li>
          „Użytkownik” to osoba korzystająca z Usługi na koncie założonym przez Klienta lub dla niego, w tym dyspozytor
          i kierowca. Za działania i zaniechania Użytkowników Klient odpowiada jak za własne.
        </li>
        <li>
          Umowa zostaje zawarta z chwilą założenia konta i zaakceptowania regulaminu albo przyjęcia oferty Usługodawcy.
          Osoba, która to robi, oświadcza, że działa w celu zawodowym i jest umocowana do działania w imieniu Klienta.
        </li>
        <li>
          Samo założenie konta nie uprawnia do funkcji płatnych ani do konta firmowego. Uruchamia je Usługodawca po
          uzgodnieniu zakresu i opłat. Usługodawca może odmówić uruchomienia konta lub usunąć konto, które nie zostało
          powiązane z firmą.
        </li>
        <li>
          Jeżeli Klient będący osobą fizyczną zawiera umowę bezpośrednio związaną z jego działalnością, która nie ma dla
          niego charakteru zawodowego (w rozumieniu art. 385<sup>5</sup> Kodeksu cywilnego i przepisów o prawach
          konsumenta), przysługują mu prawa wynikające z bezwzględnie obowiązujących przepisów. Postanowienia regulaminu
          sprzeczne z tymi przepisami nie mają do niego zastosowania. W szczególności może on odstąpić od umowy zawartej na
          odległość w terminie 14 dni bez podania przyczyny, wysyłając oświadczenie na <Mail />. Jeżeli na jego wyraźne
          żądanie świadczenie zaczęło się przed upływem tego terminu, płaci za świadczenia spełnione do chwili odstąpienia.
        </li>
      </OL>

      <H id="dostep">§ 3. Przedmiot umowy: dostęp do Usługi, nie sprzedaż programu</H>
      <OL>
        <li>
          Przedmiotem umowy jest wyłącznie <strong>odpłatny lub nieodpłatny dostęp do Usługi</strong> udostępnianej przez
          Usługodawcę (model SaaS). Umowa <strong>nie jest sprzedażą programu komputerowego</strong>, egzemplarza programu,
          kodu źródłowego ani wynikowego, bazy danych jako produktu ani jakichkolwiek praw własności intelektualnej.
        </li>
        <li>
          Dotyczy to każdej formy zapłaty, w tym <strong>opłaty jednorazowej</strong>, abonamentu, opłat za wdrożenie,
          konfigurację, szkolenie i prace na zamówienie. Żadna z nich nie przenosi praw autorskich, praw pokrewnych, praw do
          baz danych, znaków towarowych, know-how ani prawa do otrzymania kodu lub uruchomienia Aplikacji na własnej
          infrastrukturze.
        </li>
        <li>
          Wszelkie prawa do Aplikacji, jej kodu, projektu graficznego, dokumentacji, nazw i oznaczeń przysługują
          Usługodawcy lub podmiotom, od których uzyskał uprawnienia. Komponenty open source i dane map (m.in. © autorzy
          OpenStreetMap) podlegają własnym licencjom.
        </li>
        <li>
          Na czas trwania umowy Klient otrzymuje niewyłączne, nieprzenoszalne, bez prawa udzielania sublicencji, prawo
          korzystania z Usługi na potrzeby własnej działalności, w zakresie wybranego planu. Aplikację kierowcy można
          instalować tylko na urządzeniach osób wykonujących pracę lub usługi dla Klienta. Prawo to wygasa wraz z umową.
        </li>
        <li>Bez uprzedniej pisemnej zgody Usługodawcy Klient i Użytkownicy nie mogą:
          <UL>
            <li>kopiować, modyfikować, tłumaczyć ani tworzyć opracowań Aplikacji,</li>
            <li>
              dekompilować, deasemblować ani odtwarzać kodu, poza przypadkami, w których zezwalają na to bezwzględnie
              obowiązujące przepisy,
            </li>
            <li>
              sprzedawać, wynajmować, odsprzedawać dostępu, udostępniać Usługi podmiotom trzecim ani oferować jej pod
              własną marką,
            </li>
            <li>wykorzystywać Usługi do budowy produktu konkurencyjnego lub kopiowania jej funkcji i wyglądu,</li>
            <li>
              obchodzić zabezpieczeń, ograniczeń planu i limitów, masowo pobierać danych w sposób inny niż przez udostępnione
              funkcje i API ani przeprowadzać testów penetracyjnych lub obciążeniowych,
            </li>
            <li>usuwać informacji o prawach autorskich i oznaczeń.</li>
          </UL>
        </li>
        <li>
          Funkcje, poprawki i dostosowania wykonane na prośbę lub zlecenie Klienta pozostają częścią Aplikacji, należą do
          Usługodawcy i mogą być udostępniane innym klientom, chyba że odrębna umowa pisemna stanowi inaczej. Pomysły
          i uwagi zgłoszone przez Klienta Usługodawca może wykorzystać bez wynagrodzenia i ograniczeń.
        </li>
        <li>
          Za każde zawinione naruszenie polegające na skopiowaniu Aplikacji, pozyskaniu jej kodu, odsprzedaży dostępu lub
          wykorzystaniu jej do budowy produktu konkurencyjnego Klient zapłaci karę umowną w wysokości 20 000 zł.
          Usługodawca może dochodzić odszkodowania przewyższającego tę karę.
        </li>
      </OL>

      <H id="zmiany-uslugi">§ 4. Rozwój i zmiany Aplikacji</H>
      <OL>
        <li>
          Aplikacja jest stale rozwijana. Usługodawca może w dowolnym czasie ją <strong>zmieniać i ulepszać</strong>:
          dodawać, przebudowywać, łączyć, ograniczać i usuwać funkcje, zmieniać wygląd, sposób obsługi, technologię,
          integracje, dostawców zewnętrznych, wymagania techniczne oraz zawartość planów.
        </li>
        <li>
          Klient nabywa dostęp do Usługi w jej <strong>aktualnym kształcie</strong>. Nie nabywa prawa do określonej wersji,
          wyglądu ani niezmienności funkcji. Zapowiedzi, plany rozwoju, makiety, zrzuty ekranu i prezentacje nie są
          zobowiązaniem do wykonania lub utrzymania funkcji.
        </li>
        <li>
          Nowe funkcje mogą być dodatkowo płatne lub dostępne tylko w wybranych planach. Funkcje oznaczone jako testowe
          (beta) mogą działać niepełnie i zostać wycofane bez uprzedzenia.
        </li>
        <li>
          Jeżeli Usługodawca trwale usuwa bez porównywalnego zamiennika funkcję podstawową (prowadzenie zamówień,
          planowanie tras albo obsługę trasy przez kierowcę), zawiadomi o tym co najmniej 14 dni wcześniej, a Klient może
          wypowiedzieć umowę ze skutkiem na dzień zmiany. Krótszy termin jest dopuszczalny, gdy zmiany wymagają przepisy,
          bezpieczeństwo albo decyzja dostawcy zewnętrznego niezależna od Usługodawcy.
        </li>
        <li>
          Zmiana Aplikacji zgodna z tym paragrafem nie stanowi wady ani nienależytego wykonania umowy, nie wymaga zmiany
          regulaminu i nie daje prawa do obniżenia lub zwrotu opłat ani do odszkodowania.
        </li>
      </OL>

      <H id="dzialanie">§ 5. Działanie Usługi i jej ograniczenia</H>
      <OL>
        <li>
          <strong>Aplikacja kierowcy na telefon nie jest jeszcze ukończona.</strong> Do czasu jej udostępnienia kierowcy
          korzystają z panelu kierowcy w przeglądarce, a funkcje wymagające aplikacji na telefon (m.in. śledzenie GPS
          w tle i przy zablokowanym ekranie) nie są dostępne. Usługodawca nie gwarantuje terminu jej ukończenia. Brak tej
          aplikacji do czasu udostępnienia nie stanowi wady Usługi. Opłatę za nią określa § 8 ust. 3.
        </li>
        <li>
          Usługodawca dokłada starań, aby Usługa działała poprawnie, ale <strong>nie gwarantuje jej nieprzerwanego ani
          bezbłędnego działania</strong> i nie udziela gwarancji poziomu dostępności (SLA), o ile nie uzgodniono jej
          odrębnie na piśmie. Mogą występować przerwy techniczne, aktualizacje i awarie.
        </li>
        <li>
          Usługa korzysta z rozwiązań podmiotów trzecich (m.in. hosting, baza danych, mapy, wyszukiwanie adresów,
          wyznaczanie tras, systemy telefonów, aplikacje nawigacyjne, lokalizatory GPS). Mogą one działać z przerwami,
          mieć limity lub przestać być dostępne.
        </li>
        <li>
          Kolejność przystanków, dystanse, czasy przejazdu, ETA, współrzędne adresów i wykrycie przyjazdu są
          <strong> szacunkowe</strong> i mogą być błędne; nie uwzględniają korków, a mapy i trasy mogą nie uwzględniać
          ograniczeń dla danego pojazdu (masa, wysokość, zakazy, ADR). Klient i kierowca muszą je weryfikować.
        </li>
        <li>
          Kierowca ma przestrzegać przepisów ruchu drogowego i nie może obsługiwać telefonu w sposób zagrażający
          bezpieczeństwu. Decyzje o trasie i sposobie jazdy należą do kierowcy i Klienta.
        </li>
        <li>
          Usługa nie jest tachografem, systemem ewidencji czasu pracy, systemem bezpieczeństwa ani alarmowym. Podpis
          i zdjęcie zebrane jako dowód dostawy nie są kwalifikowanym podpisem elektronicznym, a Usługodawca nie gwarantuje
          ich mocy dowodowej.
        </li>
        <li>
          Ślad GPS jest usuwany po 30 dniach, a zdjęcia i podpisy po 90 dniach od zakończenia lub anulowania trasy.
          Klient, który potrzebuje ich dłużej, musi je wcześniej zapisać we własnym zakresie.
        </li>
        <li>
          Usługa nie zastępuje własnej dokumentacji i kopii danych Klienta. Klient powinien regularnie eksportować dane,
          których utrata byłaby dla niego dotkliwa.
        </li>
      </OL>

      <H id="wymagania">§ 6. Wymagania techniczne i bezpieczeństwo</H>
      <OL>
        <li>
          Potrzebne są: urządzenie z dostępem do internetu, aktualna przeglądarka z włączoną obsługą JavaScript i pamięci
          lokalnej oraz adres e-mail. Aplikacja kierowcy wymaga telefonu z Androidem lub iOS w obsługiwanej wersji, a dla
          funkcji GPS i dowodu dostawy — zgody na lokalizację (także w tle) i aparat.
        </li>
        <li>
          Korzystanie z internetu wiąże się z zagrożeniami, m.in. złośliwym oprogramowaniem, wyłudzaniem haseł
          i nieuprawnionym dostępem. Należy używać silnych haseł i aktualnego oprogramowania.
        </li>
        <li>
          Klient i Użytkownicy chronią hasła i klucze API, nie udostępniają ich osobom nieuprawnionym i niezwłocznie
          zgłaszają podejrzenie ich wycieku. Działania wykonane z użyciem tych danych uznaje się za działania Klienta,
          chyba że wynikają z winy Usługodawcy.
        </li>
        <li>
          Klient niezwłocznie dezaktywuje konta osób, które nie powinny mieć już dostępu. Zbyt intensywne korzystanie
          z API lub Usługi, zagrażające jej działaniu, może zostać ograniczone limitami.
        </li>
      </OL>

      <H id="obowiazki">§ 7. Dane i obowiązki Klienta</H>
      <OL>
        <li>
          Dane wprowadzone do Usługi przez Klienta pozostają jego danymi. Klient udziela Usługodawcy prawa do ich
          przetwarzania w zakresie potrzebnym do świadczenia, zabezpieczania i rozwijania Usługi. Usługodawca może tworzyć
          i wykorzystywać zbiorcze statystyki, które nie pozwalają zidentyfikować Klienta ani osób.
        </li>
        <li>
          Klient odpowiada za legalność, prawdziwość i aktualność danych oraz za posiadanie podstawy prawnej do ich
          przetwarzania i poinformowanie osób, których dotyczą (odbiorców, kierowców, pracowników).
        </li>
        <li>
          <strong>Monitoring lokalizacji kierowców prowadzi Klient.</strong> To on, przed włączeniem funkcji GPS, spełnia
          obowiązki wynikające z RODO i prawa pracy (m.in. art. 22<sup>2</sup> i 22<sup>3</sup> Kodeksu pracy: określenie
          celu i zakresu monitoringu oraz uprzednie poinformowanie pracowników), a wobec współpracowników niebędących
          pracownikami — analogiczne obowiązki informacyjne. Komunikat wyświetlany w Aplikacji tego nie zastępuje.
        </li>
        <li>
          Zabronione jest wprowadzanie treści bezprawnych, naruszających prawa osób trzecich lub złośliwego
          oprogramowania, a także danych szczególnych kategorii (art. 9 RODO) i danych o wyrokach (art. 10 RODO).
        </li>
        <li>
          Klient zwolni Usługodawcę z odpowiedzialności i naprawi szkodę (w tym kary, odszkodowania i uzasadnione koszty
          obsługi prawnej) wynikającą z roszczeń osób trzecich lub organów spowodowanych naruszeniem przez Klienta lub
          Użytkownika regulaminu albo przepisów.
        </li>
      </OL>

      <H id="oplaty">§ 8. Plany i opłaty</H>
      <OL>
        <li>
          Zakres planu, wysokość opłat, podatek VAT i terminy płatności określa oferta lub umowa. Informacje o cenach na
          stronie internetowej mają charakter informacyjny i nie są ofertą w rozumieniu Kodeksu cywilnego. Płatności
          odbywają się na podstawie faktury, w terminie na niej wskazanym.
        </li>
        <li>
          <strong>Opłata jednorazowa</strong> jest ceną dostępu do Usługi na czas nieoznaczony, bez abonamentu za objęty
          nią zakres. Nie obejmuje opłaty za aplikację kierowcy na telefon (ust. 3).{' '}
          <strong>Usługodawca zapewnia ten dostęp przez co najmniej 12 miesięcy od jego uruchomienia.</strong> Jeżeli
          przed upływem tego czasu zakończy świadczenie Usługi lub wypowie umowę z przyczyn niezawinionych przez Klienta,
          zwróci opłatę jednorazową w całości w terminie 14 dni od zakończenia dostępu. Opłata nie gwarantuje dostępu
          dożywotnio, nie obejmuje własności programu ani nowych płatnych modułów i prac na zamówienie, chyba że oferta
          stanowi inaczej. Usługodawca może wypowiedzieć taką umowę lub zakończyć świadczenie Usługi z zachowaniem
          6-miesięcznego okresu wypowiedzenia. Jeżeli dostęp kończy się po upływie 12 miesięcy, opłata nie podlega
          zwrotowi.
        </li>
        <li>
          <strong>Aplikacja kierowcy na telefon — opłata roczna.</strong> Korzystanie z tej aplikacji, po jej
          udostępnieniu, jest płatne{' '}
          <strong>od 800 do 1000 zł rocznie</strong>, zależnie od natężenia korzystania (ruchu), o ile oferta nie stanowi
          inaczej. Opłata obejmuje administrację i utrzymanie związane z aplikacją oraz opłaty związane z aplikacjami.
          Nalicza się ją za każde kolejne 12 miesięcy od uruchomienia aplikacji u Klienta, nie wcześniej niż po jej
          udostępnieniu; Klient, który z niej nie korzysta, nie płaci tej opłaty. Kwotę na dany okres Usługodawca wskazuje
          w ofercie lub na fakturze. O zmianie tego przedziału zawiadamia co najmniej 30 dni przed nowym okresem; Klient,
          który się nie zgadza, może zrezygnować z aplikacji przed jego rozpoczęciem.
        </li>
        <li>
          <strong>Abonament</strong> jest płatny za miesięczne okresy rozliczeniowe. Niewykorzystywanie Usługi nie zwalnia
          z opłaty. Usługodawca może zmienić wysokość abonamentu, zawiadamiając co najmniej 30 dni wcześniej; Klient, który
          się nie zgadza, może wypowiedzieć umowę ze skutkiem na dzień wejścia zmiany w życie.
        </li>
        <li>
          Opłaty zapłacone nie podlegają zwrotowi, w tym za rozpoczęty okres rozliczeniowy, chyba że regulamin, umowa lub
          bezwzględnie obowiązujące przepisy stanowią inaczej. Jeżeli Usługodawca wypowie umowę bez winy Klienta, zwróci
          opłatę abonamentową lub roczną opłatę za aplikację kierowcy za niewykorzystany czas.
        </li>
        <li>
          W razie opóźnienia w płatności Usługodawcy należą się odsetki i rekompensata za koszty odzyskiwania należności
          przewidziane dla transakcji handlowych, a po bezskutecznym wezwaniu z 7-dniowym terminem może zawiesić dostęp.
        </li>
      </OL>

      <H id="czas">§ 9. Czas trwania i zakończenie umowy</H>
      <OL>
        <li>Umowa jest zawierana na czas nieoznaczony, o ile oferta nie stanowi inaczej.</li>
        <li>
          Abonament każda strona może wypowiedzieć z zachowaniem miesięcznego okresu wypowiedzenia, ze skutkiem na koniec
          okresu rozliczeniowego.
        </li>
        <li>
          Klient, który uiścił opłatę jednorazową, oraz posiadacz konta nieodpłatnego mogą zakończyć umowę w każdym czasie
          z zachowaniem miesięcznego okresu wypowiedzenia. Usługodawca może wypowiedzieć umowę o konto nieodpłatne
          z zachowaniem 14-dniowego okresu, a umowę z opłatą jednorazową — na zasadach § 8 ust. 2.
        </li>
        <li>
          Usługodawca może wypowiedzieć umowę ze skutkiem natychmiastowym, gdy Klient istotnie narusza regulamin (w
          szczególności § 3 lub § 7), zalega z płatnością ponad 14 dni mimo wezwania, korzysta z Usługi niezgodnie z prawem
          albo gdy otwarto jego likwidację. Opłaty nie podlegają wtedy zwrotowi.
        </li>
        <li>
          Wypowiedzenie wymaga co najmniej formy dokumentowej (e-mail z adresu przypisanego do konta lub na <Mail />).
        </li>
      </OL>

      <H id="zawieszenie">§ 10. Zawieszenie dostępu</H>
      <P>
        Usługodawca może w niezbędnym zakresie zawiesić dostęp, zablokować klucz API lub usunąć treść, gdy wymaga tego
        bezpieczeństwo Usługi lub danych, przepis, żądanie organu, uzasadnione podejrzenie naruszenia regulaminu albo
        opóźnienie w płatności na zasadach § 8 ust. 6. Poinformuje o tym Klienta wraz z przyczyną, o ile prawo na to
        pozwala. Zawieszenie z przyczyn leżących po stronie Klienta nie zwalnia z opłat.
      </P>

      <H id="eksport">§ 11. Zmiana dostawcy, eksport i usunięcie danych (Data Act)</H>
      <OL>
        <li>
          Klient może w każdej chwili zawiadomić na <Mail />, że chce przejść do innego dostawcy, przenieść dane na własną
          infrastrukturę albo je usunąć. Okres wypowiedzenia rozpoczynający zmianę nie przekracza dwóch miesięcy
          (przy abonamencie i opłacie jednorazowej obowiązują terminy z § 9, nie dłuższe niż ten limit).
        </li>
        <li>
          Po okresie wypowiedzenia następuje okres przejściowy, maksymalnie 30 dni kalendarzowych, w którym Usługa działa
          nadal, a Usługodawca zapewnia rozsądną pomoc w przeniesieniu, informuje o znanych ryzykach i utrzymuje
          bezpieczeństwo danych. Jeżeli ten termin jest technicznie niewykonalny, Usługodawca zawiadomi o tym w ciągu 14 dni
          roboczych od zgłoszenia, uzasadni i wskaże termin zastępczy nie dłuższy niż 7 miesięcy. Klient może raz wydłużyć
          okres przejściowy na czas, który uzna za właściwy. Za okresy, w których Usługa działa, należą się zwykłe opłaty
          okresowe.
        </li>
        <li>
          Eksportowi podlegają dane wprowadzone przez Klienta i powstałe z jego korzystania z Usługi: zamówienia, trasy
          i przystanki, kierowcy, pojazdy, użytkownicy (bez haseł), ustawienia firmy oraz — jeśli nie zostały jeszcze
          usunięte zgodnie z § 5 ust. 7 — ślady GPS i dowody dostawy. Zamówienia można eksportować samodzielnie do CSV;
          pozostałe dane Usługodawca przekazuje na żądanie w powszechnie używanym formacie nadającym się do odczytu
          maszynowego (np. CSV, JSON i pliki graficzne).
        </li>
        <li>
          Eksport nie obejmuje kodu, algorytmów, konfiguracji, mechanizmów bezpieczeństwa, wewnętrznych logów ani innych
          elementów stanowiących własność intelektualną lub tajemnicę przedsiębiorstwa Usługodawcy.
        </li>
        <li>
          Usługodawca nie pobiera opłat za zmianę dostawcy. Dodatkowe usługi migracyjne wykraczające poza wymagane
          przepisami mogą być odpłatne po wcześniejszym uzgodnieniu.
        </li>
        <li>
          Po zakończeniu okresu przejściowego, a przy zakończeniu umowy z innej przyczyny — po jej zakończeniu, Klient ma
          co najmniej 30 dni kalendarzowych na pobranie danych. Potem Usługodawca usuwa je w ciągu 30 dni, z wyjątkiem
          danych, których przechowywanie nakazują przepisy; kopie zapasowe są nadpisywane w zwykłym cyklu.
        </li>
        <li>
          Umowa wygasa z chwilą skutecznej zmiany dostawcy, o czym Usługodawca zawiadomi Klienta, a gdy Klient chce tylko
          usunąć dane — z upływem okresu wypowiedzenia.
        </li>
      </OL>

      <H id="odpowiedzialnosc">§ 12. Odpowiedzialność</H>
      <OL>
        <li>
          W najszerszym zakresie dozwolonym przez prawo Usługa jest świadczona w stanie, w jakim jest udostępniana („tak
          jak jest”). Usługodawca nie zapewnia, że spełni ona szczególne potrzeby Klienta lub przyniesie określone efekty,
          a rękojmia za wady jest wyłączona.
        </li>
        <li>
          Usługodawca nie odpowiada za utracone korzyści, utratę zysków, kontraktów, renomy, szkody pośrednie, kary umowne
          należne od Klienta osobom trzecim, opóźnienia dostaw, koszty paliwa i czasu pracy ani za utratę danych, której
          można było uniknąć, eksportując je.
        </li>
        <li>
          Usługodawca nie odpowiada za skutki działania lub awarii usług podmiotów trzecich, sieci i urządzeń, błędnych
          danych wprowadzonych przez Klienta, nieprzestrzegania regulaminu, udostępnienia haseł lub kluczy, siły wyższej
          (m.in. klęsk żywiołowych, wojny, cyberataków mimo należytych zabezpieczeń, awarii infrastruktury, decyzji władz).
        </li>
        <li>
          Łączna odpowiedzialność Usługodawcy ze wszystkich tytułów w związku z umową jest ograniczona do sumy opłat netto
          zapłaconych przez Klienta za dostęp do Usługi w ciągu 12 miesięcy przed zdarzeniem wywołującym szkodę, a gdy
          w tym czasie nie było opłat albo ich suma jest niższa — do 500 zł. Wobec kont nieodpłatnych Usługodawca odpowiada
          tylko za szkodę wyrządzoną umyślnie.
        </li>
        <li>
          Ograniczenia nie dotyczą szkody wyrządzonej umyślnie, szkody na osobie ani innych przypadków, w których
          ograniczenie jest niedopuszczalne, w tym odpowiedzialności wobec osób, których dane dotyczą.
        </li>
      </OL>

      <H id="reklamacje">§ 13. Reklamacje, kontakt i zgłaszanie treści</H>
      <OL>
        <li>
          Reklamacje należy przesyłać na <Mail />, podając firmę, konto, opis problemu i datę jego wystąpienia, najlepiej
          w ciągu 14 dni od zdarzenia. Usługodawca odpowiada w ciągu 14 dni.
        </li>
        <li>
          Ten sam adres jest punktem kontaktowym w rozumieniu aktu o usługach cyfrowych (UE) 2022/2065, w językach polskim
          i angielskim. Można tam zgłaszać treści bezprawne, wskazując treść, jej lokalizację, uzasadnienie i dane
          zgłaszającego. Zgłoszenia ocenia człowiek; o decyzji i możliwości jej zakwestionowania informujemy zainteresowanych.
          Treści Klientów nie są publicznie dostępne i nie prowadzimy ich ogólnego monitorowania.
        </li>
      </OL>

      <H id="zmiany-regulaminu">§ 14. Zmiany regulaminu</H>
      <OL>
        <li>
          Usługodawca może zmienić regulamin z ważnych przyczyn: zmiany przepisów, orzecznictwa lub wytycznych organów,
          zmiany funkcji, planów lub modelu działania Usługi, zmiany dostawców, względów bezpieczeństwa, zmiany danych
          Usługodawcy albo potrzeby usunięcia niejasności i błędów.
        </li>
        <li>
          O zmianie zawiadomi e-mailem lub w Aplikacji co najmniej 14 dni przed jej wejściem w życie (krócej, gdy wymaga
          tego prawo lub bezpieczeństwo). Klient, który nie akceptuje zmiany, może przed tym dniem wypowiedzieć umowę ze
          skutkiem na dzień jej wejścia w życie. Dalsze korzystanie z Usługi po tym dniu oznacza akceptację.
        </li>
      </OL>

      <H id="koncowe">§ 15. Postanowienia końcowe</H>
      <OL>
        <li>Stosuje się prawo polskie. Spory rozstrzyga sąd właściwy dla siedziby Usługodawcy, z zastrzeżeniem § 2 ust. 5.</li>
        <li>
          Klient nie może przenieść praw ani obowiązków z umowy bez pisemnej zgody Usługodawcy. Usługodawca może je
          przenieść na następcę prawnego lub nabywcę przedsiębiorstwa albo Aplikacji, zawiadamiając Klienta; Klient może
          wtedy wypowiedzieć umowę w ciągu 30 dni.
        </li>
        <li>Nieważność któregokolwiek postanowienia nie wpływa na ważność pozostałych.</li>
        <li>
          Postanowienia o prawach do Aplikacji, odpowiedzialności, danych i sporach obowiązują także po zakończeniu umowy.
        </li>
      </OL>

      <H id="powierzenie">Załącznik. Umowa powierzenia przetwarzania danych (art. 28 RODO)</H>
      <OL>
        <li>
          <strong>Strony i przedmiot.</strong> Klient (administrator albo podmiot przetwarzający działający za zgodą
          administratora) powierza Usługodawcy przetwarzanie danych osobowych wprowadzanych do Usługi, na czas trwania umowy
          i okresów z § 11, w celu świadczenia Usługi. Przetwarzanie obejmuje m.in. zapisywanie, porządkowanie,
          udostępnianie uprawnionym Użytkownikom, obliczanie tras i usuwanie, w sposób ciągły i zautomatyzowany.
        </li>
        <li>
          <strong>Osoby i dane.</strong> Odbiorcy przesyłek i klienci Klienta, kierowcy, pracownicy i współpracownicy:
          imię i nazwisko, telefon, e-mail, adres, treść zamówień i uwag, numer prawa jazdy, dane pojazdów, lokalizacja,
          prędkość i kierunek jazdy, zdjęcia i podpisy.
        </li>
        <li>
          <strong>Polecenia.</strong> Usługodawca przetwarza dane tylko na udokumentowane polecenie Klienta, którym jest
          umowa, korzystanie z funkcji Usługi i polecenia przesłane e-mailem, także co do przekazywania poza EOG, chyba że
          inny obowiązek wynika z prawa. Informuje Klienta, jeśli uzna polecenie za niezgodne z przepisami.
        </li>
        <li>
          <strong>Poufność i bezpieczeństwo.</strong> Do danych dopuszcza tylko osoby upoważnione i zobowiązane do
          poufności. Stosuje środki z art. 32 RODO, m.in. szyfrowanie transmisji, hasła w postaci skrótów, rozdzielenie
          danych firm, kontrolę dostępu według ról i prywatny magazyn plików.
        </li>
        <li>
          <strong>Dalsi przetwarzający.</strong> Klient udziela ogólnej zgody na korzystanie z dalszych przetwarzających:
          Vercel (hosting i magazyn plików) oraz MongoDB (baza danych MongoDB Atlas). Do działania map i tras dane (adresy,
          współrzędne, adres IP) trafiają też do usług OpenStreetMap, OSRM i unpkg. O planowanym dodaniu lub zmianie
          dostawcy Usługodawca informuje co najmniej 14 dni wcześniej (w pilnych przypadkach niezwłocznie); Klient może
          zgłosić sprzeciw, a jeśli nie da się go uwzględnić — wypowiedzieć umowę. Na dalszych przetwarzających nakładane są
          obowiązki ochrony danych odpowiadające tej umowie.
        </li>
        <li>
          <strong>Pomoc.</strong> Uwzględniając charakter przetwarzania, Usługodawca pomaga Klientowi odpowiadać na żądania
          osób i wypełniać obowiązki z art. 32–36 RODO. Pomoc wykraczającą poza funkcje Usługi i niewynikającą z błędu
          Usługodawcy może rozliczyć według uzgodnionej stawki.
        </li>
        <li>
          <strong>Naruszenia.</strong> O naruszeniu ochrony powierzonych danych Usługodawca zawiadamia Klienta bez zbędnej
          zwłoki, nie później niż w ciągu 48 godzin od stwierdzenia, przekazując dostępne informacje.
        </li>
        <li>
          <strong>Kontrole.</strong> Usługodawca udostępnia informacje potrzebne do wykazania zgodności i umożliwia audyt,
          nie częściej niż raz w roku (poza naruszeniem lub żądaniem organu), po zawiadomieniu z 14-dniowym wyprzedzeniem,
          w godzinach pracy, na koszt Klienta, bez dostępu do danych innych klientów i z zachowaniem poufności.
        </li>
        <li>
          <strong>Zakończenie.</strong> Po zakończeniu świadczenia Usługi dane są zwracane i usuwane zgodnie z § 11.
        </li>
      </OL>
    </LegalPage>
  );
}
