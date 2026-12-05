// Treść strony głównej w jednym miejscu: łatwa edycja i lista rzeczy do podmiany przed publikacją.
// Nie wymyślamy dowodów społecznych (opinii, liczb klientów) — zob. PRODUCT.md „Evidence on Hand”.

export const CONTACT = {
  email: 'biuro@brutecode.pl',
  phone: '+48 505 124 908',
  subject: 'Order Tracker — zapytanie o wycenę',
};

export const mailtoHref = `mailto:${CONTACT.email}?subject=${encodeURIComponent(CONTACT.subject)}`;
export const telHref = `tel:${CONTACT.phone.replace(/\s/g, '')}`;

// Ceny podane przez właściciela; obecnie bez płatności online, tylko po kontakcie.
export const PRICING = {
  oneTime: '5 500 zł',
  monthly: '450 zł',
  driverAppFee: '800–1000 zł', // rocznie, tylko za aplikację kierowcy na telefon
  note: 'Obecnie bez płatności online: wycenę i uruchomienie ustalamy po kontakcie. Kwoty informacyjne, szczegóły (VAT, zakres) w rozmowie.',
};

export const NAV = [
  { href: '#jak', label: 'Jak to działa' },
  { href: '#funkcje', label: 'Funkcje' },
  { href: '#kierowca', label: 'Aplikacja kierowcy' },
  { href: '#cennik', label: 'Cennik' },
  { href: '#faq', label: 'Pytania' },
];

// Przykładowe trasy na tablicy w hero (dane demonstracyjne). eta = minuty od północy.
export const BOARD_ROWS = [
  { id: 'a', eta: 14 * 60 + 38, title: 'Trasa poranna — Śródmieście', stops: 4, done: 1, status: 'W drodze' },
  { id: 'b', eta: 15 * 60 + 12, title: 'Dostawy AGD — Praga', stops: 3, done: 0, status: 'Zaplanowana' },
  { id: 'c', eta: 16 * 60 + 5, title: 'Montaże — Poznań i Wrocław', stops: 6, done: 2, status: 'W drodze' },
  { id: 'd', eta: 17 * 60 + 40, title: 'Odbiory hurtowni — Gdańsk', stops: 5, done: 5, status: 'Zakończona' },
];

export const PLAN_ROWS = [
  { label: 'Zamówienia na mapie, pilność kolorem, import i eksport CSV', basic: true, premium: true },
  { label: 'Planowanie tras „Zaplanuj mi”: najkrótsza kolejność, godziny, powrót do siedziby', basic: true, premium: true },
  { label: 'Panel kierowcy w przeglądarce telefonu', basic: true, premium: true },
  { label: 'Aplikacja kierowcy na Androida i iPhone’a (w przygotowaniu, osobna opłata roczna)', basic: true, premium: true },
  { label: 'Dowód dostawy: zdjęcie i podpis klienta', basic: true, premium: true },
  { label: 'Integracja z Twoim sklepem lub ERP przez API', basic: true, premium: true },
  { label: 'GPS kierowcy na żywo (przy zablokowanym ekranie: w aplikacji, w przygotowaniu)', basic: false, premium: true },
  { label: 'Mapa floty, ETA i opóźnienia, wykrywanie przyjazdu na miejsce', basic: false, premium: true },
  { label: 'Lokalizatory GPS w pojazdach (bramka Traccar)', basic: false, premium: true },
];

export const FAQ = [
  {
    q: 'Na jakich telefonach działa aplikacja kierowcy?',
    a: 'Aplikacja na Androida i iPhone’a nie jest jeszcze skończona. Dziś kierowca korzysta z panelu w przeglądarce telefonu. Gdy aplikacja będzie gotowa, pomożemy ją zainstalować i uruchomić.',
  },
  {
    q: 'Co się dzieje, gdy kierowca nie ma zasięgu?',
    a: 'W aplikacji na telefon (w przygotowaniu) odhaczenia przystanków, zdjęcia i podpisy czekają w telefonie i wysyłają się same po powrocie internetu. Pozycje GPS też trafiają do kolejki, więc w śladzie nie ma dziur po tunelu.',
  },
  {
    q: 'Ile przystanków może mieć trasa?',
    a: 'Liczba przystanków nie jest ograniczona. Kierowca jedzie do jednego po drugim, a nawigację otwiera w Google Maps, Waze lub Apple Maps jednym dotknięciem.',
  },
  {
    q: 'Czy kupuję program na własność?',
    a: 'Nie. Zarówno opłata jednorazowa, jak i abonament dają dostęp do działającej aplikacji. Program, jego kod i prawa do niego zostają u nas. Aplikacja się rozwija, więc funkcje mogą się zmieniać i być ulepszane.',
  },
  {
    q: 'Jak długo mam dostęp po opłacie jednorazowej?',
    a: 'Dostęp jest bezterminowy, a co najmniej przez rok go zapewniamy: jeśli zakończylibyśmy go wcześniej bez Twojej winy, zwracamy opłatę jednorazową.',
  },
  {
    q: 'Ile kosztuje aplikacja kierowcy na telefon?',
    a: 'Aplikacja nie jest jeszcze skończona. Gdy będzie gotowa, korzystanie z niej to 800–1000 zł rocznie, zależnie od natężenia korzystania. Opłata obejmuje administrację i opłaty związane z aplikacjami. Panel kierowcy w przeglądarce jej nie wymaga.',
  },
  {
    q: 'Czy muszę płacić od razu?',
    a: 'Nie. Obecnie nie ma płatności online. Piszesz do nas, ustalamy zakres i cenę, a potem uruchamiamy konto Twojej firmy.',
  },
  {
    q: 'Jak podłączyć sklep internetowy albo system ERP?',
    a: 'Każda firma ma klucz API. Zamówienia wysyłasz jednym zapytaniem, a adres jest geokodowany automatycznie. Przykłady w PHP, JavaScript, Pythonie i cURL są w dokumentacji integracji.',
  },
  {
    q: 'Kto widzi zdjęcia i podpisy klientów?',
    a: 'Tylko zalogowany dyspozytor Twojej firmy. Pliki są prywatne, a po ustawionym czasie (domyślnie 90 dni od zakończenia trasy) są usuwane. Administratorem danych jest Twoja firma.',
  },
];
