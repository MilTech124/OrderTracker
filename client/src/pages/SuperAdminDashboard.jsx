import { useEffect, useState } from 'react';
import {
  Building2, Users, Plus, Pencil, Trash2, Check, X, Loader2, ShieldCheck, User, Shield,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { plural } from '../lib/pl.js';
import PageHeader from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { PremiumBadge } from '../components/ui/Status.jsx';
import { EmptyDriversArt, EmptyVehiclesArt } from '../components/ui/Illustrations.jsx';

const ROLE_LABEL = { superadmin: 'Super Admin', admin: 'Admin', user: 'Użytkownik' };
const ROLE_ICON = {
  superadmin: <ShieldCheck size={12} />,
  admin: <Shield size={12} />,
  user: <User size={12} />,
};

// ── Edycja nazwy w miejscu ────────────────────────────────────────────────────
function InlineInput({ value, onSave, placeholder }) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(value);

  function save() {
    if (val.trim() && val.trim() !== value) onSave(val.trim());
    setEditing(false);
  }

  if (!editing) {
    return (
      <button
        type="button"
        className="group flex items-center gap-1.5 text-left font-extrabold text-ink hover:underline hover:decoration-signal hover:decoration-2 hover:underline-offset-4"
        onClick={() => { setVal(value); setEditing(true); }}
        title="Kliknij, aby zmienić nazwę"
      >
        {value}
        <Pencil size={12} className="text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
      </button>
    );
  }
  return (
    <span className="flex items-center gap-1">
      <input
        autoFocus
        className="input h-9 min-h-0 w-48 py-1"
        value={val}
        placeholder={placeholder}
        aria-label="Nazwa firmy"
        onChange={(e) => setVal(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setEditing(false); }}
      />
      <button onClick={save} className="btn btn-ghost btn-icon btn-sm text-green-600" aria-label="Zapisz nazwę"><Check size={16} /></button>
      <button onClick={() => setEditing(false)} className="btn btn-ghost btn-icon btn-sm" aria-label="Anuluj"><X size={16} /></button>
    </span>
  );
}

export default function SuperAdminDashboard() {
  const [tab, setTab] = useState('companies');
  const [companies, setCompanies] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // ── Firmy ─────────────────────────────────────────────────────────────────
  const [newCompany, setNewCompany] = useState('');
  const [addingCompany, setAddingCompany] = useState(false);

  async function loadCompanies() {
    setLoading(true);
    try { setCompanies((await api.get('/companies')).data); }
    catch (e) { setError(e.response?.data?.error || e.message); }
    finally { setLoading(false); }
  }

  async function addCompany() {
    if (!newCompany.trim()) return;
    try {
      const { data } = await api.post('/companies', { name: newCompany.trim() });
      setCompanies([...companies, data]);
      setNewCompany('');
      setAddingCompany(false);
    } catch (e) { setError(e.response?.data?.error || e.message); }
  }

  async function renameCompany(id, name) {
    try {
      const { data } = await api.put(`/companies/${id}`, { name });
      setCompanies(companies.map((c) => c.id === id ? { ...c, name: data.name } : c));
    } catch (e) { setError(e.response?.data?.error || e.message); }
  }

  async function deleteCompany(c) {
    if (!confirm(`Usunąć firmę „${c.name}"?\n\nUżytkownicy i zamówienia tej firmy zostaną odłączone (nie usunięte).`)) return;
    try {
      await api.delete(`/companies/${c.id}`);
      setCompanies(companies.filter((x) => x.id !== c.id));
      loadUsers(); // odśwież userów (companyName może się zmienić)
    } catch (e) { setError(e.response?.data?.error || e.message); }
  }

  // Przełącznik planu firmy (basic <-> premium). Brak płatności — ręczna zmiana.
  async function togglePlan(c) {
    const next = c.plan === 'premium' ? 'basic' : 'premium';
    try {
      const { data } = await api.patch(`/companies/${c.id}/plan`, { plan: next });
      setCompanies(companies.map((x) => (x.id === c.id ? { ...x, plan: data.plan } : x)));
    } catch (e) {
      setError(e.response?.data?.error || e.message);
    }
  }

  // ── Użytkownicy ───────────────────────────────────────────────────────────
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUser, setNewUser] = useState({ email: '', password: '', fullName: '', role: 'user', companyId: '' });
  const [editUserId, setEditUserId] = useState(null);
  const [editUser, setEditUser] = useState({});
  const [savingUser, setSavingUser] = useState(false);

  async function loadUsers() {
    try { setUsers((await api.get('/users')).data); }
    catch (e) { setError(e.response?.data?.error || e.message); }
  }

  async function addUser() {
    setSavingUser(true);
    try {
      const { data } = await api.post('/users', { ...newUser, companyId: newUser.companyId || null });
      setUsers([data, ...users]);
      setNewUser({ email: '', password: '', fullName: '', role: 'user', companyId: '' });
      setShowAddUser(false);
    } catch (e) { setError(e.response?.data?.error || e.message); }
    finally { setSavingUser(false); }
  }

  function startEditUser(u) {
    setEditUserId(u.id);
    setEditUser({ fullName: u.fullName, role: u.role, companyId: u.companyId || '' });
  }

  async function saveEditUser(id) {
    setSavingUser(true);
    try {
      const { data } = await api.put(`/users/${id}`, {
        fullName: editUser.fullName,
        role: editUser.role,
        companyId: editUser.companyId || null,
        ...(editUser.password ? { password: editUser.password } : {}),
      });
      setUsers(users.map((u) => u.id === id ? { ...data, companyName: companies.find((c) => c.id === data.companyId)?.name || null } : u));
      setEditUserId(null);
    } catch (e) { setError(e.response?.data?.error || e.message); }
    finally { setSavingUser(false); }
  }

  async function deleteUser(u) {
    if (!confirm(`Usunąć użytkownika „${u.fullName || u.email}"?`)) return;
    try {
      await api.delete(`/users/${u.id}`);
      setUsers(users.filter((x) => x.id !== u.id));
    } catch (e) { setError(e.response?.data?.error || e.message); }
  }

  useEffect(() => {
    loadCompanies();
    loadUsers();
  }, []);

  const orderTotal = companies.reduce((s, c) => s + (c.orderCount || 0), 0);

  const tabs = [
    { id: 'companies', label: 'Firmy', count: companies.length, Icon: Building2 },
    { id: 'users', label: 'Użytkownicy', count: users.length, Icon: Users },
  ];

  const userWord = (n) => plural(n, 'użytkownik', 'użytkownicy', 'użytkowników');

  return (
    <div className="mx-auto max-w-5xl px-4 pb-10 pt-5 sm:px-6 lg:pt-7">
      <PageHeader
        title="Panel Super Admina"
        subtitle={`${companies.length} firm · ${users.length} użytkowników · ${orderTotal} zamówień łącznie`}
      />

      {error && (
        <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700">
          {error}
          <button onClick={() => setError('')} aria-label="Zamknij komunikat"><X size={16} /></button>
        </div>
      )}

      {/* Zakładki */}
      <div role="tablist" className="mb-5 flex gap-2">
        {tabs.map(({ id, label, count, Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`inline-flex h-11 items-center gap-2 rounded-lg border-2 px-4 text-sm font-bold transition-colors ${
              tab === id
                ? 'border-ink bg-ink text-surface'
                : 'border-slate-200 bg-surface text-slate-700 hover:border-slate-400'
            }`}
          >
            <Icon size={16} /> {label} <span className="num num-sm opacity-80">{count}</span>
          </button>
        ))}
      </div>

      {/* ── FIRMY ── */}
      {tab === 'companies' && (
        <section className="card overflow-hidden">
          <header className="flex items-center justify-between gap-3 border-b-[3px] border-ink px-4 py-3 sm:px-5">
            <h2 className="text-base font-extrabold">Firmy</h2>
            <button onClick={() => setAddingCompany((v) => !v)} className="btn btn-primary btn-sm">
              <Plus size={16} strokeWidth={2.6} /> Dodaj firmę
            </button>
          </header>

          {addingCompany && (
            <div className="flex gap-2 border-b border-slate-200 bg-slate-50 p-3 sm:px-5">
              <input
                autoFocus
                className="input flex-1"
                placeholder="Nazwa firmy"
                aria-label="Nazwa nowej firmy"
                value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') addCompany(); if (e.key === 'Escape') setAddingCompany(false); }}
              />
              <button onClick={addCompany} className="btn btn-dark">Dodaj</button>
              <button onClick={() => setAddingCompany(false)} className="btn btn-secondary btn-icon" aria-label="Anuluj"><X size={16} /></button>
            </div>
          )}

          {loading ? (
            <div className="space-y-px p-3" aria-busy="true">
              {[0, 1, 2].map((i) => <div key={i} className="skeleton h-14 w-full" />)}
            </div>
          ) : companies.length === 0 ? (
            <EmptyState art={EmptyVehiclesArt} title="Brak firm" text="Dodaj pierwszą firmę, aby przypisać do niej użytkowników." />
          ) : (
            <ul>
              {companies.map((c) => {
                const isPremium = c.plan === 'premium';
                return (
                  <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-slate-200 px-4 py-3 last:border-b-0 sm:px-5">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600">
                      <Building2 size={19} />
                    </span>
                    <div className="min-w-0 flex-1 basis-48">
                      <div className="flex flex-wrap items-center gap-2">
                        <InlineInput value={c.name} placeholder="Nazwa firmy" onSave={(name) => renameCompany(c.id, name)} />
                        {isPremium ? <PremiumBadge /> : <span className="badge badge-plain">Podstawowy</span>}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <span className="tabular-nums">{c.userCount}</span> {userWord(c.userCount)} · <span className="tabular-nums">{c.orderCount}</span> zamówień
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => togglePlan(c)}
                        className={`btn btn-sm ${isPremium ? 'btn-secondary' : 'btn-primary'}`}
                        title={isPremium ? 'Przełącz na plan podstawowy' : 'Aktywuj plan Premium'}
                      >
                        {isPremium ? 'Wyłącz Premium' : 'Aktywuj Premium'}
                      </button>
                      <button
                        onClick={() => deleteCompany(c)}
                        className="btn btn-ghost btn-icon btn-sm hover:text-danger"
                        aria-label={`Usuń firmę ${c.name}`}
                        title="Usuń firmę"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* ── UŻYTKOWNICY ── */}
      {tab === 'users' && (
        <section className="card overflow-hidden">
          <header className="flex items-center justify-between gap-3 border-b-[3px] border-ink px-4 py-3 sm:px-5">
            <h2 className="text-base font-extrabold">Użytkownicy</h2>
            <button onClick={() => setShowAddUser((v) => !v)} className="btn btn-primary btn-sm">
              <Plus size={16} strokeWidth={2.6} /> Dodaj użytkownika
            </button>
          </header>

          {/* Formularz dodawania */}
          {showAddUser && (
            <div className="space-y-3 border-b border-slate-200 bg-slate-50 p-4 sm:px-5">
              <h3 className="text-sm font-extrabold">Nowy użytkownik</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="sa-email">Email *</label>
                  <input id="sa-email" className="input" type="email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} />
                </div>
                <div>
                  <label className="label" htmlFor="sa-pass">Hasło * (min. 6 znaków)</label>
                  <input id="sa-pass" className="input" type="password" autoComplete="new-password" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} />
                </div>
                <div>
                  <label className="label" htmlFor="sa-name">Imię i nazwisko</label>
                  <input id="sa-name" className="input" value={newUser.fullName} onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })} />
                </div>
                <div>
                  <label className="label" htmlFor="sa-role">Rola</label>
                  <select id="sa-role" className="input" value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}>
                    <option value="user">Użytkownik</option>
                    <option value="admin">Admin</option>
                    <option value="superadmin">Super Admin</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="sa-company">Firma</label>
                  <select id="sa-company" className="input" value={newUser.companyId} onChange={(e) => setNewUser({ ...newUser, companyId: e.target.value })}>
                    <option value="">— bez firmy —</option>
                    {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={addUser} disabled={savingUser} className="btn btn-primary">
                  {savingUser && <Loader2 size={15} className="animate-spin" />} Dodaj
                </button>
                <button onClick={() => setShowAddUser(false)} className="btn btn-secondary"><X size={15} /> Anuluj</button>
              </div>
            </div>
          )}

          {/* Lista użytkowników */}
          {users.length === 0 ? (
            <EmptyState art={EmptyDriversArt} title="Brak użytkowników" text="Dodaj pierwszego użytkownika i przypisz go do firmy." />
          ) : (
            <ul>
              {users.map((u) => (
                <li key={u.id} className="border-b border-slate-200 px-4 py-3 last:border-b-0 sm:px-5">
                  {editUserId === u.id ? (
                    /* Tryb edycji */
                    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="label">Imię i nazwisko</label>
                          <input className="input" value={editUser.fullName} onChange={(e) => setEditUser({ ...editUser, fullName: e.target.value })} />
                        </div>
                        <div>
                          <label className="label">Nowe hasło (opcjonalne)</label>
                          <input className="input" type="password" autoComplete="new-password" placeholder="Zostaw puste, aby nie zmieniać" value={editUser.password || ''} onChange={(e) => setEditUser({ ...editUser, password: e.target.value })} />
                        </div>
                        <div>
                          <label className="label">Rola</label>
                          <select className="input" value={editUser.role} onChange={(e) => setEditUser({ ...editUser, role: e.target.value })}>
                            <option value="user">Użytkownik</option>
                            <option value="admin">Admin</option>
                            <option value="superadmin">Super Admin</option>
                          </select>
                        </div>
                        <div>
                          <label className="label">Firma</label>
                          <select className="input" value={editUser.companyId} onChange={(e) => setEditUser({ ...editUser, companyId: e.target.value })}>
                            <option value="">— bez firmy —</option>
                            {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                          </select>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => saveEditUser(u.id)} disabled={savingUser} className="btn btn-primary">
                          {savingUser && <Loader2 size={15} className="animate-spin" />} Zapisz
                        </button>
                        <button onClick={() => setEditUserId(null)} className="btn btn-secondary"><X size={15} /> Anuluj</button>
                      </div>
                    </div>
                  ) : (
                    /* Tryb podglądu */
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-[#121212] bg-signal text-sm font-extrabold text-[#121212]" aria-hidden="true">
                        {(u.fullName || u.email).charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-extrabold text-ink">{u.fullName || '—'}</p>
                          <span className="badge badge-plain gap-1">
                            {ROLE_ICON[u.role]} {ROLE_LABEL[u.role]}
                          </span>
                        </div>
                        <p className="truncate text-xs text-slate-500">{u.email}</p>
                        <p className="flex items-center gap-1 text-xs text-slate-500">
                          <Building2 size={12} />
                          {u.companyName ? <span className="font-bold text-slate-700">{u.companyName}</span> : <span className="italic">bez firmy</span>}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5">
                        <button onClick={() => startEditUser(u)} className="btn btn-ghost btn-icon btn-sm" aria-label={`Edytuj ${u.email}`}>
                          <Pencil size={15} />
                        </button>
                        <button onClick={() => deleteUser(u)} className="btn btn-ghost btn-icon btn-sm hover:text-danger" aria-label={`Usuń ${u.email}`}>
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
