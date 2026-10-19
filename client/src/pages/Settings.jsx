import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  RotateCcw, Check, ChevronRight, MapPin, LocateFixed, Loader2, BookOpen, Lock, Satellite,
} from 'lucide-react';
import { useSettings } from '../context/SettingsContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useCompany } from '../context/CompanyContext.jsx';
import { URGENCY_LABEL } from '../lib/urgency.js';
import { api } from '../lib/api.js';
import { geocodeAddress } from '../lib/geocode.js';
import { COUNTRIES } from '../lib/countries.js';
import MapPicker from '../components/Map/MapPicker.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import { ThemeSegmented } from '../components/ui/ThemeToggle.jsx';
import { PremiumBadge } from '../components/ui/Status.jsx';
import Section from '../components/settings/Section.jsx';
import ApiKeyCard from '../components/settings/ApiKeyCard.jsx';
import PlanningSettings from '../components/settings/PlanningSettings.jsx';

const COLOR_FIELDS = [
  { key: 'overdue', label: URGENCY_LABEL.overdue, hint: 'Data dostawy już minęła' },
  { key: 'urgent', label: URGENCY_LABEL.urgent, hint: 'Najbliższe dostawy' },
  { key: 'soon', label: URGENCY_LABEL.soon, hint: 'Średni termin' },
  { key: 'later', label: URGENCY_LABEL.later, hint: 'Odległy termin' },
  { key: 'none', label: URGENCY_LABEL.none, hint: 'Zamówienie bez daty' },
];

// Mała pinezka (jak na mapie) do podglądu koloru.
function PinPreview({ color }) {
  return (
    <svg width="22" height="30" viewBox="0 0 28 38" aria-hidden="true" className="shrink-0 drop-shadow">
      <path d="M14 36C14 36 2 22.5 2 13.5a12 12 0 0 1 24 0C26 22.5 14 36 14 36Z" fill={color} stroke="#fff" strokeWidth="2.6" strokeLinejoin="round" />
      <circle cx="14" cy="13.5" r="4.6" fill="#fff" fillOpacity="0.92" />
    </svg>
  );
}

export default function Settings() {
  const { user } = useAuth();
  const { settings, updateSettings, resetSettings } = useSettings();
  const { company, loading: companyLoading, patchCompany, planning, premium } = useCompany();
  const { urgency, colorMode } = settings;
  const [saved, setSaved] = useState(false);
  const canManageFleet = user?.role === 'admin' || user?.role === 'superadmin';
  const canManageHeadquarters = canManageFleet && !!user?.companyId;
  const [headquarters, setHeadquarters] = useState({
    name: 'Siedziba firmy', address: '', postalCode: '', city: '', country: 'pl', lat: null, lng: null,
  });
  const [headquartersSaving, setHeadquartersSaving] = useState(false);
  const [headquartersGeocoding, setHeadquartersGeocoding] = useState(false);
  const [headquartersError, setHeadquartersError] = useState('');
  const headquartersLoading = canManageHeadquarters && companyLoading && !company;

  // Formularz siedziby wypełniamy danymi firmy, gdy tylko się wczytają (raz, bez nadpisywania edycji).
  useEffect(() => {
    if (company?.headquarters) setHeadquarters(company.headquarters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company?.id]);

  function flashSaved() {
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  function setWeeks(field, value) {
    const n = Math.max(0, Math.floor(Number(value) || 0));
    const next = { ...urgency, [field]: n };
    // Utrzymaj weeksUrgent < weeksSoon
    if (field === 'weeksUrgent' && n >= next.weeksSoon) next.weeksSoon = n + 1;
    if (field === 'weeksSoon' && n <= next.weeksUrgent) next.weeksUrgent = Math.max(0, n - 1);
    updateSettings({ urgency: next });
    flashSaved();
  }

  function setColor(key, value) {
    updateSettings({ urgency: { colors: { [key]: value } } });
    flashSaved();
  }

  function updateHeadquarters(field, value) {
    setHeadquarters((prev) => ({
      ...prev,
      [field]: value,
      ...(['address', 'postalCode', 'city', 'country'].includes(field) ? { lat: null, lng: null } : {}),
    }));
  }

  async function locateHeadquarters() {
    setHeadquartersGeocoding(true);
    setHeadquartersError('');
    try {
      const result = await geocodeAddress(headquarters);
      setHeadquarters((prev) => ({ ...prev, lat: result.lat, lng: result.lng }));
    } catch (err) {
      setHeadquartersError(err.message || 'Nie udało się znaleźć siedziby');
    } finally {
      setHeadquartersGeocoding(false);
    }
  }

  async function saveHeadquarters() {
    setHeadquartersSaving(true);
    setHeadquartersError('');
    try {
      const { data } = await api.put('/companies/current/headquarters', headquarters);
      setHeadquarters(data.headquarters);
      patchCompany({ headquarters: data.headquarters });
      flashSaved();
    } catch (err) {
      setHeadquartersError(err.response?.data?.error || 'Nie udało się zapisać siedziby');
    } finally {
      setHeadquartersSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pb-10 pt-5 sm:px-6 lg:pt-7">
      <PageHeader
        title="Ustawienia"
        subtitle="Wygląd i kolory pinezek zapisują się w tej przeglądarce; ustawienia firmy — na koncie firmy."
        actions={
          <span
            role="status"
            className={`inline-flex items-center gap-1.5 rounded-md bg-signal px-2.5 py-1.5 text-sm font-bold text-[#121212] transition-opacity ${saved ? 'opacity-100' : 'opacity-0'}`}
            aria-hidden={!saved}
          >
            <Check size={16} strokeWidth={3} /> Zapisano
          </span>
        }
      />

      <div className="space-y-5">
        <Section title="Wygląd" hint="Motyw aplikacji">
          <ThemeSegmented />
          <p className="text-xs text-slate-500">„Wg systemu” podąża za ustawieniem telefonu lub komputera.</p>
        </Section>

        {/* Progi tygodni */}
        <Section title="Progi pilności" hint="Kiedy dostawa jest pilna">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="st-urgent">„Pilne” gdy do dostawy mniej niż (tygodnie)</label>
              <input
                id="st-urgent"
                type="number"
                min="0"
                className="input"
                value={urgency.weeksUrgent}
                onChange={(e) => setWeeks('weeksUrgent', e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="st-soon">„Wkrótce” gdy mniej niż (tygodnie)</label>
              <input
                id="st-soon"
                type="number"
                min="1"
                className="input"
                value={urgency.weeksSoon}
                onChange={(e) => setWeeks('weeksSoon', e.target.value)}
              />
            </div>
          </div>
          <p className="text-xs text-slate-500">
            Pilne gdy &lt; {urgency.weeksUrgent} tyg · Wkrótce {urgency.weeksUrgent}–{urgency.weeksSoon} tyg ·
            Później &gt; {urgency.weeksSoon} tyg.
          </p>
        </Section>

        {/* Kolory */}
        <Section title="Kolory pinezek" hint="Ten sam kolor ma komórka dni na liście">
          <ul className="divide-y divide-slate-200">
            {COLOR_FIELDS.map((f) => (
              <li key={f.key} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <PinPreview color={urgency.colors[f.key]} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-ink">{f.label}</p>
                  <p className="text-xs text-slate-500">{f.hint}</p>
                </div>
                <input
                  type="color"
                  value={urgency.colors[f.key]}
                  onChange={(e) => setColor(f.key, e.target.value)}
                  className="h-10 w-12 border border-slate-300 bg-surface"
                  aria-label={`Kolor: ${f.label}`}
                />
              </li>
            ))}
          </ul>
        </Section>

        {/* Domyślny tryb mapy */}
        <Section title="Domyślny tryb koloru na mapie">
          <div role="radiogroup" aria-label="Tryb koloru" className="grid max-w-sm grid-cols-2 gap-2">
            {[
              { id: 'urgency', label: 'Pilność (data dostawy)' },
              { id: 'status', label: 'Status' },
            ].map((m) => (
              <button
                key={m.id}
                role="radio"
                aria-checked={colorMode === m.id}
                onClick={() => { updateSettings({ colorMode: m.id }); flashSaved(); }}
                className={`min-h-[44px] rounded-lg border-2 px-3 text-sm font-bold transition-colors ${
                  colorMode === m.id
                    ? 'border-ink bg-signal text-[#121212]'
                    : 'border-slate-200 bg-surface text-slate-600 hover:border-slate-400'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500">Na mapie zawsze możesz przełączyć tryb przyciskiem w rogu.</p>
        </Section>

        {/* Siedziba — tylko admin/superadmin */}
        {canManageHeadquarters && (
          <Section title="Siedziba i początek tras" hint="Nowe trasy biura liczone są od tego miejsca">
            {headquartersLoading ? (
              <div className="flex justify-center py-8 text-slate-400"><Loader2 className="animate-spin" size={22} /></div>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="hq-name">Nazwa</label>
                    <input
                      id="hq-name" className="input" placeholder="np. Magazyn główny"
                      value={headquarters.name || ''}
                      onChange={(e) => updateHeadquarters('name', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="hq-country">Kraj</label>
                    <select
                      id="hq-country" className="input" value={headquarters.country || 'pl'}
                      onChange={(e) => updateHeadquarters('country', e.target.value)}
                    >
                      {COUNTRIES.map((country) => (
                        <option key={country.code} value={country.code}>{country.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label" htmlFor="hq-address">Ulica i numer</label>
                    <input
                      id="hq-address" className="input"
                      value={headquarters.address || ''}
                      onChange={(e) => updateHeadquarters('address', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="hq-postal">Kod pocztowy</label>
                    <input
                      id="hq-postal" className="input"
                      value={headquarters.postalCode || ''}
                      onChange={(e) => updateHeadquarters('postalCode', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="hq-city">Miasto</label>
                    <input
                      id="hq-city" className="input"
                      value={headquarters.city || ''}
                      onChange={(e) => updateHeadquarters('city', e.target.value)}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={locateHeadquarters}
                  disabled={headquartersGeocoding || (!headquarters.address && !headquarters.city)}
                  className="btn btn-secondary w-full"
                >
                  {headquartersGeocoding ? <Loader2 size={16} className="animate-spin" /> : <LocateFixed size={16} />}
                  Znajdź adres na mapie
                </button>
                <MapPicker
                  value={headquarters.lat != null && headquarters.lng != null
                    ? { lat: headquarters.lat, lng: headquarters.lng }
                    : null}
                  onChange={({ lat, lng }) => setHeadquarters((prev) => ({ ...prev, lat, lng }))}
                />
                <p className="flex items-start gap-1.5 text-xs text-slate-500">
                  <MapPin size={14} className="mt-0.5 shrink-0" />
                  Możesz kliknąć mapę, aby precyzyjnie ustawić bramę wyjazdową lub magazyn.
                </p>
                {headquartersError && (
                  <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
                    {headquartersError}
                  </p>
                )}
                <button
                  type="button"
                  onClick={saveHeadquarters}
                  disabled={headquartersSaving || headquarters.lat == null || headquarters.lng == null}
                  className="btn btn-primary w-full"
                >
                  {headquartersSaving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                  Zapisz siedzibę
                </button>
              </>
            )}
          </Section>
        )}

        {/* Planowanie tras — czas pobytu, godziny pracy, powrót */}
        {canManageHeadquarters && (
          <Section title="Planowanie tras" hint="Czas pobytu w punkcie i godziny pracy">
            <PlanningSettings
              planning={planning}
              onSaved={(next) => { patchCompany({ planning: next }); flashSaved(); }}
            />
          </Section>
        )}

        {/* Klucz API zamówień */}
        {canManageHeadquarters && (
          <Section title="Klucz API: integracja" hint="Zamówienia z innych aplikacji">
            <p className="text-sm text-slate-600">
              Pozwala innym aplikacjom (sklep internetowy, ERP, formularz) wysyłać zamówienia do Twojego konta.
            </p>
            <ApiKeyCard
              path="/companies/current/api-key"
              label="klucz API"
              hasKey={!!company?.hasApiKey}
              createdAt={company?.apiKeyCreatedAt}
              onChange={({ hasKey, createdAt }) => patchCompany({ hasApiKey: hasKey, apiKeyCreatedAt: createdAt })}
            >
              <Link
                to="/integracja"
                target="_blank"
                className="flex items-center gap-3 rounded-lg border border-slate-200 p-3 transition-colors hover:border-ink"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-signal text-[#121212]">
                  <BookOpen size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-ink">Instrukcja integracji</span>
                  <span className="block text-xs text-slate-500">Endpoint, pola zamówienia, przykłady kodu</span>
                </span>
                <ChevronRight size={17} className="shrink-0 text-slate-400" />
              </Link>
            </ApiKeyCard>
          </Section>
        )}

        {/* Klucz GPS lokalizatorów w pojazdach — Premium */}
        {canManageHeadquarters && (
          <Section title="Lokalizatory GPS w pojazdach" hint="Klucz dla bramki lokalizatorów (np. Traccar)">
            {premium ? (
              <>
                <p className="text-sm text-slate-600">
                  Klucz pozwala lokalizatorowi zamontowanemu w aucie wysyłać pozycje do aplikacji. Wpisz też
                  identyfikator lokalizatora (IMEI) w ustawieniach pojazdu — wtedy auto pojawi się na mapie floty.
                </p>
                <ApiKeyCard
                  path="/companies/current/gps-key"
                  label="klucz GPS"
                  hasKey={!!company?.hasGpsKey}
                  createdAt={company?.gpsApiKeyCreatedAt}
                  onChange={({ hasKey, createdAt }) => patchCompany({ hasGpsKey: hasKey, gpsApiKeyCreatedAt: createdAt })}
                >
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                    <p className="font-bold text-ink">Adres wysyłki pozycji</p>
                    <p className="mt-1 break-all font-mono">POST {window.location.origin}/api/integration/gps</p>
                    <p className="break-all font-mono">POST {window.location.origin}/api/integration/gps/traccar</p>
                    <p className="mt-1">Nagłówek: <span className="font-mono">X-Api-Key: &lt;klucz&gt;</span></p>
                    <p className="mt-1">
                      Wybór urządzenia, montaż i konfiguracja bramki: plik <b>INTEGRACJA_GPS_FLOTA.md</b> w repozytorium aplikacji.
                    </p>
                  </div>
                </ApiKeyCard>
              </>
            ) : (
              <div className="rounded-lg border border-slate-300 bg-signal-soft p-3.5">
                <div className="flex items-center gap-2">
                  <Satellite size={17} className="text-slate-500" />
                  <span className="flex-1 text-sm font-extrabold text-ink">Lokalizatory w pojazdach</span>
                  <PremiumBadge />
                </div>
                <div className="mt-2.5 flex items-start gap-2.5">
                  <Lock size={15} className="mt-0.5 shrink-0 text-ink" />
                  <p className="text-sm font-bold text-ink">
                    Pozycje z lokalizatorów GPS i mapa floty są dostępne w planie Premium.
                  </p>
                </div>
              </div>
            )}
          </Section>
        )}

        <button
          onClick={() => { resetSettings(); flashSaved(); }}
          className="btn btn-secondary"
        >
          <RotateCcw size={16} /> Przywróć domyślne kolory i progi
        </button>
      </div>
    </div>
  );
}
