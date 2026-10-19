import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Loader2, CheckCircle2, XCircle, MapPin, RefreshCw, Map as MapIcon, Pin, TriangleAlert } from 'lucide-react';
import { api } from '../../lib/api.js';
import { geocodeAddress } from '../../lib/geocode.js';
import { STATUS_LABEL, STATUS_LIST } from '../../lib/statusColors.js';
import { COUNTRIES, DEFAULT_COUNTRY } from '../../lib/countries.js';
import MapPicker from '../Map/MapPicker.jsx';

// geo.status: 'idle' | 'checking' | 'found' | 'failed' | 'manual' | 'skipped'
const initGeo = (order) => {
  if (order?.lat && order?.lng) {
    return { status: 'found', coords: { lat: order.lat, lng: order.lng }, note: 'Znany adres z bazy' };
  }
  return { status: 'idle', coords: null, note: '' };
};

function Section({ title, hint, children }) {
  return (
    <fieldset className="space-y-3.5 border-0 p-0">
      <legend className="mb-3 flex w-full items-baseline justify-between gap-3 border-b-2 border-ink pb-1.5">
        <span className="text-[15px] font-extrabold text-ink">{title}</span>
        {hint && <span className="text-xs text-slate-500">{hint}</span>}
      </legend>
      {children}
    </fieldset>
  );
}

export default function OrderForm({ initial, onSaved, onCancel }) {
  const isEdit = Boolean(initial?.id);
  const { register, handleSubmit, getValues, formState: { errors } } = useForm({
    defaultValues: initial
      ? {
          ...initial,
          country: initial.country || DEFAULT_COUNTRY,
          deliveryDate: initial.deliveryDate ? new Date(initial.deliveryDate).toISOString().slice(0, 10) : '',
        }
      : { status: 'nowe', country: DEFAULT_COUNTRY },
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [geo, setGeo] = useState(() => initGeo(initial));
  const [showMap, setShowMap] = useState(false);

  // ── Geokodowanie ─────────────────────────────────────────────────────────
  async function runGeocode(values) {
    setGeo({ status: 'checking', coords: null, note: '' });
    try {
      const result = await geocodeAddress({
        address: values.address,
        city: values.city,
        postalCode: values.postalCode,
        country: values.country || DEFAULT_COUNTRY,
      });
      setGeo({ status: 'found', coords: { lat: result.lat, lng: result.lng }, note: result.displayName });
      setShowMap(false);
      return result;
    } catch (err) {
      setGeo({ status: 'failed', coords: null, note: err.message });
      return null;
    }
  }

  async function handleCheckAddress() {
    await runGeocode(getValues());
  }

  // ── Zapis ────────────────────────────────────────────────────────────────
  async function doSave(values) {
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        ...values,
        deliveryDate: values.deliveryDate || null,
        lat: geo.coords?.lat ?? undefined,
        lng: geo.coords?.lng ?? undefined,
      };
      if (isEdit) {
        await api.put(`/orders/${initial.id}`, payload);
      } else {
        await api.post('/orders', payload);
      }
      onSaved?.();
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Błąd zapisu');
    } finally {
      setSubmitting(false);
    }
  }

  async function onSubmit(values) {
    // Jeśli współrzędne już znane (found/manual/skipped) → zapisz od razu
    if (geo.status === 'found' || geo.status === 'manual' || geo.status === 'skipped') {
      await doSave(values);
      return;
    }

    // Spróbuj geocodować
    const result = await runGeocode(values);
    if (result) {
      // sukces → zapisz
      await doSave(values);
    }
    // jeśli failed → zatrzymaj i pokaż opcje użytkownikowi (nie zapisuj)
  }

  // Zmiana adresu unieważnia wcześniejsze sprawdzenie pinezki
  const resetGeo = () => {
    if (geo.status !== 'idle') setGeo({ status: 'idle', coords: geo.coords, note: '' });
  };

  // ── Pasek statusu geokodowania ────────────────────────────────────────────
  function renderGeoStatus() {
    if (geo.status === 'idle') return null;

    if (geo.status === 'checking') {
      return (
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-surface p-2.5 text-sm text-slate-600">
          <Loader2 size={16} className="animate-spin" /> Wyszukuję adres…
        </div>
      );
    }

    if (geo.status === 'found') {
      return (
        <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-2.5 text-sm text-green-700">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
          <span className="line-clamp-2">{geo.note}</span>
        </div>
      );
    }

    if (geo.status === 'manual') {
      return (
        <div className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 p-2.5 text-sm text-blue-700">
          <Pin size={16} className="shrink-0" />
          Pinezka ustawiona ręcznie ({geo.coords.lat.toFixed(5)}, {geo.coords.lng.toFixed(5)})
        </div>
      );
    }

    if (geo.status === 'skipped') {
      return (
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-surface p-2.5 text-sm text-slate-600">
          <MapPin size={16} className="shrink-0" />
          Zapisane bez pinezki na mapie
        </div>
      );
    }

    if (geo.status === 'failed') {
      return (
        <div className="space-y-3">
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <XCircle size={16} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-bold">Nie znaleziono adresu</p>
              <p className="mt-0.5 text-xs">{geo.note}</p>
            </div>
          </div>

          <p className="text-xs font-bold text-slate-600">Co chcesz zrobić?</p>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleCheckAddress} className="btn btn-secondary btn-sm">
              <RefreshCw size={14} /> Spróbuj ponownie
            </button>
            <button type="button" onClick={() => setShowMap((v) => !v)} className="btn btn-secondary btn-sm">
              <MapIcon size={14} /> {showMap ? 'Ukryj mapę' : 'Wskaż na mapie'}
            </button>
            <button
              type="button"
              onClick={() => {
                setGeo({ status: 'skipped', coords: null, note: '' });
                setShowMap(false);
              }}
              className="btn btn-ghost btn-sm"
            >
              Zapisz bez pinezki
            </button>
          </div>

          {showMap && (
            <div className="space-y-1.5">
              <p className="text-xs text-slate-500">Kliknij na mapie, żeby ustawić pinezkę:</p>
              <MapPicker
                value={geo.coords}
                onChange={(coords) => {
                  setGeo({ status: 'manual', coords, note: '' });
                  setShowMap(false);
                }}
              />
            </div>
          )}
        </div>
      );
    }

    return null;
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex min-h-full flex-col">
      <div className="flex-1 space-y-7 p-5">
        <Section title="Zamówienie">
          <div>
            <label className="label" htmlFor="of-title">Tytuł *</label>
            <input
              id="of-title"
              className="input"
              placeholder="np. Zamówienie 2024/118"
              aria-invalid={!!errors.title}
              {...register('title', { required: 'Wymagane' })}
            />
            {errors.title && <p className="mt-1 text-xs font-bold text-red-600">{errors.title.message}</p>}
          </div>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="of-date">Data dostawy</label>
              <input id="of-date" type="date" className="input" {...register('deliveryDate')} />
            </div>
            <div>
              <label className="label" htmlFor="of-status">Status</label>
              <select id="of-status" className="input" {...register('status')}>
                {STATUS_LIST.map((s) => (
                  <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="of-amount">Kwota (PLN)</label>
              <input
                id="of-amount"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                className="input"
                placeholder="np. 250.00"
                {...register('amount', { valueAsNumber: true })}
              />
            </div>
          </div>
        </Section>

        <Section title="Klient">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="of-first">Imię</label>
              <input id="of-first" className="input" autoComplete="off" {...register('firstName')} />
            </div>
            <div>
              <label className="label" htmlFor="of-last">Nazwisko</label>
              <input id="of-last" className="input" autoComplete="off" {...register('lastName')} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="of-phone">Telefon</label>
            <input
              id="of-phone"
              type="tel"
              className="input"
              placeholder="+48 000 000 000"
              {...register('phone')}
            />
          </div>
        </Section>

        <Section title="Adres dostawy" hint="wpływa na pinezkę na mapie">
          <div>
            <label className="label" htmlFor="of-country">Kraj</label>
            <select
              id="of-country"
              className="input"
              {...register('country', { onChange: resetGeo })}
            >
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="of-postal">Kod pocztowy</label>
              <input id="of-postal" className="input" {...register('postalCode', { onChange: resetGeo })} />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="of-city">Miasto</label>
              <input id="of-city" className="input" {...register('city', { onChange: resetGeo })} />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="of-address">Ulica i numer</label>
            <input id="of-address" className="input" {...register('address', { onChange: resetGeo })} />
          </div>

          <button
            type="button"
            onClick={handleCheckAddress}
            disabled={geo.status === 'checking'}
            className="btn btn-secondary w-full"
          >
            {geo.status === 'checking'
              ? <><Loader2 size={16} className="animate-spin" /> Szukam…</>
              : <><MapPin size={16} /> Sprawdź adres na mapie</>}
          </button>

          {renderGeoStatus()}
        </Section>

        <Section title="Szczegóły">
          <div>
            <label className="label" htmlFor="of-details">Uwagi do zamówienia</label>
            <textarea id="of-details" className="input" placeholder="np. piętro, kod do domofonu, godziny dostawy" {...register('details')} />
          </div>
          <div>
            <label className="label" htmlFor="of-service">Czas na miejscu (min)</label>
            <input
              id="of-service"
              type="number"
              min="0"
              max="600"
              step="5"
              inputMode="numeric"
              className="input"
              placeholder="domyślny czas z Ustawień"
              {...register('serviceMinutes', { valueAsNumber: true })}
            />
            <p className="mt-1 text-xs text-slate-500">
              Zostaw puste, aby użyć domyślnego czasu pobytu z Ustawień. Wpisz więcej, gdy zamówienie wymaga np. montażu.
            </p>
          </div>
        </Section>

        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
        )}
      </div>

      <div className="sticky bottom-0 z-[1] border-t border-slate-200 bg-slate-50 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
        {geo.status === 'failed' && (
          <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-amber-700">
            <TriangleAlert size={14} /> Wybierz jedną z opcji przy adresie, zanim zapiszesz.
          </p>
        )}
        <div className="flex justify-end gap-2">
          {onCancel && (
            <button type="button" onClick={onCancel} className="btn btn-secondary">Anuluj</button>
          )}
          <button
            type="submit"
            disabled={submitting || geo.status === 'checking' || geo.status === 'failed'}
            className="btn btn-primary"
          >
            {submitting && <Loader2 size={16} className="animate-spin" />}
            {isEdit ? 'Zapisz zmiany' : 'Dodaj zamówienie'}
          </button>
        </div>
      </div>
    </form>
  );
}
