import { useEffect, useState } from 'react';
import { UserRound, Plus, Pencil, Trash2, X, Loader2, Phone, Mail, KeyRound } from 'lucide-react';
import { api } from '../lib/api.js';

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

  return (
    <div className="max-w-5xl mx-auto p-4 space-y-4">
      {/* Nagłówek */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <span className="grid place-items-center w-10 h-10 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-glow">
            <UserRound size={20} />
          </span>
          <div>
            <h1 className="text-2xl font-bold leading-tight">Kierowcy</h1>
            <p className="text-sm text-slate-500">
              Konta kierowców — logują się w panelu pod <code className="text-xs">/driver/login</code>
            </p>
          </div>
        </div>
        <button onClick={openAdd} className="btn btn-primary">
          <Plus size={16} /> Dodaj kierowcę
        </button>
      </div>

      {error && !showForm && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
      )}

      {/* Formularz dodawania/edycji */}
      {showForm && (
        <form onSubmit={handleSubmit} className="card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900">{editingId ? 'Edytuj kierowcę' : 'Nowy kierowca'}</h2>
            <button type="button" onClick={closeForm} className="btn btn-ghost p-1.5 text-slate-400">
              <X size={16} />
            </button>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="label">Imię i nazwisko *</label>
              <input className="input" value={form.fullName} autoFocus
                placeholder="np. Jan Kowalski"
                onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))} />
            </div>
            <div>
              <label className="label">Email (login) *</label>
              <input type="email" className="input" value={form.email}
                placeholder="jan.kowalski@firma.pl"
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
            </div>
            <div>
              <label className="label">
                Hasło {editingId ? '(puste = bez zmiany)' : '* (min. 6 znaków)'}
              </label>
              <input type="text" className="input" value={form.password}
                placeholder={editingId ? '••••••' : 'min. 6 znaków'}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
            </div>
            <div>
              <label className="label">Telefon</label>
              <input className="input" value={form.phone}
                placeholder="np. +48 600 100 200"
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
            </div>
            <div>
              <label className="label">Nr prawa jazdy</label>
              <input className="input" value={form.licenseNumber}
                placeholder="np. 1234/2020/5678"
                onChange={(e) => setForm((f) => ({ ...f, licenseNumber: e.target.value }))} />
            </div>
            <div>
              <label className="label">Domyślny pojazd</label>
              <select className="input" value={form.defaultVehicleId}
                onChange={(e) => setForm((f) => ({ ...f, defaultVehicleId: e.target.value }))}>
                <option value="">— brak —</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>{v.name} ({v.plate})</option>
                ))}
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={form.active}
              onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))} />
            Konto aktywne
          </label>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={closeForm} className="btn btn-secondary">Anuluj</button>
            <button type="submit" disabled={saving} className="btn btn-primary">
              {saving && <Loader2 size={15} className="animate-spin" />}
              {editingId ? 'Zapisz zmiany' : 'Dodaj kierowcę'}
            </button>
          </div>
        </form>
      )}

      {/* Lista kierowców */}
      {loading ? (
        <p className="text-sm text-slate-500 py-8 text-center">Ładowanie…</p>
      ) : drivers.length === 0 ? (
        <div className="card p-10 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-brand-50 text-brand-400 flex items-center justify-center mb-3">
            <UserRound size={24} />
          </div>
          <p className="font-semibold text-slate-700">Brak kierowców</p>
          <p className="text-sm text-slate-500 mt-1">
            Dodaj kierowcę, aby przypisywać go do tras i śledzić GPS.
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {drivers.map((d) => (
            <div key={d.id} className="card p-4 flex flex-col gap-2 hover:shadow-lg transition-shadow">
              <div className="flex items-start gap-3">
                <span className={`grid place-items-center w-9 h-9 rounded-xl shrink-0 ${d.active === false ? 'bg-slate-100 text-slate-400' : 'bg-brand-50 text-brand-600'}`}>
                  <UserRound size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-slate-900 truncate">{d.fullName}</p>
                  {d.active === false && (
                    <span className="inline-block mt-0.5 px-2 py-0.5 rounded-md bg-red-50 border border-red-200 text-xs text-red-600">
                      nieaktywny
                    </span>
                  )}
                </div>
                <div className="flex gap-1 shrink-0">
                  <button onClick={() => openEdit(d)} title="Edytuj"
                    className="btn btn-ghost p-1.5 text-slate-400 hover:text-brand-600">
                    <Pencil size={15} />
                  </button>
                  <button onClick={() => handleDelete(d)} title="Usuń"
                    className="btn btn-ghost p-1.5 text-slate-400 hover:text-red-600">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
              <div className="text-xs text-slate-500 space-y-0.5 pl-12">
                <p className="inline-flex items-center gap-1 truncate"><Mail size={11} /> {d.email}</p>
                {d.phone && <p className="inline-flex items-center gap-1"><Phone size={11} /> {d.phone}</p>}
                {d.licenseNumber && (
                  <p className="inline-flex items-center gap-1"><KeyRound size={11} /> {d.licenseNumber}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
