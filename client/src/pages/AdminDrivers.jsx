import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, X, Loader2, Phone, Mail, CreditCard, Truck } from 'lucide-react';
import { api } from '../lib/api.js';
import PageHeader from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Plate from '../components/ui/Plate.jsx';
import { EmptyDriversArt } from '../components/ui/Illustrations.jsx';

const EMPTY_FORM = {
  fullName: '',
  email: '',
  password: '',
  phone: '',
  licenseNumber: '',
  defaultVehicleId: '',
  active: true,
};

export default function AdminDrivers() {
  const [drivers, setDrivers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function loadDrivers() {
    setLoading(true);
    try {
      const [dr, ve] = await Promise.all([api.get('/drivers'), api.get('/vehicles')]);
      setDrivers(dr.data);
      setVehicles(ve.data);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    loadDrivers();
  }, []);

  function openAdd() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError('');
    setShowForm(true);
  }
  function openEdit(d) {
    setEditingId(d.id);
    setForm({
      fullName: d.fullName || '',
      email: d.email || '',
      password: '', // przy edycji hasło puste = bez zmiany
      phone: d.phone || '',
      licenseNumber: d.licenseNumber || '',
      defaultVehicleId: d.defaultVehicleId || '',
      active: d.active !== false,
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
    if (!form.fullName.trim() || !form.email.trim()) {
      setError('Imię/nazwisko i email są wymagane');
      return;
    }
    if (!editingId && (!form.password || form.password.length < 6)) {
      setError('Hasło (min. 6 znaków) jest wymagane dla nowego kierowcy');
      return;
    }
    if (form.password && form.password.length < 6) {
      setError('Hasło musi mieć min. 6 znaków');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const body = {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone,
        licenseNumber: form.licenseNumber,
        defaultVehicleId: form.defaultVehicleId || null,
        active: form.active,
      };
      if (form.password) body.password = form.password;

      if (editingId) {
        const { data } = await api.put(`/drivers/${editingId}`, body);
        setDrivers((p) => p.map((d) => (d.id === editingId ? data : d)));
      } else {
        const { data } = await api.post('/drivers', body);
        setDrivers((p) => [...p, data].sort((a, b) => a.fullName.localeCompare(b.fullName, 'pl')));
      }
      closeForm();
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się zapisać kierowcy');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(d) {
    if (!window.confirm(`Usunąć kierowcę „${d.fullName}"?`)) return;
    setError('');
    try {
      await api.delete(`/drivers/${d.id}`);
      setDrivers((p) => p.filter((x) => x.id !== d.id));
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się usunąć kierowcy');
    }
  }

  const vehicleById = Object.fromEntries(vehicles.map((v) => [v.id, v]));

  return (
    <div className="mx-auto max-w-6xl px-4 pb-8 pt-5 sm:px-6 lg:pt-7">
      <PageHeader
        title="Kierowcy"
        subtitle={
          <>
            Konta kierowców. Logują się w panelu pod <code className="inline-code">/driver/login</code>
          </>
        }
        actions={
          <button onClick={openAdd} className="btn btn-primary">
            <Plus size={17} strokeWidth={2.6} /> Dodaj kierowcę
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
            <h2 className="font-extrabold">{editingId ? 'Edytuj kierowcę' : 'Nowy kierowca'}</h2>
            <button type="button" onClick={closeForm} className="grid h-8 w-8 place-items-center rounded-md hover:bg-surface/15" aria-label="Zamknij formularz">
              <X size={17} />
            </button>
          </div>
          <div className="space-y-4 p-4 sm:p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="dr-name">Imię i nazwisko *</label>
                <input
                  id="dr-name" className="input" value={form.fullName} autoFocus
                  placeholder="np. Jan Kowalski"
                  onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                />
              </div>
              <div>
                <label className="label" htmlFor="dr-email">Email (login) *</label>
                <input
                  id="dr-email" type="email" className="input" value={form.email}
                  placeholder="jan.kowalski@firma.pl"
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                />
              </div>
              <div>
                <label className="label" htmlFor="dr-pass">
                  Hasło {editingId ? '(puste = bez zmiany)' : '* (min. 6 znaków)'}
                </label>
                <input
                  id="dr-pass" type="text" className="input" value={form.password}
                  placeholder={editingId ? '••••••' : 'min. 6 znaków'}
                  autoComplete="new-password"
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                />
              </div>
              <div>
                <label className="label" htmlFor="dr-phone">Telefon</label>
                <input
                  id="dr-phone" className="input" value={form.phone}
                  placeholder="np. +48 600 100 200"
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                />
              </div>
              <div>
                <label className="label" htmlFor="dr-license">Nr prawa jazdy</label>
                <input
                  id="dr-license" className="input" value={form.licenseNumber}
                  placeholder="np. 1234/2020/5678"
                  onChange={(e) => setForm((f) => ({ ...f, licenseNumber: e.target.value }))}
                />
              </div>
              <div>
                <label className="label" htmlFor="dr-vehicle">Domyślny pojazd</label>
                <select
                  id="dr-vehicle" className="input" value={form.defaultVehicleId}
                  onChange={(e) => setForm((f) => ({ ...f, defaultVehicleId: e.target.value }))}
                >
                  <option value="">— brak —</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>{v.name} ({v.plate})</option>
                  ))}
                </select>
              </div>
            </div>
            <label className="flex w-fit cursor-pointer items-center gap-2.5 text-sm font-bold text-ink">
              <input
                type="checkbox" checked={form.active}
                onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
              />
              Konto aktywne
            </label>
            {error && <p role="alert" className="text-sm font-semibold text-red-600">{error}</p>}
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button type="button" onClick={closeForm} className="btn btn-secondary">Anuluj</button>
              <button type="submit" disabled={saving} className="btn btn-primary">
                {saving && <Loader2 size={16} className="animate-spin" />}
                {editingId ? 'Zapisz zmiany' : 'Dodaj kierowcę'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Lista kierowców */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => <div key={i} className="skeleton h-36" />)}
        </div>
      ) : drivers.length === 0 ? (
        <div className="card">
          <EmptyState
            art={EmptyDriversArt}
            title="Brak kierowców"
            text="Dodaj kierowcę, aby przypisywać go do tras i śledzić jego pozycję GPS."
            action={
              <button onClick={openAdd} className="btn btn-primary">
                <Plus size={17} strokeWidth={2.6} /> Dodaj kierowcę
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {drivers.map((d) => {
            const inactive = d.active === false;
            const vehicle = vehicleById[d.defaultVehicleId];
            return (
              <article key={d.id} className={`card card-hover flex flex-col gap-3 p-4 ${inactive ? 'opacity-70' : ''}`}>
                <div className="flex items-start gap-3">
                  <span
                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-[#121212] text-lg font-extrabold ${
                      inactive ? 'bg-slate-200 text-slate-500' : 'bg-signal text-[#121212]'
                    }`}
                    aria-hidden="true"
                  >
                    {(d.fullName || '?').charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-extrabold text-ink">{d.fullName}</p>
                    {inactive ? (
                      <span className="stamp stamp-void mt-1">Nieaktywny</span>
                    ) : (
                      <p className="text-xs font-bold text-slate-500">Aktywny</p>
                    )}
                  </div>
                  <div className="-mr-1.5 flex shrink-0">
                    <button onClick={() => openEdit(d)} title="Edytuj" aria-label={`Edytuj kierowcę ${d.fullName}`} className="btn btn-ghost btn-icon btn-sm">
                      <Pencil size={16} />
                    </button>
                    <button onClick={() => handleDelete(d)} title="Usuń" aria-label={`Usuń kierowcę ${d.fullName}`} className="btn btn-ghost btn-icon btn-sm hover:text-danger">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                <dl className="space-y-1.5 text-[13px] text-slate-600">
                  <div className="flex items-center gap-2"><Mail size={14} className="shrink-0 text-slate-400" /><dd className="truncate">{d.email}</dd></div>
                  {d.phone && (
                    <div className="flex items-center gap-2">
                      <Phone size={14} className="shrink-0 text-slate-400" />
                      <dd><a href={`tel:${d.phone.replace(/\s/g, '')}`} className="link font-bold tabular-nums">{d.phone}</a></dd>
                    </div>
                  )}
                  {d.licenseNumber && (
                    <div className="flex items-center gap-2"><CreditCard size={14} className="shrink-0 text-slate-400" /><dd className="tabular-nums">{d.licenseNumber}</dd></div>
                  )}
                  {vehicle && (
                    <div className="flex items-center gap-2">
                      <Truck size={14} className="shrink-0 text-slate-400" />
                      <dd className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="truncate">{vehicle.name}</span> <Plate value={vehicle.plate} />
                      </dd>
                    </div>
                  )}
                </dl>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
