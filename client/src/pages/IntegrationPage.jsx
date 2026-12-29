import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Wordmark } from '../components/ui/Logo.jsx';
import {
  Map, KeyRound, Terminal, Code2, FileCode2, Github, ChevronRight,
  Check, Copy, AlertTriangle, Info, Send, ListChecks, Zap,
} from 'lucide-react';

// ── Pomocnicze komponenty ─────────────────────────────────────────────────────

function CodeBlock({ children, lang = 'bash' }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(children);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignoruj */
    }
  }
  return (
    <div className="relative group rounded-lg overflow-hidden border border-[#34352f] bg-[#17181a] my-3">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#222326] border-b border-[#34352f]">
        <span className="text-[11px] uppercase tracking-wider text-white/55 font-mono">{lang}</span>
        <button
          onClick={copy}
          className="text-white/60 hover:text-white transition-colors flex items-center gap-1 text-[11px]"
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? 'Skopiowano' : 'Kopiuj'}
        </button>
      </div>
      <pre className="p-3 md:p-4 overflow-x-auto text-xs md:text-[13px] leading-relaxed">
        <code className="text-[#f1f1ec] font-mono whitespace-pre">{children}</code>
      </pre>
    </div>
  );
}

function Section({ id, icon: Icon, title, children }) {
  return (
    <section id={id} className="scroll-mt-20">
      <h2 className="flex items-center gap-2.5 text-xl md:text-2xl font-extrabold text-ink mb-3 [font-stretch:90%]">
        {Icon && (
          <span className="grid place-items-center w-9 h-9 rounded-md bg-signal text-[#121212] shrink-0">
            <Icon size={18} />
          </span>
        )}
        {title}
      </h2>
      <div className="prose-integration">{children}</div>
    </section>
  );
}

function Callout({ type = 'info', children }) {
  const styles = {
    info: 'bg-sky-50 border-sky-200 text-sky-800',
    warn: 'bg-amber-50 border-amber-200 text-amber-800',
    success: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  };
  const Icons = { info: Info, warn: AlertTriangle, success: Check };
  const Icon = Icons[type];
  return (
    <div className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 my-3 text-sm ${styles[type]}`}>
      <Icon size={16} className="mt-0.5 shrink-0" />
      <div className="leading-relaxed">{children}</div>
    </div>
  );
}

// ── Spis treści ───────────────────────────────────────────────────────────────

const TOC = [
  { id: 'jak-dziala', label: 'Jak to działa' },
  { id: 'klucz', label: 'Jak uzyskać klucz API' },
  { id: 'endpoint', label: 'Endpoint i nagłówki' },
  { id: 'pola', label: 'Pola zamówienia' },
  { id: 'geokodowanie', label: 'Geokodowanie adresu' },
  { id: 'odpowiedzi', label: 'Odpowiedzi serwera' },
  { id: 'przyklady', label: 'Przykłady kodu' },
  { id: 'przycisk', label: 'Jak dodać przycisk' },
  { id: 'uwagi', label: 'Uwagi praktyczne' },
];

// ── Strona ────────────────────────────────────────────────────────────────────

export default function IntegrationPage() {
  const { user } = useAuth();
  return (
    <div className="min-h-dvh bg-paper">
      {/* ── Nagłówek publiczny (dla zalogowanych nawigację daje powłoka aplikacji) ── */}
      {!user && (
        <header className="sticky top-0 z-50 bg-rail text-white">
          <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
            <Link to="/" aria-label="Order Tracker — strona główna">
              <Wordmark size={34} />
            </Link>
            <Link to="/login" className="btn btn-primary btn-sm">
              Zaloguj się
            </Link>
          </div>
        </header>
      )}

      {/* ── Hero ─────────────────────────────────────────────────────────────── */}
      <div className="bg-signal text-[#121212]">
        <div className="max-w-6xl mx-auto px-4 py-12 md:py-16">
          <div className="inline-flex items-center gap-2 border-2 border-[#121212] rounded-md px-3 py-1 text-xs font-bold mb-4">
            <Zap size={13} /> API dla programistów
          </div>
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight mb-3 [font-stretch:85%]">
            Integracja API — wysyłaj zamówienia do Order-trackera
          </h1>
          <p className="text-[#121212]/85 max-w-2xl text-base md:text-lg leading-relaxed">
            Podłącz swój sklep, system ERP lub formularz na stronie. Jednym żądaniem HTTP
            wyślesz zamówienie, a Order-tracker sam zapisze je, zlokalizuje adres na mapie
            i pokaże w panelu dyspozytora.
          </p>
        </div>
      </div>

      {/* ── Treść ────────────────────────────────────────────────────────────── */}
      <div className="max-w-6xl mx-auto px-4 py-8 md:py-12 grid md:grid-cols-[220px_1fr] gap-8">
        {/* Spis treści (desktop) */}
        <aside className="hidden md:block">
          <nav className="sticky top-24 space-y-1">
            <p className="col-head text-slate-500 mb-2 px-3">
              Spis treści
            </p>
            {TOC.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm text-slate-600 hover:bg-signal-soft hover:text-ink transition-colors"
              >
                <ChevronRight size={13} className="text-slate-300" />
                {item.label}
              </a>
            ))}
          </nav>
        </aside>

        {/* Główna kolumna */}
        <article className="min-w-0 max-w-3xl space-y-12 text-slate-700">
          {/* ── 1. Jak to działa ─────────────────────────────────────────────── */}
          <Section id="jak-dziala" icon={Send} title="Jak to działa">
            <p className="leading-relaxed">
              Twoja aplikacja wysyła jedno żądanie <code className="inline-code">POST</code> z danymi
              zamówienia. Order-tracker weryfikuje klucz, zapisuje zamówienie, sam ustala
              współrzędne GPS z adresu (żeby pokazać pin na mapie) i zwraca identyfikator.
            </p>

            <div className="my-5 rounded-xl border border-slate-200 bg-surface p-5">
              <div className="flex flex-col md:flex-row md:items-center gap-3 text-sm">
                <div className="flex-1 rounded-xl bg-slate-100 p-3 text-center">
                  <p className="font-semibold text-slate-700">Twoja aplikacja</p>
                  <p className="text-xs text-slate-500 mt-0.5">sklep · ERP · CRM</p>
                </div>
                <div className="flex md:flex-col items-center gap-1 text-ink font-mono text-xs">
                  <span>POST</span>
                  <ChevronRight size={16} className="hidden md:block rotate-90" />
                  <ChevronRight size={16} className="md:hidden" />
                  <span className="text-slate-400">X-Api-Key</span>
                </div>
                <div className="flex-1 rounded-lg bg-signal text-[#121212] p-3 text-center">
                  <p className="font-semibold text-[#121212]">Order-tracker</p>
                  <p className="text-xs text-[#121212]/70 mt-0.5">zapis + geokodowanie</p>
                </div>
                <div className="flex md:flex-col items-center gap-1 text-emerald-600 font-mono text-xs">
                  <span>201</span>
                  <ChevronRight size={16} className="hidden md:block rotate-90" />
                  <ChevronRight size={16} className="md:hidden" />
                  <span className="text-slate-400">id</span>
                </div>
                <div className="flex-1 rounded-xl bg-slate-100 p-3 text-center">
                  <p className="font-semibold text-slate-700">Zamówienie na mapie</p>
                  <p className="text-xs text-slate-500 mt-0.5">w panelu dyspozytora</p>
                </div>
              </div>
            </div>
          </Section>

          {/* ── 2. Klucz API ─────────────────────────────────────────────────── */}
          <Section id="klucz" icon={KeyRound} title="Jak uzyskać klucz API">
            <p className="leading-relaxed">
              Klucz generuje administrator firmy w panelu Order-trackera. Postępuj zgodnie
              z krokami:
            </p>

            <ol className="my-4 space-y-3">
              {[
                { t: 'Zaloguj się do Order-trackera', d: 'jako administrator firmy.' },
                { t: 'Wejdź w Ustawienia', d: 'ikona zębatki w prawym górnym rogu.' },
                { t: 'Otwórz sekcję „Zarządzanie firmą"', d: 'znajdź blok „Klucz API — integracja".' },
                { t: 'Kliknij „Wygeneruj klucz API"', d: 'klucz pojawi się w polu tekstowym.' },
                { t: 'Skopiuj klucz natychmiast', d: 'nie będzie więcej pokazany. Format: otk_xxx...' },
              ].map((step, i) => (
                <li key={i} className="flex gap-3">
                  <span className="grid place-items-center w-7 h-7 rounded-full border-[3px] border-[#121212] bg-signal text-[#121212] text-sm font-extrabold shrink-0">
                    {i + 1}
                  </span>
                  <div className="pt-0.5">
                    <p className="font-semibold text-slate-800">{step.t}</p>
                    <p className="text-sm text-slate-500">{step.d}</p>
                  </div>
                </li>
              ))}
            </ol>

            <Callout type="warn">
              <strong>Traktuj klucz jak hasło.</strong> Kto go zna, może wysyłać zamówienia
              do Twojego konta. Używaj go tylko po stronie serwera — nie umieszczaj w kodzie
              frontendu ani w repozytorium.
            </Callout>

            <p className="text-sm leading-relaxed mt-3">
              Klucz można w każdej chwili <strong>cofnąć</strong> lub <strong>wygenerować nowy</strong>{' '}
              (stary przestaje działać natychmiast) — w tym samym miejscu w panelu.
            </p>
          </Section>

          {/* ── 3. Endpoint ──────────────────────────────────────────────────── */}
          <Section id="endpoint" icon={Terminal} title="Endpoint i nagłówki">
            <div className="rounded-lg border border-slate-200 bg-surface p-4 my-3">
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-xs font-bold font-mono">
                  POST
                </span>
                <code className="text-sm text-slate-700 font-mono break-all">
                  https://www.ordertracker.eu/api/integration/orders
                </code>
              </div>
            </div>

            <p className="font-semibold text-slate-800 mt-4 mb-1">Wymagane nagłówki:</p>
            <div className="overflow-x-auto rounded-xl border border-slate-200 my-2">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="text-left px-3 py-2 font-semibold">Nagłówek</th>
                    <th className="text-left px-3 py-2 font-semibold">Wartość</th>
                    <th className="text-left px-3 py-2 font-semibold">Wymagany</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="px-3 py-2 font-mono text-xs">X-Api-Key</td>
                    <td className="px-3 py-2 font-mono text-xs text-slate-500">otk_twoj_klucz...</td>
                    <td className="px-3 py-2"><span className="badge bg-red-50 text-red-700 ring-red-600/20">TAK</span></td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-mono text-xs">Content-Type</td>
                    <td className="px-3 py-2 font-mono text-xs text-slate-500">application/json</td>
                    <td className="px-3 py-2"><span className="badge bg-red-50 text-red-700 ring-red-600/20">TAK</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <Callout type="info">
              Alternatywnie klucz można wysłać jako{' '}
              <code className="inline-code">Authorization: Bearer &lt;klucz&gt;</code>.
              Preferowany jest jednak <code className="inline-code">X-Api-Key</code>.
            </Callout>
          </Section>

          {/* ── 4. Pola ──────────────────────────────────────────────────────── */}
          <Section id="pola" icon={ListChecks} title="Pola zamówienia (co wysyłać)">
            <p className="leading-relaxed">
              Wysyłasz obiekt JSON. <strong>Tylko <code className="inline-code">title</code> jest wymagane.</strong>{' '}
              Pozostałe pola są opcjonalne, ale pola adresowe są zalecane (służą do geokodowania).
            </p>

            <div className="overflow-x-auto rounded-xl border border-slate-200 my-3">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="text-left px-3 py-2 font-semibold">Pole</th>
                    <th className="text-left px-3 py-2 font-semibold">Wymagane</th>
                    <th className="text-left px-3 py-2 font-semibold">Typ</th>
                    <th className="text-left px-3 py-2 font-semibold">Opis</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[
                    ['title', 'TAK', 'string', 'Nazwa/numer zamówienia, np. „ZAM/2026/123"'],
                    ['firstName', 'nie', 'string', 'Imię klienta'],
                    ['lastName', 'nie', 'string', 'Nazwisko klienta'],
                    ['phone', 'nie', 'string', 'Numer telefonu'],
                    ['postalCode', 'zalecane', 'string', 'Kod pocztowy — do geokodowania'],
                    ['city', 'zalecane', 'string', 'Miasto — do geokodowania'],
                    ['address', 'zalecane', 'string', 'Ulica i numer — do geokodowania'],
                    ['country', 'nie', 'string', 'Kod kraju ISO, domyślnie „pl"'],
                    ['deliveryDate', 'nie', 'data ISO', 'Data dostawy, np. „2026-08-15"'],
                    ['details', 'nie', 'string', 'Tekst wyświetlany pod przyciskiem „Szczegóły zamówienia” na liście'],
                    ['amount', 'nie', 'number', 'Kwota, np. 149.90'],
                    ['serviceMinutes', 'nie', 'number', 'Czas pobytu u klienta w minutach (0–600), np. 90 dla montażu'],
                    ['lat, lng', 'nie', 'number', 'POMIŃ — serwer sam ustala z adresu'],
                  ].map(([pole, wym, typ, opis]) => (
                    <tr key={pole}>
                      <td className="px-3 py-2 font-mono text-xs font-semibold text-slate-800">{pole}</td>
                      <td className="px-3 py-2">
                        {wym === 'TAK' && <span className="badge bg-red-50 text-red-700 ring-red-600/20">TAK</span>}
                        {wym === 'zalecane' && <span className="badge bg-amber-50 text-amber-700 ring-amber-600/20">zalecane</span>}
                        {wym === 'nie' && <span className="text-slate-400 text-xs">nie</span>}
                      </td>
                      <td className="px-3 py-2 font-mono text-xs text-slate-500">{typ}</td>
                      <td className="px-3 py-2 text-xs text-slate-600">{opis}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="mt-4 text-sm text-slate-600">
              Partnerstal przekazuje w <code>details</code> numer PST, szerokość i głębokość garażu, kolor ścian, typ spadu, liczbę i typy bram oraz uwagi do wysyłki.
              Znaki nowego wiersza w opisie są zachowane po rozwinięciu szczegółów zamówienia. W wydruku zapisanej trasy opis pojawia się w kolumnie „Uwagi” przy danym przystanku.
            </p>

            <p className="font-semibold text-slate-800 mt-4 mb-1">Minimalne zamówienie:</p>
            <CodeBlock lang="json">{`{
  "title": "ZAM/2026/0001"
}`}</CodeBlock>

            <p className="font-semibold text-slate-800 mt-4 mb-1">Pełne zamówienie:</p>
            <CodeBlock lang="json">{`{
  "title": "ZAM/2026/1234",
  "firstName": "Jan",
  "lastName": "Kowalski",
  "phone": "+48 600 100 200",
  "postalCode": "00-123",
  "city": "Warszawa",
  "address": "ul. Marszałkowska 10",
  "country": "pl",
  "deliveryDate": "2026-08-15",
  "details": "Dostawa do portu, piętro 2",
  "amount": 149.90
}`}</CodeBlock>
          </Section>

          {/* ── 5. Geokodowanie ──────────────────────────────────────────────── */}
          <Section id="geokodowanie" icon={Map} title="Geokodowanie adresu">
            <p className="leading-relaxed">
              Jeśli nie podasz <code className="inline-code">lat</code>/<code className="inline-code">lng</code>{' '}
              (zwykła sytuacja), serwer sam zamienia adres na współrzędne GPS przez darmową usługę{' '}
              <a href="https://nominatim.openstreetmap.org/" target="_blank" rel="noreferrer" className="link">Nominatim / OpenStreetMap</a>,
              aby wyświetlić pin na mapie.
            </p>
            <ul className="my-3 space-y-1.5 list-disc list-inside text-sm">
              <li>Serwer próbuje kilku strategii: ulica+kod+miasto → miasto → pełny tekst.</li>
              <li><strong>Im pełniejszy adres, tym dokładniejszy pin.</strong></li>
              <li>Jeśli Nominatim nie znajdzie adresu — <strong>zamówienie i tak zostaje zapisane</strong>, ale bez pina.</li>
            </ul>
            <Callout type="info">
              Geokodowanie ma limit ok. <strong>1 zamówienia na sekundę</strong> (polityka Nominatim).
              Przy większych wolumenach rozsyp żądania w czasie albo podawaj własne{' '}
              <code className="inline-code">lat</code>/<code className="inline-code">lng</code>.
            </Callout>
          </Section>

          {/* ── 6. Odpowiedzi ────────────────────────────────────────────────── */}
          <Section id="odpowiedzi" icon={Check} title="Odpowiedzi serwera">
            <p className="font-semibold text-slate-800 mb-1">201 Created — sukces:</p>
            <CodeBlock lang="json">{`{
  "id": "668b1f2e8a9b3c0012a4d5e6",
  "title": "ZAM/2026/1234",
  "status": "nowe",
  "addressGeocoded": true,
  "lat": 52.2297,
  "lng": 21.0122,
  "createdAt": "2026-08-07T10:30:00.000Z"
}`}</CodeBlock>

            <p className="text-sm mt-3">
              Pole <code className="inline-code">addressGeocoded</code> mówi, czy udało się
              zlokalizować adres: <code className="inline-code">true</code> = pin na mapie,
              <code className="inline-code"> false</code> = zamówienie zapisane bez pina (popraw ręcznie w panelu).
            </p>

            <div className="overflow-x-auto rounded-xl border border-slate-200 my-3">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="text-left px-3 py-2 font-semibold">Kod</th>
                    <th className="text-left px-3 py-2 font-semibold">Znaczenie</th>
                    <th className="text-left px-3 py-2 font-semibold">Kiedy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr><td className="px-3 py-2 font-mono"><span className="text-emerald-600 font-bold">201</span></td><td className="px-3 py-2">Sukces</td><td className="px-3 py-2 text-xs text-slate-500">Klucz poprawny, title obecny</td></tr>
                  <tr><td className="px-3 py-2 font-mono"><span className="text-amber-600 font-bold">400</span></td><td className="px-3 py-2">Błąd danych</td><td className="px-3 py-2 text-xs text-slate-500">Brak pola title</td></tr>
                  <tr><td className="px-3 py-2 font-mono"><span className="text-red-600 font-bold">401</span></td><td className="px-3 py-2">Nieautoryzowano</td><td className="px-3 py-2 text-xs text-slate-500">Brak/błędny/cofnięty klucz</td></tr>
                  <tr><td className="px-3 py-2 font-mono"><span className="text-red-600 font-bold">500</span></td><td className="px-3 py-2">Błąd serwera</td><td className="px-3 py-2 text-xs text-slate-500">Błąd serwera — spróbuj ponownie</td></tr>
                </tbody>
              </table>
            </div>
          </Section>

          {/* ── 7. Przykłady ────────────────────────────────────────────────── */}
          <Section id="przyklady" icon={Code2} title="Przykłady kodu">
            <p className="leading-relaxed">
              Podstaw w przykładach swój klucz{' '}
              <code className="inline-code">otk_...</code>.
            </p>

            <p className="font-semibold text-slate-800 mt-5 mb-1 flex items-center gap-2">
              <Terminal size={15} /> cURL
            </p>
            <CodeBlock lang="bash">{`curl -X POST https://www.ordertracker.eu/api/integration/orders \\
  -H "X-Api-Key: otk_TWOJ_KLUCZ" \\
  -H "Content-Type: application/json" \\
  -d '{
    "title": "ZAM/2026/1234",
    "firstName": "Jan",
    "lastName": "Kowalski",
    "phone": "+48 600 100 200",
    "postalCode": "00-123",
    "city": "Warszawa",
    "address": "ul. Marszałkowska 10",
    "deliveryDate": "2026-08-15",
    "amount": 149.90
  }'`}</CodeBlock>

            <p className="font-semibold text-slate-800 mt-5 mb-1 flex items-center gap-2">
              <FileCode2 size={15} /> PHP (cURL)
            </p>
            <CodeBlock lang="php">{`<?php
$payload = [
  'title'        => 'ZAM/2026/1234',
  'firstName'    => 'Jan',
  'lastName'     => 'Kowalski',
  'phone'        => '+48 600 100 200',
  'postalCode'   => '00-123',
  'city'         => 'Warszawa',
  'address'      => 'ul. Marszałkowska 10',
  'deliveryDate' => '2026-08-15',
  'amount'       => 149.90,
];

$ch = curl_init('https://www.ordertracker.eu/api/integration/orders');
curl_setopt_array($ch, [
  CURLOPT_POST           => true,
  CURLOPT_POSTFIELDS     => json_encode($payload),
  CURLOPT_HTTPHEADER     => [
    'X-Api-Key: otk_TWOJ_KLUCZ',
    'Content-Type: application/json',
  ],
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_TIMEOUT        => 15,
]);

$response = curl_exec($ch);
$code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

$result = json_decode($response, true);
if ($code === 201) {
  echo "Zamówienie utworzone, ID: " . $result['id'];
} else {
  echo "Błąd ($code): " . ($result['error'] ?? 'nieznany');
}`}</CodeBlock>

            <p className="font-semibold text-slate-800 mt-5 mb-1 flex items-center gap-2">
              <Code2 size={15} /> JavaScript (fetch)
            </p>
            <CodeBlock lang="javascript">{`const res = await fetch('https://www.ordertracker.eu/api/integration/orders', {
  method: 'POST',
  headers: {
    'X-Api-Key': 'otk_TWOJ_KLUCZ',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    title: 'ZAM/2026/1234',
    city: 'Warszawa',
    address: 'ul. Marszałkowska 10',
    postalCode: '00-123',
  }),
});

const data = await res.json();
if (res.ok) {
  console.log('Zamówienie utworzone, ID:', data.id);
} else {
  console.error('Błąd:', data.error);
}`}</CodeBlock>

            <p className="font-semibold text-slate-800 mt-5 mb-1 flex items-center gap-2">
              <Github size={15} /> Python (requests)
            </p>
            <CodeBlock lang="python">{`import requests

resp = requests.post(
    "https://www.ordertracker.eu/api/integration/orders",
    json={
        "title": "ZAM/2026/1234",
        "city": "Warszawa",
        "address": "ul. Marszałkowska 10",
        "postalCode": "00-123",
    },
    headers={"X-Api-Key": "otk_TWOJ_KLUCZ"},
    timeout=15,
)

data = resp.json()
if resp.status_code == 201:
    print(f"Zamówienie utworzone, ID: {data['id']}")
else:
    print(f"Błąd ({resp.status_code}): {data.get('error')}")`}</CodeBlock>
          </Section>

          {/* ── 8. Przycisk ─────────────────────────────────────────────────── */}
          <Section id="przycisk" icon={Zap} title={'Jak dodać przycisk „Wyślij do Order-trackera”'}>
            <p className="leading-relaxed">Ogólny przepis w dowolnej aplikacji:</p>
            <ol className="my-3 space-y-2.5 list-decimal list-inside text-sm">
              <li><strong>Skonfiguruj raz</strong> — zapisz klucz i domenę w zmiennych środowiskowych aplikacji.</li>
              <li><strong>W akcji przycisku</strong> zbierz dane zamówienia i wyślij POST.</li>
              <li><strong>Przy odpowiedzi 201</strong> — zapisz zwrócone ID i pokaż komunikat sukcesu.</li>
              <li><strong>Przy 401</strong> — klucz jest niepoprawny; powiadom administratora.</li>
              <li><strong>Przy 5xx / błędzie sieci</strong> — zaoferuj ponowienie.</li>
            </ol>
            <Callout type="warn">
              API nie wymaga identyfikatora zewnętrznego. Jeśli użytkownik kliknie przycisk
              dwa razy, utworzą się dwa zamówienia — blokuj przycisk po kliknięciu.
            </Callout>
          </Section>

          {/* ── 9. Uwagi ────────────────────────────────────────────────────── */}
          <Section id="uwagi" icon={Info} title="Uwagi praktyczne">
            <ul className="space-y-2 text-sm">
              <li className="flex gap-2"><Check size={16} className="text-emerald-600 shrink-0 mt-0.5" /><span><strong>Bezpieczeństwo klucza</strong> — używaj tylko po stronie serwera, w zmiennej środowiskowej.</span></li>
              <li className="flex gap-2"><Check size={16} className="text-emerald-600 shrink-0 mt-0.5" /><span><strong>CORS</strong> — API jest przeznaczone do wywołań serwer→serwer. Wywołania z przeglądarki mogą wymagać konfiguracji.</span></li>
              <li className="flex gap-2"><Check size={16} className="text-emerald-600 shrink-0 mt-0.5" /><span><strong>Cofanie klucza</strong> — w panelu (Ustawienia → Klucz API) możesz natychmiast unieważnić klucz.</span></li>
              <li className="flex gap-2"><Check size={16} className="text-emerald-600 shrink-0 mt-0.5" /><span><strong>Brak zamówienia odrzuconego</strong> — nawet przy złym adresie zamówienie zostaje zapisane (bez pina).</span></li>
            </ul>
          </Section>

          {/* ── CTA końcowe ─────────────────────────────────────────────────── */}
          <div className="rounded-xl bg-rail text-white p-6 md:p-8 text-center">
            <h3 className="text-xl font-bold mb-2">Gotowy, żeby zacząć?</h3>
            <p className="text-white/80 mb-4 text-sm">
              Zaloguj się do panelu i wygeneruj klucz API w Ustawieniach.
            </p>
            <Link to="/login" className="btn btn-primary">
              <KeyRound size={16} /> Przejdź do panelu
            </Link>
          </div>
        </article>
      </div>

      <footer className="border-t border-slate-200 bg-surface">
        <div className="max-w-6xl mx-auto px-4 py-6 text-center text-sm text-slate-500">
          Order Tracker — API integracyjne · Pytania? Skontaktuj się z administratorem systemu.
        </div>
      </footer>
    </div>
  );
}
