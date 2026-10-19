import { useEffect, useMemo, useState } from 'react';
import { X, Save, Truck, Plus, Loader2, Banknote, Clock } from 'lucide-react';
import { api } from '../../lib/api.js';
import { formatAddress } from '../../lib/googleMapsLink.js';
import { formatClock, formatDistance, formatDuration } from '../../lib/format.js';
import { plural } from '../../lib/pl.js';
import { Modal } from '../ui/Modal.jsx';
import { RouteLineMini } from '../ui/Illustrations.jsx';

const stopsWord = (n) => plural(n, 'przystanek', 'przystanki', 'przystanków');

// Planowana data realizacji (dzień) + godzina wyjazdu z planera → moment wyjazdu zapisywanej trasy.
function combineDateAndTime(dateText, departAt) {
  if (!dateText || !departAt) return departAt;
  const [y, mo, d] = dateText.split('-').map(Number);
  const out = new Date(departAt);
  out.setFullYear(y, mo - 1, d);
  return out;
}

/**
 * Zapis trasy. `plan` to wynik wyliczeń z planera (albo null, gdy jeszcze go nie ma),
 * `departAt` — wybrana godzina wyjazdu, `serviceOverrides` — ręczne czasy pobytu {idZamówienia: min}.
 * Harmonogram i tak liczy serwer przy zapisie (autorytatywnie) na podstawie tych danych.
 */
export default function SaveRouteModal({
  open, stops, startPoint = null, plan = null, departAt = null, returnToBase = false,
  serviceOverrides = {}, onClose, onSaved,
}) {
  const [title, setTitle] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [driverId, setDriverId] = useState('');
  const [plannedDate, setPlannedDate] = useState('');

  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);

  const [showNewVehicle, setShowNewVehicle] = useState(false);
  const [newVehicle, setNewVehicle] = useState({ name: '', plate: '' });
  const [addingVehicle, setAddingVehicle] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    api.get('/vehicles').then((r) => setVehicles(r.data)).catch(() => {});
    api.get('/drivers').then((r) => setDrivers(r.data)).catch(() => {});
  }, [open]);

  const totalAmount = useMemo(
    () => stops.reduce((sum, s) => sum + (Number(s.amount) || 0), 0),
    [stops],
  );

  const defaultTitle = useMemo(() => {
    const d = new Date().toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit' });
    return `Trasa ${d} — ${stops.length} ${stopsWord(stops.length)}`;
  }, [stops.length]);

  if (!open) return null;

  async function handleAddVehicle() {
    if (!newVehicle.name.trim() || !newVehicle.plate.trim()) return;
    setAddingVehicle(true);
    try {
      const { data } = await api.post('/vehicles', newVehicle);
      setVehicles((p) => [...p, data].sort((a, b) => a.name.localeCompare(b.name, 'pl')));
      setVehicleId(data.id);
      setShowNewVehicle(false);
      setNewVehicle({ name: '', plate: '' });
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się dodać pojazdu');
    } finally {
      setAddingVehicle(false);
    }
  }

  async function handleSave() {
    const finalTitle = title.trim() || defaultTitle;
    setSaving(true);
    setError('');
    try {
      const startAt = combineDateAndTime(plannedDate, departAt);
      const { data } = await api.post('/routes', {
        title: finalTitle,
        vehicleId: vehicleId || null,
        driverId: driverId || null,
        plannedDate: plannedDate || null,
        stops: stops.map((s) => s.id),
        serviceMinutes: serviceOverrides,
        returnToBase,
        plannedStartAt: startAt ? startAt.toISOString() : null,
      });
      onSaved(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się zapisać trasy');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      onClose={onClose}
      title="Zapisz trasę"
      subtitle="Trasa trafi do „Zaplanowanych tras”"
      footer={
        <>
          <button onClick={onClose} className="btn btn-secondary">Anuluj</button>
          <button onClick={handleSave} disabled={saving || stops.length === 0} className="btn btn-primary">
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            Zapisz trasę
          </button>
        </>
      }
    >
      <div className="space-y-5 p-5">
        {/* Podsumowanie trasy */}
        <div className="panel-2 p-3.5">
          <RouteLineMini count={stops.length} className="h-9 w-full" />
          <div className="mt-2.5 flex items-center gap-2 text-sm text-ink">
            <span className="num num-md">{stops.length}</span>
            <span className="font-bold">{stopsWord(stops.length)}</span>
            {totalAmount > 0 && (
              <span className="ml-auto flex items-center gap-1.5 font-bold text-slate-700">
                <Banknote size={15} />
                <span className="num num-sm">{totalAmount.toLocaleString('pl-PL')} zł</span>
              </span>
            )}
          </div>
          {plan?.totals && (
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[
                { label: 'Dystans', value: formatDistance(plan.totals.distanceMeters) },
                { label: 'Jazda', value: formatDuration(plan.totals.driveSec) },
                { label: 'Razem', value: formatDuration(plan.totals.totalSec) },
              ].map((m) => (
                <div key={m.label} className="rounded-lg border border-slate-200 bg-surface px-1 py-2">
                  <p className="text-[11px] font-bold text-slate-500">{m.label}</p>
                  <p className="num num-md mt-1 text-ink">{m.value}</p>
                </div>
              ))}
            </div>
          )}
          {plan?.totals?.endsAt && (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-slate-600">
              <Clock size={13} />
              Wyjazd <span className="num num-sm text-ink">{formatClock(departAt)}</span>
              {' · '}{returnToBase ? 'powrót' : 'koniec'} ok. <span className="num num-sm text-ink">{formatClock(plan.totals.endsAt)}</span>
              <span className="font-semibold text-slate-400">(szacunkowo)</span>
            </p>
          )}
          {stops.length > 0 && (
            <div className="mt-2 space-y-0.5 text-xs text-slate-500">
              <p className="truncate">
                Start: {startPoint ? (startPoint.name || formatAddress(startPoint)) : (formatAddress(stops[0]) || stops[0].title)}
              </p>
              {startPoint && (
                <p className="truncate">Pierwsza dostawa: {formatAddress(stops[0]) || stops[0].title}</p>
              )}
              {stops.length > 1 && (
                <p className="truncate">Koniec: {formatAddress(stops[stops.length - 1]) || stops[stops.length - 1].title}</p>
              )}
            </div>
          )}
        </div>

        <div>
          <label className="label" htmlFor="sr-title">Nazwa trasy *</label>
          <input
            id="sr-title"
            className="input"
            value={title}
            autoFocus
            placeholder={defaultTitle}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div>
          <label className="label" htmlFor="sr-vehicle">Pojazd</label>
          {!showNewVehicle ? (
            <div className="flex gap-2">
              <select id="sr-vehicle" className="input" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
                <option value="">— bez pojazdu —</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>{v.name} ({v.plate})</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowNewVehicle(true)}
                title="Dodaj nowy pojazd"
                aria-label="Dodaj nowy pojazd"
                className="btn btn-secondary btn-icon shrink-0"
              >
                <Plus size={17} />
              </button>
            </div>
          ) : (
            <div className="space-y-2 rounded-lg border border-slate-300 bg-signal-soft p-3">
              <div className="flex items-center gap-2 text-xs font-extrabold text-ink">
                <Truck size={14} /> Nowy pojazd
                <button
                  type="button"
                  onClick={() => setShowNewVehicle(false)}
                  className="ml-auto text-slate-500 hover:text-ink"
                  aria-label="Zamknij formularz pojazdu"
                >
                  <X size={16} />
                </button>
              </div>
              <input
                className="input"
                placeholder="Nazwa (np. Renault Master)"
                value={newVehicle.name}
                onChange={(e) => setNewVehicle((f) => ({ ...f, name: e.target.value }))}
              />
              <div className="flex gap-2">
                <input
                  className="input"
                  placeholder="Nr rejestracyjny"
                  value={newVehicle.plate}
                  onChange={(e) => setNewVehicle((f) => ({ ...f, plate: e.target.value }))}
                />
                <button
                  type="button"
                  onClick={handleAddVehicle}
                  disabled={addingVehicle || !newVehicle.name.trim() || !newVehicle.plate.trim()}
                  className="btn btn-dark shrink-0"
                >
                  {addingVehicle ? <Loader2 size={15} className="animate-spin" /> : 'Dodaj'}
                </button>
              </div>
            </div>
          )}
        </div>

        <div>
          <label className="label" htmlFor="sr-driver">Kierowca</label>
          <select id="sr-driver" className="input" value={driverId} onChange={(e) => setDriverId(e.target.value)}>
            <option value="">— bez kierowcy —</option>
            {drivers.map((u) => (
              <option key={u.id} value={u.id}>{u.fullName || u.email}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="label" htmlFor="sr-date">Planowana data realizacji</label>
          <input
            id="sr-date"
            type="date"
            className="input"
            value={plannedDate}
            onChange={(e) => setPlannedDate(e.target.value)}
          />
        </div>

        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-700">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
