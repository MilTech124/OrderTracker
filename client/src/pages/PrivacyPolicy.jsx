import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Wordmark } from '../components/ui/Logo.jsx';
import { CONTACT } from '../components/landing/content.js';

// Dane administratora wzięte z brutecode.pl. Do uzupełnienia przez właściciela: pełna nazwa prawna i forma działalności.
const ADMIN = {
  name: 'BruteCode',
  address: 'Słopnice 124, 34-615 Słopnice',
  nip: '737 215 91 43',
  email: CONTACT.email,
};

const UPDATED = '19 października 2026';

function H({ children }) {
  return <h2 className="mt-8 text-xl font-extrabold text-ink [font-stretch:85%]">{children}</h2>;
}

function UL({ children }) {
  return <ul className="mt-2 list-disc space-y-1 pl-5">{children}</ul>;
}

export default function PrivacyPolicy() {
  const { user } = useAuth();
  return (
    <div className="min-h-dvh bg-paper">
      {!user && (
        <header className="sticky top-0 z-50 bg-rail text-white">
          <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
            <Link to="/" aria-label="Order Tracker — strona główna"><Wordmark size={34} /></Link>
            <Link to="/login" className="btn btn-primary btn-sm">Zaloguj się</Link>
          </div>
        </header>
      )}

      <main className="mx-auto max-w-3xl px-4 py-10 text-[15px] leading-relaxed text-ink">
        <h1 className="text-3xl font-extrabold [font-stretch:80%]">Polityka prywatności</h1>
        <p className="mt-2 text-sm text-slate-500">Obowiązuje od {UPDATED}</p>

        <H>1. Kto jest administratorem danych</H>
        <p className="mt-2">
          Administratorem danych osobowych w opisanych niżej przypadkach jest <strong>{ADMIN.name}</strong>,
          {' '}{ADMIN.address}, NIP {ADMIN.nip}, e-mail:{' '}
          <a className="link" href={`mailto:${ADMIN.email}`}>{ADMIN.email}</a>.
          W sprawach danych osobowych pisz na ten adres.
        </p>

        <H>2. Dwie role: administrator i podmiot przetwarzający</H>
        <p className="mt-2">
          <strong>Jako administrator</strong> przetwarzamy dane osób, które do nas piszą, zakładają konto w Order Tracker
          i korzystają z aplikacji (np. dyspozytorzy i właściciele firm).
        </p>
        <p className="mt-2">
          <strong>Jako podmiot przetwarzający</strong> przetwarzamy dane wprowadzone do aplikacji przez firmę-klienta:
          zamówienia, dane odbiorców przesyłek (imię, nazwisko, telefon, adres), dane kierowców i ich lokalizację na trasie.
          Administratorem tych danych jest firma, która korzysta z Order Tracker, a przetwarzamy je wyłącznie na jej
          polecenie, na podstawie umowy powierzenia. Jeśli jesteś odbiorcą przesyłki lub kierowcą, w sprawie swoich
          danych zwróć się najpierw do firmy, dla której realizowana jest dostawa lub praca.
        </p>

        <H>3. Jakie dane i po co</H>
        <UL>
          <li>
            <strong>Kontakt i wycena</strong> (e-mail, treść wiadomości): odpowiedź na zapytanie i przygotowanie oferty.
            Podstawa: art. 6 ust. 1 lit. b i f RODO (podjęcie działań przed umową, prawnie uzasadniony interes).
          </li>
          <li>
            <strong>Konto w aplikacji</strong> (imię i nazwisko, e-mail, hasło w postaci skrótu, firma, plan): zapewnienie
            dostępu i bezpieczeństwa. Podstawa: art. 6 ust. 1 lit. b RODO (umowa).
          </li>
          <li>
            <strong>Lokalizacja GPS kierowcy</strong> (w planie Premium, tylko podczas rozpoczętej trasy): podgląd trasy
            dla dyspozytora i wyliczanie czasu dojazdu. Dane zbiera firma-klient (jako administrator), a my je przechowujemy
            w jej imieniu. Ślad po zakończeniu lub anulowaniu trasy jest usuwany automatycznie po 30 dniach.
          </li>
          <li>
            <strong>Dowód dostawy</strong> (zdjęcia, podpis odbiorcy): potwierdzenie dostawy. Przechowujemy w imieniu firmy-klienta.
          </li>
          <li>
            <strong>Dane techniczne</strong> (adres IP, rodzaj przeglądarki, logi serwera): bezpieczeństwo i działanie usługi.
            Podstawa: art. 6 ust. 1 lit. f RODO.
          </li>
          <li>
            <strong>Rozliczenia i obowiązki prawne</strong>: przechowywanie dokumentów księgowych. Podstawa: art. 6 ust. 1 lit. c RODO.
          </li>
        </UL>

        <H>4. Komu przekazujemy dane</H>
        <p className="mt-2">Dane trafiają tylko do dostawców potrzebnych do działania usługi:</p>
        <UL>
          <li>dostawca hostingu aplikacji (Vercel) i dostawca bazy danych (MongoDB Atlas),</li>
          <li>magazyn plików ze zdjęciami dowodów dostawy (Vercel Blob),</li>
          <li>
            usługi map i tras: OpenStreetMap (kafelki map, wyszukiwanie adresów — Nominatim) oraz OSRM (wyznaczanie tras).
            Do tych usług trafiają współrzędne lub adresy potrzebne do wyznaczenia trasy, a przy wczytywaniu map także adres IP.
          </li>
        </UL>
        <p className="mt-2">
          Część dostawców może przetwarzać dane poza Europejskim Obszarem Gospodarczym. Wtedy odbywa się to na podstawie
          decyzji Komisji Europejskiej o odpowiednim stopniu ochrony lub standardowych klauzul umownych.
        </p>

        <H>5. Pliki cookies i pamięć przeglądarki</H>
        <p className="mt-2">
          Strona i aplikacja <strong>nie używają</strong> cookies analitycznych ani reklamowych i nie ładują skryptów
          reklamowych. W pamięci przeglądarki (localStorage) zapisujemy wyłącznie to, co niezbędne do działania: token
          logowania i wybrany motyw (jasny/ciemny). Czcionki ładujemy z naszego serwera, a nie z usług zewnętrznych.
        </p>
        <p className="mt-2">
          Jeśli w przyszłości dodamy narzędzia analityczne lub reklamowe (np. Google Ads, Meta), zrobimy to dopiero po
          uzyskaniu Twojej zgody w banerze, a ta polityka zostanie zaktualizowana.
        </p>

        <H>6. Jak długo przechowujemy dane</H>
        <UL>
          <li>dane konta: do czasu zakończenia umowy, a następnie do upływu terminów przedawnienia roszczeń,</li>
          <li>korespondencję e-mail: do czasu zakończenia sprawy, a potem do przedawnienia roszczeń,</li>
          <li>ślad GPS: 30 dni po zakończeniu lub anulowaniu trasy,</li>
          <li>dokumenty księgowe: przez okres wymagany przepisami (zwykle 5 lat).</li>
        </UL>

        <H>7. Twoje prawa</H>
        <p className="mt-2">
          Masz prawo dostępu do danych, ich sprostowania, usunięcia, ograniczenia przetwarzania, przenoszenia oraz
          sprzeciwu wobec przetwarzania opartego na prawnie uzasadnionym interesie. Napisz na{' '}
          <a className="link" href={`mailto:${ADMIN.email}`}>{ADMIN.email}</a>. Możesz też złożyć skargę do Prezesa Urzędu
          Ochrony Danych Osobowych (ul. Stawki 2, 00-193 Warszawa).
        </p>

        <H>8. Bezpieczeństwo</H>
        <p className="mt-2">
          Połączenie z aplikacją jest szyfrowane (HTTPS), hasła przechowujemy wyłącznie w postaci skrótów, a dostęp do danych
          firm jest rozdzielony: każda firma widzi tylko własne dane.
        </p>

        <H>9. Zmiany polityki</H>
        <p className="mt-2">Aktualna wersja jest zawsze pod tym adresem. Datę ostatniej zmiany podajemy na górze strony.</p>
      </main>

      <footer className="border-t border-slate-200 bg-surface">
        <div className="max-w-6xl mx-auto px-4 py-6 text-center text-sm text-slate-500">
          Order Tracker · {ADMIN.name} · <a className="link" href={`mailto:${ADMIN.email}`}>{ADMIN.email}</a>
        </div>
      </footer>
    </div>
  );
}
