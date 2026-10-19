import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, X, Loader2, Weight, StickyNote, Satellite } from 'lucide-react';
import { api } from '../lib/api.js';
import { relativeTime } from '../lib/format.js';
import { useCompany } from '../context/CompanyContext.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Plate from '../components/ui/Plate.jsx';
import { PremiumBadge } from '../components/ui/Status.jsx';
import { EmptyVehiclesArt } from '../components/ui/Illustrations.jsx';

const EMPTY_FORM = { name: '', plate: '', capacity: '', notes: '', trackerId: '' };

export default function AdminVehicles() {
  const { premium } = useCompany();
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function loadVehicles() {
    setLoading(true);
    try {
      const { data } = await api.get('/vehicles');
      setVehicles(data);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { loadVehicles(); }, []);

  function openAdd() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError('');
    setShowForm(true);
  }
  function openEdit(v) {
    setEditingId(v.id);
    setForm({
      name: v.name, plate: v.plate, capacity: v.capacity || '', notes: v.notes || '', trackerId: v.trackerId || '',
    });
    setError('');
    setShowForm(true);
  }
  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.plate.trim()) {
      setError('Nazwa i numer rejestracyjny są wymagane');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (editingId) {
        const { data } = await api.put(`/vehicles/${editingId}`, form);
        setVehicles((p) => p.map((v) => (v.id === editingId ? data : v)));
      } else {
        const { data } = await api.post('/vehicles', form);
        setVehicles((p) => [...p, data].sort((a, b) => a.name.localeCompare(b.name, 'pl')));
      }
      closeForm();
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się zapisać pojazdu');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(v) {
    if (!window.confirm(`Usunąć pojazd „${v.name}" (${v.plate})?`)) return;
    setError('');
    try {
      await api.delete(`/vehicles/${v.id}`);
      setVehicles((p) => p.filter((x) => x.id !== v.id));
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się usunąć pojazdu');
    }
  }

  const word = vehicles.length === 1 ? 'pojazd' : vehicles.length < 5 && vehicles.length > 0 ? 'pojazdy' : 'pojazdów';

  return (
    <div className="mx-auto max-w-6xl px-4 pb-8 pt-5 sm:px-6 lg:pt-7">
      <PageHeader
        title="Pojazdy"
        subtitle={loading ? 'Ładowanie…' : `Flota firmy: ${vehicles.length} ${word}`}
        actions={
          <button onClick={openAdd} className="btn btn-primary">
            <Plus size={17} strokeWidth={2.6} /> Dodaj pojazd
          </button>
        }
      />

      {error && !showForm && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* Formularz dodawania/edycji */}
      {showForm && (
        <form onSubmit={handleSubmit} className="card mb-5 overflow-hidden">
          <div className="flex items-center justify-between bg-ink px-4 py-3 text-surface">
            <h2 className="font-extrabold">{editingId ? 'Edytuj pojazd' : 'Nowy pojazd'}</h2>
            <button type="button" onClick={closeForm} className="grid h-8 w-8 place-items-center rounded-md hover:bg-surface/15" aria-label="Zamknij formularz">
              <X size={17} />
            </button>
          </div>
          <div className="space-y-4 p-4 sm:p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="ve-name">Nazwa *</label>
                <input
                  id="ve-name" className="input" value={form.name} autoFocus
                  placeholder="np. Renault Master"
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div>
                <label className="label" htmlFor="ve-plate">Nr rejestracyjny *</label>
                <input
                  id="ve-plate" className="input font-mono uppercase tracking-widest" value={form.plate}
                  placeholder="np. WA 12345"
                  onChange={(e) => setForm((f) => ({ ...f, plate: e.target.value }))}
                />
              </div>
              <div>
                <label className="label" htmlFor="ve-cap">Ładowność / pojemność</label>
                <input
                  id="ve-cap" className="input" value={form.capacity}
                  placeholder="np. 1200 kg / 12 m³"
                  onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))}
                />
              </div>
              <div>
                <label className="label" htmlFor="ve-notes">Notatki</label>
                <input
                  id="ve-notes" className="input" value={form.notes}
                  placeholder="np. przegląd do 10.2026"
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="label flex items-center gap-2" htmlFor="ve-tracker">
                  ID lokalizatora GPS (IMEI) {!premium && <PremiumBadge />}
                </label>
                <input
                  id="ve-tracker" className="input font-mono" value={form.trackerId}
                  placeholder="np. 356307042441013 — zostaw puste, jeśli auto nie ma lokalizatora"
                  inputMode="numeric"
                  onChange={(e) => setForm((f) => ({ ...f, trackerId: e.target.value }))}
                />
                <p className="mt-1 text-xs text-slate-500">
                  Dzięki temu pozycja z urządzenia w aucie trafia do tego pojazdu i widać ją na mapie floty.
                </p>
              </div>
            </div>
            {error && <p role="alert" className="text-sm font-semibold text-red-600">{error}</p>}
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button type="button" onClick={closeForm} className="btn btn-secondary">Anuluj</button>
              <button type="submit" disabled={saving} className="btn btn-primary">
                {saving && <Loader2 size={16} className="animate-spin" />}
                {editingId ? 'Zapisz zmiany' : 'Dodaj pojazd'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Lista pojazdów */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => <div key={i} className="skeleton h-36" />)}
        </div>
      ) : vehicles.length === 0 ? (
        <div className="card">
          <EmptyState
            art={EmptyVehiclesArt}
            title="Brak pojazdów we flocie"
            text="Dodaj pierwszy pojazd, aby przypisywać go do tras i kierowców."
            action={
              <button onClick={openAdd} className="btn btn-primary">
                <Plus size={17} strokeWidth={2.6} /> Dodaj pojazd
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {vehicles.map((v) => (
            <article key={v.id} className="card card-hover flex flex-col gap-3 p-4">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-extrabold text-ink">{v.name}</p>
                  <div className="mt-2"><Plate value={v.plate} /></div>
                </div>
                <div className="-mr-1.5 flex shrink-0">
                  <button onClick={() => openEdit(v)} title="Edytuj" aria-label={`Edytuj pojazd ${v.name}`} className="btn btn-ghost btn-icon btn-sm">
                    <Pencil size={16} />
                  </button>
                  <button onClick={() => handleDelete(v)} title="Usuń" aria-label={`Usuń pojazd ${v.name}`} className="btn btn-ghost btn-icon btn-sm hover:text-danger">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              {(v.capacity || v.notes || v.trackerId) && (
                <dl className="space-y-1.5 border-t border-slate-200 pt-3 text-[13px] text-slate-600">
                  {v.capacity && (
                    <div className="flex items-center gap-2"><Weight size={14} className="shrink-0 text-slate-400" /><dd>{v.capacity}</dd></div>
                  )}
                  {v.trackerId && (
                    <div className="flex items-center gap-2">
                      <Satellite size={14} className="shrink-0 text-slate-400" />
                      <dd className="min-w-0">
                        <span className="font-mono text-xs">{v.trackerId}</span>
                        <span className="ml-2 text-xs text-slate-500">
                          {v.lastSignalAt ? `sygnał: ${relativeTime(v.lastSignalAt)}` : 'brak sygnału'}
                        </span>
                      </dd>
                    </div>
                  )}
                  {v.notes && (
                    <div className="flex items-start gap-2"><StickyNote size={14} className="mt-0.5 shrink-0 text-slate-400" /><dd className="line-clamp-2">{v.notes}</dd></div>
                  )}
                </dl>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
