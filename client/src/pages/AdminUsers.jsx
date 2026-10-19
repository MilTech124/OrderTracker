import { useEffect, useState } from 'react';
import { Plus, Trash2, X, Loader2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { plural } from '../lib/pl.js';
import { useAuth } from '../context/AuthContext.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { EmptyDriversArt } from '../components/ui/Illustrations.jsx';

const EMPTY_FORM = { email: '', password: '', fullName: '' };
const ROLE_LABEL = { superadmin: 'Super Admin', admin: 'Admin', user: 'Użytkownik' };

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function loadUsers() {
    setLoading(true);
    try {
      const { data } = await api.get('/users');
      setUsers(data);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { loadUsers(); }, []);

  function openAdd() {
    setForm(EMPTY_FORM);
    setError('');
    setShowForm(true);
  }
  function closeForm() {
    setShowForm(false);
    setForm(EMPTY_FORM);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.email.trim() || !form.password) {
      setError('Email i hasło są wymagane');
      return;
    }
    if (form.password.length < 6) {
      setError('Hasło musi mieć min. 6 znaków');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/users', form);
      setUsers((p) => [data, ...p]);
      closeForm();
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się dodać użytkownika');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(u) {
    if (!window.confirm(`Usunąć użytkownika ${u.email}?`)) return;
    setError('');
    try {
      await api.delete(`/users/${u.id}`);
      setUsers((p) => p.filter((x) => x.id !== u.id));
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się usunąć użytkownika');
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-8 pt-5 sm:px-6 lg:pt-7">
      <PageHeader
        title="Użytkownicy"
        subtitle={loading ? 'Ładowanie…' : `${users.length} ${plural(users.length, 'użytkownik', 'użytkownicy', 'użytkowników')} w firmie`}
        actions={
          <button onClick={openAdd} className="btn btn-primary">
            <Plus size={17} strokeWidth={2.6} /> Dodaj użytkownika
          </button>
        }
      />

      {error && !showForm && (
        <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* Formularz dodawania */}
      {showForm && (
        <form onSubmit={handleSubmit} className="card mb-5 overflow-hidden">
          <div className="flex items-center justify-between bg-ink px-4 py-3 text-surface">
            <h2 className="font-extrabold">Nowy użytkownik</h2>
            <button type="button" onClick={closeForm} className="grid h-8 w-8 place-items-center rounded-md hover:bg-surface/15" aria-label="Zamknij formularz">
              <X size={17} />
            </button>
          </div>
          <div className="space-y-4 p-4 sm:p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="us-email">Email *</label>
                <input
                  id="us-email" type="email" className="input" value={form.email} autoFocus
                  placeholder="jan.kowalski@firma.pl"
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                />
              </div>
              <div>
                <label className="label" htmlFor="us-name">Imię i nazwisko</label>
                <input
                  id="us-name" className="input" value={form.fullName}
                  placeholder="Jan Kowalski"
                  onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))}
                />
              </div>
              <div>
                <label className="label" htmlFor="us-pass">Hasło *</label>
                <input
                  id="us-pass" type="password" className="input" value={form.password}
                  placeholder="min. 6 znaków" autoComplete="new-password"
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                />
              </div>
            </div>
            <p className="text-xs text-slate-500">Nowy użytkownik zostanie dodany do Twojej firmy z rolą „user”.</p>
            {error && <p role="alert" className="text-sm font-semibold text-red-600">{error}</p>}
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button type="button" onClick={closeForm} className="btn btn-secondary">Anuluj</button>
              <button type="submit" disabled={saving} className="btn btn-primary">
                {saving && <Loader2 size={16} className="animate-spin" />}
                Dodaj użytkownika
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Lista użytkowników */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="space-y-px p-3" aria-busy="true">
            {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-12 w-full" />)}
          </div>
        ) : users.length === 0 ? (
          <EmptyState art={EmptyDriversArt} title="Brak użytkowników" text="Dodaj pierwszego użytkownika firmy." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="bg-rail text-left text-white">
                  <th className="col-head px-4 py-2.5 font-extrabold">Użytkownik</th>
                  <th className="col-head px-4 py-2.5 font-extrabold">Rola</th>
                  <th className="col-head px-4 py-2.5 font-extrabold">Założone</th>
                  <th className="w-12 px-4 py-2.5"><span className="sr-only">Akcje</span></th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-slate-200 last:border-b-0 hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-[#121212] bg-signal text-sm font-extrabold text-[#121212]" aria-hidden="true">
                          {(u.fullName || u.email).charAt(0).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-bold text-ink">{u.fullName || '—'}</p>
                          <p className="truncate text-xs text-slate-500">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`badge badge-plain ${u.role === 'admin' || u.role === 'superadmin' ? 'border-ink bg-signal text-[#121212]' : ''}`}>
                        {ROLE_LABEL[u.role] || u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-500">{new Date(u.createdAt).toLocaleDateString('pl-PL')}</td>
                    <td className="px-4 py-3">
                      {u.role === 'user' && u.id !== me?.id && (
                        <button
                          onClick={() => handleDelete(u)}
                          title="Usuń"
                          aria-label={`Usuń użytkownika ${u.email}`}
                          className="btn btn-ghost btn-icon btn-sm hover:text-danger"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
