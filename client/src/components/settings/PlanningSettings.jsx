import { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { api } from '../../lib/api.js';
import { SERVICE_PRESETS } from '../../lib/planning.js';
import { formatMinutes } from '../../lib/format.js';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Ustawienia planowania tras (wspólne dla całej firmy, zapisywane na serwerze):
 * przybliżony czas pobytu na przystanku, godziny pracy i powrót do siedziby.
 * Czas pobytu można nadpisać przy zamówieniu (np. montaż) albo przy przystanku w planerze.
 */
export default function PlanningSettings({ planning, onSaved }) {
  const [form, setForm] = useState({
    serviceMinutes: planning.serviceMinutes,
    workdayStart: planning.workdayStart,
    workdayEnd: planning.workdayEnd,
    returnToBase: planning.returnToBase,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // dane firmy mogą dojść po pierwszym renderze
  useEffect(() => {
    setForm({
      serviceMinutes: planning.serviceMinutes,
      workdayStart: planning.workdayStart,
      workdayEnd: planning.workdayEnd,
      returnToBase: planning.returnToBase,
    });
  }, [planning.serviceMinutes, planning.workdayStart, planning.workdayEnd, planning.returnToBase]);

  const minutes = Number(form.serviceMinutes);
  const minutesValid = Number.isInteger(minutes) && minutes >= 1 && minutes <= 480;
  const timesValid = HHMM.test(form.workdayStart) && HHMM.test(form.workdayEnd) && form.workdayEnd > form.workdayStart;
  const changed = minutes !== planning.serviceMinutes
    || form.workdayStart !== planning.workdayStart
    || form.workdayEnd !== planning.workdayEnd
    || form.returnToBase !== planning.returnToBase;

  async function save() {
    setSaving(true);
    setError('');
    try {
      const { data } = await api.put('/companies/current/planning', {
        serviceMinutes: minutes,
        workdayStart: form.workdayStart,
        workdayEnd: form.workdayEnd,
        returnToBase: form.returnToBase,
      });
      onSaved(data.planning);
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się zapisać ustawień planowania');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div>
        <label className="label" htmlFor="pl-service">Przybliżony czas pobytu w punkcie (minuty)</label>
        <div className="flex flex-wrap items-center gap-2">
          <input
            id="pl-service"
            type="number"
            min="1"
            max="480"
            inputMode="numeric"
            className="input w-28"
            value={form.serviceMinutes}
            onChange={(e) => setForm((f) => ({ ...f, serviceMinutes: e.target.value }))}
            aria-invalid={!minutesValid}
          />
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Szybki wybór czasu pobytu">
            {SERVICE_PRESETS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setForm((f) => ({ ...f, serviceMinutes: m }))}
                aria-pressed={minutes === m}
                className={`h-9 rounded-md border-2 px-2.5 text-xs font-bold transition-colors ${
                  minutes === m ? 'border-ink bg-signal text-[#121212]' : 'border-slate-200 bg-surface text-slate-600 hover:border-slate-400'
                }`}
              >
                {formatMinutes(m)}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          Tyle czasu doliczamy do każdego przystanku (rozładunek, podpis, montaż). Dla pojedynczego zamówienia
          możesz wpisać inny czas w jego formularzu albo zmienić go przy przystanku w planerze.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="pl-start">Początek dnia pracy</label>
          <input
            id="pl-start"
            type="time"
            className="input"
            value={form.workdayStart}
            onChange={(e) => setForm((f) => ({ ...f, workdayStart: e.target.value }))}
          />
        </div>
        <div>
          <label className="label" htmlFor="pl-end">Koniec dnia pracy</label>
          <input
            id="pl-end"
            type="time"
            className="input"
            value={form.workdayEnd}
            onChange={(e) => setForm((f) => ({ ...f, workdayEnd: e.target.value }))}
          />
        </div>
      </div>
      <p className="-mt-1 text-xs text-slate-500">
        Początek dnia to domyślna godzina wyjazdu; planer ostrzega, gdy trasa kończy się po końcu dnia pracy.
      </p>

      <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm font-bold text-ink">
        <input
          type="checkbox"
          checked={form.returnToBase}
          onChange={(e) => setForm((f) => ({ ...f, returnToBase: e.target.checked }))}
        />
        Trasa wraca do siedziby (powrót wliczany do czasu i dystansu)
      </label>

      {!timesValid && (
        <p role="alert" className="text-xs font-semibold text-red-600">
          Podaj godziny w formacie GG:MM; koniec dnia musi być później niż początek.
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={save}
        disabled={saving || !changed || !minutesValid || !timesValid}
        className="btn btn-primary w-full"
      >
        {saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
        Zapisz ustawienia planowania
      </button>
    </>
  );
}
