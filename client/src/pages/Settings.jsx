import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Settings as SettingsIcon, RotateCcw, Check, Truck, ChevronRight, MapPin, LocateFixed, Loader2, KeyRound, Copy, AlertTriangle } from 'lucide-react';
import { useSettings } from '../context/SettingsContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { URGENCY_LABEL } from '../lib/urgency.js';
import { api } from '../lib/api.js';
import { geocodeAddress } from '../lib/geocode.js';
import { COUNTRIES } from '../lib/countries.js';
import MapPicker from '../components/Map/MapPicker.jsx';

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
    <span
      className="inline-block w-4 h-4 shrink-0"
      style={{
        background: color,
        borderRadius: '50% 50% 50% 0',
        transform: 'rotate(-45deg)',
        border: '2px solid white',
        boxShadow: '0 1px 3px rgba(0,0,0,.4)',
      }}
    />
  );
}

export default function Settings() {
  const { user } = useAuth();
  const { settings, updateSettings, resetSettings } = useSettings();
  const { urgency, colorMode } = settings;
  const [saved, setSaved] = useState(false);
  const canManageFleet = user?.role === 'admin' || user?.role === 'superadmin';
  const canManageHeadquarters = canManageFleet && !!user?.companyId;
  const [headquarters, setHeadquarters] = useState({
    name: 'Siedziba firmy', address: '', postalCode: '', city: '', country: 'pl', lat: null, lng: null,
  });
  const [headquartersLoading, setHeadquartersLoading] = useState(false);
  const [headquartersSaving, setHeadquartersSaving] = useState(false);
  const [headquartersGeocoding, setHeadquartersGeocoding] = useState(false);
  const [headquartersError, setHeadquartersError] = useState('');
  // Klucz API do integracji z aplikacjami zewnętrznymi.
  const [hasApiKey, setHasApiKey] = useState(false);
  const [apiKeyCreatedAt, setApiKeyCreatedAt] = useState(null);
  const [newApiKey, setNewApiKey] = useState(''); // pokazany raz po wygenerowaniu
  const [apiKeySaving, setApiKeySaving] = useState(false);
  const [apiKeyCopied, setApiKeyCopied] = useState(false);
  const [apiKeyError, setApiKeyError] = useState('');

  useEffect(() => {
    if (!canManageHeadquarters) return;
    setHeadquartersLoading(true);
    api.get('/companies/current')
      .then((r) => {
        if (r.data.headquarters) setHeadquarters(r.data.headquarters);
        setHasApiKey(!!r.data.hasApiKey);
        setApiKeyCreatedAt(r.data.apiKeyCreatedAt || null);
      })
      .catch((err) => setHeadquartersError(err.response?.data?.error || 'Nie udało się pobrać siedziby'))
      .finally(() => setHeadquartersLoading(false));
  }, [canManageHeadquarters]);

  async function generateApiKey() {
    if (hasApiKey && !window.confirm(
      'Firma ma już klucz API. Wygenerowanie nowego unieważni stary — integracje korzystające ze starego klucza przestaną działać. Kontynuować?'
    )) return;
    setApiKeySaving(true);
    setApiKeyError('');
    try {
      const { data } = await api.post('/companies/current/api-key');
      setNewApiKey(data.apiKey);
      setHasApiKey(true);
      setApiKeyCreatedAt(data.apiKeyCreatedAt);
    } catch (err) {
      setApiKeyError(err.response?.data?.error || 'Nie udało się wygenerować klucza');
    } finally {
      setApiKeySaving(false);
    }
  }

  async function revokeApiKey() {
    if (!window.confirm('Cofnąć klucz API? Wszystkie integracje korzystające z tego klucza przestaną działać natychmiast.')) return;
    setApiKeySaving(true);
    setApiKeyError('');
    try {
      await api.delete('/companies/current/api-key');
      setHasApiKey(false);
      setApiKeyCreatedAt(null);
      setNewApiKey('');
    } catch (err) {
      setApiKeyError(err.response?.data?.error || 'Nie udało się cofnąć klucza');
    } finally {
      setApiKeySaving(false);
    }
  }

  async function copyApiKey() {
    try {
      await navigator.clipboard.writeText(newApiKey);
      setApiKeyCopied(true);
      setTimeout(() => setApiKeyCopied(false), 1500);
    } catch {
      // ignora — użytkownik może skopiować ręcznie
    }
  }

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
      flashSaved();
    } catch (err) {
      setHeadquartersError(err.response?.data?.error || 'Nie udało się zapisać siedziby');
    } finally {
      setHeadquartersSaving(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto p-3 md:p-6 space-y-4">
      <div className="flex items-center gap-3">
        <span className="grid place-items-center w-11 h-11 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-glow shrink-0">
          <SettingsIcon size={22} />
        </span>
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900">Ustawienia</h1>
          <p className="text-sm text-slate-500">Kolory pinezek wg daty dostawy (zapis lokalny w tej przeglądarce)</p>
        </div>
        {saved && (
          <span className="ml-auto inline-flex items-center gap-1 text-sm text-emerald-600">
            <Check size={15} /> Zapisano
          </span>
        )}
      </div>

      {/* Progi tygodni */}
      <div className="card p-4 space-y-4">
        <h2 className="font-semibold">Progi pilności</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label">„Pilne" gdy do dostawy mniej niż (tygodnie)</label>
            <input
              type="number"
              min="0"
              className="input"
              value={urgency.weeksUrgent}
              onChange={(e) => setWeeks('weeksUrgent', e.target.value)}
            />
          </div>
          <div>
            <label className="label">„Wkrótce" gdy mniej niż (tygodnie)</label>
            <input
              type="number"
              min="1"
              className="input"
              value={urgency.weeksSoon}
              onChange={(e) => setWeeks('weeksSoon', e.target.value)}
            />
          </div>
        </div>
        <p className="text-xs text-slate-500">
          Czerwony (Pilne) gdy &lt; {urgency.weeksUrgent} tyg · Żółty (Wkrótce) {urgency.weeksUrgent}–{urgency.weeksSoon} tyg ·
          Zielony (Później) &gt; {urgency.weeksSoon} tyg.
        </p>
      </div>

      {/* Kolory */}
      <div className="card p-4 space-y-3">
        <h2 className="font-semibold">Kolory</h2>
        <div className="space-y-2">
          {COLOR_FIELDS.map((f) => (
            <div key={f.key} className="flex items-center gap-3">
              <PinPreview color={urgency.colors[f.key]} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{f.label}</p>
                <p className="text-xs text-slate-400">{f.hint}</p>
              </div>
              <input
                type="color"
                value={urgency.colors[f.key]}
                onChange={(e) => setColor(f.key, e.target.value)}
                className="w-10 h-9 rounded border border-slate-300 cursor-pointer p-0.5 bg-white"
                aria-label={`Kolor: ${f.label}`}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Domyślny tryb mapy */}
      <div className="card p-4 space-y-3">
        <h2 className="font-semibold">Domyślny tryb koloru na mapie</h2>
        <div className="flex rounded-lg overflow-hidden border border-slate-200 max-w-xs">
          {[
            { id: 'urgency', label: 'Pilność (data dostawy)' },
            { id: 'status', label: 'Status' },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => { updateSettings({ colorMode: m.id }); flashSaved(); }}
              className={`flex-1 py-2 text-sm font-medium transition-colors ${
                colorMode === m.id ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500">Na mapie zawsze możesz przełączyć tryb w prawym górnym rogu.</p>
      </div>

      {/* Zarządzanie firmą — tylko admin/superadmin */}
      {canManageFleet && (
        <div className="card p-4 space-y-3">
          <h2 className="font-semibold">Zarządzanie firmą</h2>
          {canManageHeadquarters && (
            <div className="rounded-xl border border-slate-200 p-3 space-y-3">
              <div className="flex items-center gap-2">
                <span className="grid place-items-center w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 shrink-0">
                  <MapPin size={17} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-800">Siedziba i początek tras</p>
                  <p className="text-xs text-slate-500">Nowe trasy biura będą liczone od tego miejsca.</p>
                </div>
              </div>

              {headquartersLoading ? (
                <div className="py-6 flex justify-center text-slate-400"><Loader2 className="animate-spin" size={20} /></div>
              ) : (
                <>
                  <div className="grid sm:grid-cols-2 gap-2">
                    <input className="input text-sm" placeholder="Nazwa, np. Magazyn główny"
                      value={headquarters.name || ''}
                      onChange={(e) => updateHeadquarters('name', e.target.value)} />
                    <select className="input text-sm" value={headquarters.country || 'pl'}
                      onChange={(e) => updateHeadquarters('country', e.target.value)}>
                      {COUNTRIES.map((country) => (
                        <option key={country.code} value={country.code}>{country.name}</option>
                      ))}
                    </select>
                    <input className="input text-sm sm:col-span-2" placeholder="Ulica i numer"
                      value={headquarters.address || ''}
                      onChange={(e) => updateHeadquarters('address', e.target.value)} />
                    <input className="input text-sm" placeholder="Kod pocztowy"
                      value={headquarters.postalCode || ''}
                      onChange={(e) => updateHeadquarters('postalCode', e.target.value)} />
                    <input className="input text-sm" placeholder="Miasto"
                      value={headquarters.city || ''}
                      onChange={(e) => updateHeadquarters('city', e.target.value)} />
                  </div>
                  <button type="button" onClick={locateHeadquarters}
                    disabled={headquartersGeocoding || (!headquarters.address && !headquarters.city)}
                    className="btn btn-secondary text-xs w-full justify-center">
                    {headquartersGeocoding ? <Loader2 size={14} className="animate-spin" /> : <LocateFixed size={14} />}
                    Znajdź adres na mapie
                  </button>
                  <MapPicker
                    value={headquarters.lat != null && headquarters.lng != null
                      ? { lat: headquarters.lat, lng: headquarters.lng }
                      : null}
                    onChange={({ lat, lng }) => setHeadquarters((prev) => ({ ...prev, lat, lng }))}
                  />
                  <p className="text-[11px] text-slate-500">
                    Możesz kliknąć mapę, aby precyzyjnie ustawić bramę wyjazdową lub magazyn.
                  </p>
                  {headquartersError && (
                    <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                      {headquartersError}
                    </p>
                  )}
                  <button type="button" onClick={saveHeadquarters}
                    disabled={headquartersSaving || headquarters.lat == null || headquarters.lng == null}
                    className="btn btn-primary text-sm w-full justify-center">
                    {headquartersSaving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                    Zapisz siedzibę
                  </button>
                </>
              )}
            </div>
          )}
          {canManageHeadquarters && (
            <div className="rounded-xl border border-slate-200 p-3 space-y-3">
              <div className="flex items-center gap-2">
                <span className="grid place-items-center w-9 h-9 rounded-xl bg-amber-50 text-amber-700 shrink-0">
                  <KeyRound size={17} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-800">Klucz API — integracja</p>
                  <p className="text-xs text-slate-500">
                    Pozwala innym aplikacjom wysyłać zamówienia do Twojego konta.{' '}
                    <Link to="/integracja" target="_blank" className="text-brand-600 underline">
                      Instrukcja integracji
                    </Link>
                  </p>
                </div>
              </div>

              {newApiKey ? (
                <div className="space-y-2">
                  <div className="flex items-start gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                    <span>
                      Skopiuj klucz teraz — <b>nie będzie więcej pokazany</b>. Jeśli go zgubisz,
                      trzeba będzie wygenerować nowy (stary przestanie działać).
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      readOnly
                      value={newApiKey}
                      className="input text-xs font-mono flex-1"
                      onFocus={(e) => e.target.select()}
                    />
                    <button type="button" onClick={copyApiKey} className="btn btn-secondary text-xs">
                      {apiKeyCopied ? <Check size={14} /> : <Copy size={14} />}
                      {apiKeyCopied ? 'Skopiowano' : 'Kopiuj'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-600">
                  {hasApiKey ? (
                    <p>
                      ✅ Klucz aktywny
                      {apiKeyCreatedAt ? ` (utworzony: ${new Date(apiKeyCreatedAt).toLocaleString('pl-PL')})` : ''}.
                    </p>
                  ) : (
                    <p>Brak klucza. Wygeneruj, aby uruchomić integrację.</p>
                  )}
                </div>
              )}

              {apiKeyError && (
                <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {apiKeyError}
                </p>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={generateApiKey}
                  disabled={apiKeySaving}
                  className="btn btn-primary text-xs flex-1 justify-center"
                >
                  {apiKeySaving ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />}
                  {hasApiKey ? 'Wygeneruj nowy klucz' : 'Wygeneruj klucz API'}
                </button>
                {hasApiKey && !newApiKey && (
                  <button
                    type="button"
                    onClick={revokeApiKey}
                    disabled={apiKeySaving}
                    className="btn btn-secondary text-xs"
                  >
                    Cofnij klucz
                  </button>
                )}
              </div>
            </div>
          )}
          <Link
            to="/admin/vehicles"
            className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 hover:border-brand-300 hover:bg-brand-50/40 transition-colors"
          >
            <span className="grid place-items-center w-9 h-9 rounded-xl bg-brand-50 text-brand-600 shrink-0">
              <Truck size={17} />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-800">Pojazdy</p>
              <p className="text-xs text-slate-500">Zarządzaj flotą pojazdów firmy</p>
            </div>
            <ChevronRight size={16} className="text-slate-400 shrink-0" />
          </Link>
        </div>
      )}

      <button
        onClick={() => { resetSettings(); flashSaved(); }}
        className="btn btn-secondary text-sm"
      >
        <RotateCcw size={15} /> Przywróć domyślne
      </button>
    </div>
  );
}
