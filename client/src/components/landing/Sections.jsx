import { Link } from 'react-router-dom';
import { Camera, PenLine, Navigation } from 'lucide-react';
import { PhoneFrame, Reveal, ScreenFrame, Station } from './parts.jsx';

// Bez siatki jednakowych kafelków „ikona + nagłówek + tekst”: każda sekcja to jedna myśl, jeden dowód na ekranie.

function Points({ items, dark = false }) {
  return (
    <ul className={`mt-6 divide-y ${dark ? 'divide-white/15' : 'divide-slate-200'}`}>
      {items.map(([lead, text]) => (
        <li key={lead} className="py-3.5">
          <p className={`text-[17px] font-extrabold leading-snug ${dark ? 'text-white' : 'text-ink'}`}>{lead}</p>
          <p className={`mt-0.5 text-[15px] leading-relaxed ${dark ? 'text-white/75' : 'text-slate-600'}`}>{text}</p>
        </li>
      ))}
    </ul>
  );
}

const H2 = 'text-[clamp(2.1rem,4.4vw,3.6rem)] font-extrabold leading-[1] tracking-[-0.025em] [font-stretch:80%] [text-wrap:balance]';

function Split({ id, bg = 'bg-paper', title, lead, points, visual, reverse = false, dark = false, children }) {
  return (
    <section id={id} className={`${bg} scroll-mt-16`}>
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:py-24">
        <Reveal className={reverse ? 'lg:order-2' : ''}>
          <h2 className={`${H2} ${dark ? 'text-white' : 'text-ink'}`}>{title}</h2>
          <p className={`mt-5 max-w-xl text-lg leading-relaxed ${dark ? 'text-white/80' : 'text-slate-600'}`}>{lead}</p>
          <Points items={points} dark={dark} />
          {children}
        </Reveal>
        <Reveal delay={120} className={reverse ? 'lg:order-1' : ''}>{visual}</Reveal>
      </div>
    </section>
  );
}

export function Planning() {
  return (
    <Split
      id="funkcje"
      title="Trasa układa się sama. Ty tylko zatwierdzasz."
      lead="Zaznacz zamówienia i kliknij „Zaplanuj mi”. Order Tracker ustawia najkrótszą kolejność od siedziby firmy i od razu liczy godzinę przyjazdu do każdego przystanku."
      points={[
        ['Najkrótsza kolejność', 'Dokładna optymalizacja do 15 przystanków, powyżej szybka heurystyka. Możesz też ułożyć trasę ręcznie, przeciągając przystanki.'],
        ['Godziny, czas na miejscu i powrót', 'Planer pokazuje dystans, czas jazdy, czas u klienta i godzinę końca. Ostrzega, gdy trasa przekracza dzień pracy.'],
        ['Bez limitu przystanków', 'Trasa może mieć ich dowolnie wiele. Czasy są szacunkowe, bez korków, i tak podpisane.'],
      ]}
      visual={
        <ScreenFrame
          base="panel-planer"
          alt="Planer tras: zaznaczone zamówienia, trasa na mapie i harmonogram z godzinami przyjazdu"
        />
      }
    />
  );
}

export function Orders() {
  return (
    <Split
      bg="bg-surface"
      reverse
      title="Zamówienia na mapie, od najpilniejszych."
      lead="Tablica zamówień grupuje dostawy dniami, a mapa pokazuje je tym samym kolorem. Od razu widzisz, co jest po terminie, a co może poczekać."
      points={[
        ['Kolor niesie pilność', 'Komórka dni na liście ma ten sam kolor co pinezka na mapie: po terminie, pilne, wkrótce, później.'],
        ['Import, eksport i API', 'CSV jednym kliknięciem, a zamówienia ze sklepu lub ERP trafiają do panelu przez klucz API, z automatycznym geokodowaniem adresu.'],
      ]}
      visual={
        <ScreenFrame
          base="panel-zamowienia"
          width={2160}
          height={1230}
          alt="Tablica zamówień pogrupowana dniami z filtrami statusów i pilności oraz mapa z pinezkami"
        />
      }
    >
      <Link to="/integracja" className="btn btn-secondary mt-6 min-h-[48px]">
        Zobacz dokumentację integracji
      </Link>
    </Split>
  );
}

export function Routes() {
  return (
    <Split
      title="Wszystkie trasy i kierowcy w jednym widoku."
      lead="Karta trasy to linia ze stacjami: widzisz postęp, kierowcę, pojazd z tablicą rejestracyjną i kwotę do pobrania."
      points={[
        ['Start i koniec realizacji', 'Dyspozytor lub sam kierowca rozpoczyna i kończy trasę. Zamówienia zmieniają status automatycznie.'],
        ['Udostępnianie jednym kliknięciem', 'Trasę wyślesz kierowcy przez WhatsApp albo skopiujesz do schowka, z podglądem w Google Maps.'],
      ]}
      visual={
        <ScreenFrame
          base="panel-trasy"
          alt="Lista zaplanowanych tras z postępem przystanków, kierowcami, pojazdami i statusami"
        />
      }
    />
  );
}

export function DriverApp() {
  return (
    <section id="kierowca" className="scroll-mt-16 bg-[#141414] text-white">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        <div className="grid items-end gap-6 lg:grid-cols-[1.1fr_1fr]">
          <h2 className={`${H2} text-white`}>Kierowca ma jedną rękę. Aplikacja ma jeden przycisk.</h2>
          <p className="max-w-xl text-lg leading-relaxed text-white/80">
            Duże cele dotykowe, wysoki kontrast, jasny i ciemny motyw. Na ekranie jest tylko następny przystanek i to, co z nim zrobić.
          </p>
        </div>

        <p className="mt-8 max-w-3xl rounded-lg border-2 border-[#FFD500] px-4 py-3 text-[15px] font-semibold leading-relaxed">
          <strong className="text-[#FFD500]">Aplikacja na telefon nie jest jeszcze skończona.</strong> Dziś kierowca
          korzysta z panelu w przeglądarce telefonu. Poniżej widać, jak ma działać aplikacja.
        </p>

        <div className="-mx-4 mt-12 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-8 sm:overflow-visible sm:px-0">
          {[
            ['phone-lista', 'Lista tras i trasa w realizacji', 'Jeden przycisk „Wróć do trasy” i pasek stanu śledzenia GPS.', ''],
            ['phone-nastepny', 'Następny przystanek jak na tablicy', 'Godzina planu, adres, kwota do pobrania i „Dostarczone i nawiguj dalej”.', 'sm:-translate-y-8'],
            ['phone-koniec', 'Na końcu: zakończ trasę', 'Powrót do siedziby z nawigacją, a „Zakończ trasę” dopiero po odhaczeniu wszystkiego.', ''],
          ].map(([base, title, text, shift], i) => (
            <Reveal key={base} as="figure" delay={i * 140} className={`w-[72%] shrink-0 snap-center sm:w-auto ${shift}`}>
              <PhoneFrame base={base} alt={title} />
              <figcaption className="mt-4 px-1">
                <p className="text-[17px] font-extrabold">{title}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-white/70">{text}</p>
              </figcaption>
            </Reveal>
          ))}
        </div>

        <ul className="mt-12 grid gap-x-10 gap-y-6 border-t border-white/15 pt-8 sm:grid-cols-2">
          {[
            ['Nawigacja bez limitu przystanków', 'Jedno dotknięcie otwiera Google Maps, Waze lub Apple Maps z celem kolejnego przystanku.'],
            ['Bez zasięgu (w aplikacji)', 'Odhaczenia, zdjęcia, podpisy i pozycje GPS czekają w telefonie i wysyłają się same po powrocie internetu.'],
            ['GPS przy zablokowanym ekranie (w aplikacji)', 'Śledzenie w tle włącza się tylko podczas trasy, z widocznym powiadomieniem i zgodą kierowcy (plan Premium).'],
            ['Kierowca wie, że to działa', 'Pasek stanu mówi wprost: śledzenie aktywne, brak sygnału, pozycje w kolejce albo błąd wysyłki.'],
          ].map(([lead, text]) => (
            <li key={lead}>
              <p className="text-[17px] font-extrabold text-[#FFD500]">{lead}</p>
              <p className="mt-1 text-[15px] leading-relaxed text-white/75">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const PROOF_OPTIONS = [
  { Icon: Camera, title: 'Zrób zdjęcie', text: 'Do trzech na przystanek, skompresowane na telefonie.' },
  { Icon: PenLine, title: 'Weź podpis klienta', text: 'Palcem na ekranie, z opcjonalnym imieniem i nazwiskiem.' },
  { Icon: Navigation, title: 'Jedź dalej', text: 'Bez dowodu, jednym przyciskiem. Nic nie jest obowiązkowe.' },
];

export function Proof() {
  return (
    <section className="bg-[#FFD500] text-[#121212]">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:py-24">
        <div>
          <h2 className={`${H2} text-[#121212]`}>Zdjęcie, podpis albo jedź dalej. Kierowca wybiera.</h2>
          <p className="mt-5 max-w-xl text-lg font-semibold leading-relaxed">
            Po dojechaniu do celu kierowca potwierdza dostawę tak, jak pozwala sytuacja. Dowód ląduje przy przystanku w szczegółach trasy.
          </p>
          <ol className="mt-8 space-y-3">
            {PROOF_OPTIONS.map(({ Icon, title, text }, i) => (
              <li key={title} className="flex items-center gap-4 rounded-xl border-2 border-[#121212] bg-white/70 px-4 py-3">
                <Station n={i + 1} className="shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-extrabold">{title}</span>
                  <span className="block text-sm font-semibold text-[#121212]/75">{text}</span>
                </span>
                <Icon size={24} aria-hidden="true" className="shrink-0" />
              </li>
            ))}
          </ol>
          <p className="mt-6 max-w-xl text-sm font-bold">
            Zdjęcia są prywatne i widzi je tylko dyspozytor Twojej firmy. Po ustawionym czasie przechowywania pliki są usuwane.
          </p>
        </div>
        <div className="mx-auto flex max-w-md items-start justify-center gap-5">
          <PhoneFrame base="phone-dowod" alt="Ekran dowodu dostawy: zdjęcia, pole podpisu klienta i przycisk „Dostarczone i dalej”" className="w-1/2" />
          <PhoneFrame base="phone-start" alt="Ekran trasy gotowej do startu z przyciskiem „Rozpocznij trasę”" className="mt-12 w-1/2" />
        </div>
      </div>
    </section>
  );
}

// Ilustracja mapy floty (Premium). To rysunek, nie zrzut: stan floty w danych demonstracyjnych bywa nieaktualny.
function FleetIllustration() {
  const stations = [[92, 318], [196, 262], [286, 214], [392, 168], [512, 96]];
  const path = stations.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
  return (
    <figure className="overflow-hidden rounded-xl border-2 border-ink bg-slate-100 shadow-pop">
      <svg viewBox="0 0 640 420" role="img" aria-label="Ilustracja mapy floty: trasa z pięcioma przystankami i pojazdem w drodze, z godziną przyjazdu i opóźnieniem" className="block h-auto w-full">
        <rect width="640" height="420" className="fill-slate-100" />
        <g className="stroke-slate-300" strokeWidth="14" fill="none" strokeLinecap="round" opacity="0.9">
          <path d="M-10 120 C120 150 200 60 330 90 S560 40 660 70" />
          <path d="M40 430 C90 330 170 360 250 300 S430 250 470 150 S560 160 650 120" />
          <path d="M300 -10 C310 90 280 160 330 240 S470 330 640 330" />
        </g>
        <g className="stroke-slate-200" strokeWidth="2" fill="none">
          {[60, 120, 180, 240, 300, 360].map((y) => <path key={y} d={`M0 ${y}H640`} />)}
          {[80, 160, 240, 320, 400, 480, 560].map((x) => <path key={x} d={`M${x} 0V420`} />)}
        </g>
        <path d={path} fill="none" stroke="#121212" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
        <path d={path} fill="none" stroke="#FFD500" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        {stations.map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="14" fill="#FFD500" stroke="#121212" strokeWidth="4" />
            <text x={x} y={y + 5} textAnchor="middle" fontSize="15" fontWeight="800" fill="#121212">{i + 1}</text>
          </g>
        ))}
        {/* pojazd w drodze między przystankiem 2 i 3 */}
        <g transform="translate(240 238)">
          <circle r="22" fill="#121212" />
          <circle r="22" fill="none" stroke="#FFD500" strokeWidth="3" />
          <path d="M-9 4V-6h11l6 6v10h-17zM-9 -1h-3v5" fill="none" stroke="#FFD500" strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="-4" cy="6" r="2.4" fill="#FFD500" />
          <circle cx="7" cy="6" r="2.4" fill="#FFD500" />
          <g transform="translate(-44 28)">
            <rect width="88" height="22" rx="4" fill="#fff" stroke="#121212" strokeWidth="2" />
            <rect width="14" height="22" rx="3" fill="#0B3FA8" />
            <text x="52" y="16" textAnchor="middle" fontSize="12" fontWeight="800" fill="#121212">WA 12345</text>
          </g>
        </g>
        <g transform="translate(420 250)">
          <rect width="196" height="86" rx="8" fill="#141414" />
          <text x="14" y="26" fontSize="12" fontWeight="800" fill="#ffffffb3" letterSpacing="1">NASTĘPNY: PRZYSTANEK 3</text>
          <text x="14" y="62" fontSize="34" fontWeight="800" fill="#FFD500">14:52</text>
          <rect x="116" y="40" width="68" height="28" rx="4" fill="#FFD500" />
          <text x="150" y="59" textAnchor="middle" fontSize="14" fontWeight="800" fill="#121212">+4 min</text>
        </g>
        <g transform="translate(18 16)">
          <rect width="98" height="26" rx="4" fill="#fff" stroke="#121212" strokeWidth="2" />
          <circle cx="14" cy="13" r="5" fill="#1E9E55" />
          <text x="26" y="18" fontSize="12.5" fontWeight="800" fill="#121212">na żywo</text>
        </g>
      </svg>
      <figcaption className="border-t-2 border-ink bg-surface px-4 py-2 text-xs font-bold text-slate-600">Ilustracja poglądowa</figcaption>
    </figure>
  );
}

export function Fleet() {
  return (
    <Split
      bg="bg-surface"
      reverse
      title="Cała flota na jednej mapie."
      lead="W planie Premium widzisz kierowców w drodze: gdzie są, jak idzie plan i kiedy dojadą do następnego przystanku."
      points={[
        ['Pozycja na żywo z telefonu albo z auta', 'Źródłem jest telefon kierowcy lub lokalizator GPS w pojeździe (bramka Traccar).'],
        ['ETA i opóźnienie względem planu', 'Pozostała droga i przewidywane godziny liczone na serwerze, odświeżane na bieżąco.'],
        ['Przyjazd wykrywany automatycznie', 'System sam zapisuje, że kierowca jest na miejscu, więc widać realny czas pobytu u klienta.'],
      ]}
      visual={<FleetIllustration />}
    />
  );
}

const STEPS = [
  ['Dodaj zamówienia', 'Wpisz je w panelu, zaimportuj z CSV albo wyślij ze sklepu przez API.'],
  ['Zaplanuj i przypisz', 'Jedno kliknięcie układa trasę. Wybierasz kierowcę i pojazd, zapisujesz.'],
  ['Kierowca jedzie, Ty widzisz postęp', 'Odhaczenia, godziny i dowody dostawy spływają do panelu na bieżąco.'],
];

export function Steps() {
  return (
    <section className="bg-paper">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        <h2 className={`${H2} text-ink`}>Od zamówienia do dostawy w trzech przystankach.</h2>
        <ol className="relative mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
          <span className="absolute left-[22px] top-6 hidden h-1 w-[calc(100%-44px)] bg-ink md:block" aria-hidden="true" />
          <span className="absolute left-[22px] top-6 h-[calc(100%-48px)] w-1 bg-ink md:hidden" aria-hidden="true" />
          {STEPS.map(([title, text], i) => (
            <li key={title} className="relative flex gap-5 md:block">
              <Station n={i + 1} className="relative z-[1] shrink-0" />
              <div className="md:mt-6">
                <h3 className="text-xl font-extrabold text-ink [text-wrap:balance]">{title}</h3>
                <p className="mt-1.5 max-w-sm text-[15px] leading-relaxed text-slate-600">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
