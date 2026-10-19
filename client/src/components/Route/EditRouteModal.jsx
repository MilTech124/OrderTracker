import { useEffect, useState } from 'react';
import { X, Loader2, Info } from 'lucide-react';
import { api } from '../../lib/api.js';
import { formatAddress } from '../../lib/googleMapsLink.js';
import { Modal } from '../ui/Modal.jsx';

export default function EditRouteModal({ route, onClose, onSaved }) {
  const [title, setTitle] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [driverId, setDriverId] = useState('');
  const [plannedDate, setPlannedDate] = useState('');
  const [stops, setStops] = useState([]);

  const [vehicles, setVehicles] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!route) return;
    setTitle(route.title || '');
    setVehicleId(route.vehicleId || '');
    setDriverId(route.driverId || '');
    setPlannedDate(route.plannedDate ? route.plannedDate.slice(0, 10) : '');
    setStops(route.stops || []);
    setError('');
    api.get('/vehicles').then((r) => setVehicles(r.data)).catch(() => {});
    api.get('/drivers').then((r) => setDrivers(r.data)).catch(() => {});
  }, [route]);

  if (!route) return null;

  function removeStop(idx) {
    setStops((p) => p.filter((_, i) => i !== idx));
  }

  async function handleSave() {
    if (!title.trim()) {
      setError('Tytuł trasy jest wymagany');
      return;
    }
    if (stops.length === 0) {
      setError('Trasa musi zawierać co najmniej jeden przystanek');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const body = {
        title: title.trim(),
        vehicleId: vehicleId || null,
        driverId: driverId || null,
        plannedDate: plannedDate || null,
      };
      // Wysyłaj stops tylko gdy usunięto przystanki (re-snapshot po stronie serwera)
      if (stops.length !== route.stops.length) {
        body.stops = stops.map((s) => s.orderId).filter(Boolean);
      }
      const { data } = await api.put(`/routes/${route.id}`, body);
      onSaved(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się zapisać zmian');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      onClose={onClose}
      title="Edytuj trasę"
      subtitle={route.title}
      footer={
        <>
          <button onClick={onClose} className="btn btn-secondary">Anuluj</button>
          <button onClick={handleSave} disabled={saving} className="btn btn-primary">
            {saving && <Loader2 size={16} className="animate-spin" />}
            Zapisz zmiany
          </button>
        </>
      }
    >
      <div className="space-y-5 p-5">
        <div>
          <label className="label" htmlFor="er-title">Nazwa trasy *</label>
          <input id="er-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>

        <div>
          <label className="label" htmlFor="er-vehicle">Pojazd</label>
          <select id="er-vehicle" className="input" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
            <option value="">— bez pojazdu —</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>{v.name} ({v.plate})</option>
            ))}
          </select>
        </div>

        <div>
          <label className="label" htmlFor="er-driver">Kierowca</label>
          <select id="er-driver" className="input" value={driverId} onChange={(e) => setDriverId(e.target.value)}>
            <option value="">— bez kierowcy —</option>
            {drivers.map((u) => (
              <option key={u.id} value={u.id}>{u.fullName || u.email}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="label" htmlFor="er-date">Planowana data realizacji</label>
          <input
            id="er-date"
            type="date"
            className="input"
            value={plannedDate}
            onChange={(e) => setPlannedDate(e.target.value)}
          />
        </div>

        {/* Przystanki — tylko usuwanie */}
        <div>
          <p className="label">Przystanki ({stops.length})</p>
          <ul className="max-h-56 overflow-y-auto rounded-lg border border-slate-200">
            {stops.map((stop, idx) => (
              <li key={idx} className="flex items-center gap-2.5 border-b border-slate-200 bg-surface p-2.5 last:border-b-0">
                <span className="num num-sm grid h-7 w-7 shrink-0 place-items-center rounded-full border-[3px] border-[#121212] bg-signal text-[#121212]">
                  {idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{stop.title}</p>
                  <p className="truncate text-xs text-slate-500">{formatAddress(stop) || '(brak adresu)'}</p>
                </div>
                {stops.length > 1 && (
                  <button
                    onClick={() => removeStop(idx)}
                    title="Usuń przystanek"
                    aria-label={`Usuń przystanek ${stop.title}`}
                    className="btn btn-ghost btn-icon btn-sm hover:text-danger"
                  >
                    <X size={16} />
                  </button>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-500">
            <Info size={13} className="mt-0.5 shrink-0" />
            Aby dodać przystanki, zaplanuj nową trasę na stronie planowania.
          </p>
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
