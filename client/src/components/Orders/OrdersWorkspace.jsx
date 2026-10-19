import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, List, Map as MapIcon, RefreshCw } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useSettings } from '../../context/SettingsContext.jsx';
import { getUrgencyLevel } from '../../lib/urgency.js';
import { isClosed, STATUS_LIST } from '../../lib/statusColors.js';
import { groupOrders } from '../../lib/orderGroups.js';
import PageHeader from '../ui/PageHeader.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import { Drawer } from '../ui/Modal.jsx';
import { EmptyOrdersArt, EmptySearchArt } from '../ui/Illustrations.jsx';
import OrdersMap from '../Map/OrdersMap.jsx';
import OrderForm from './OrderForm.jsx';
import OrderBoard from './OrderBoard.jsx';
import OrdersFilters from './OrdersFilters.jsx';
import ImportExport from './ImportExport.jsx';

function matches(o, q) {
  if (!q) return true;
  const hay = [o.title, o.firstName, o.lastName, o.city, o.address, o.postalCode, o.phone, o.details]
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase('pl-PL');
  return q.split(/\s+/).every((part) => hay.includes(part));
}

function BoardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Ładowanie zamówień">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="flex gap-3 border-b border-slate-200 px-4 py-3">
          <div className="skeleton h-[72px] w-[52px] shrink-0" />
          <div className="flex-1 space-y-2.5 py-1">
            <div className="skeleton h-4 w-2/3" />
            <div className="skeleton h-3.5 w-1/2" />
            <div className="skeleton h-3 w-3/4" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Wspólny widok zamówień: lista „jak tablica odjazdów" + mapa.
 * scope="all" — admin widzi zamówienia wszystkich użytkowników firmy; scope="mine" — tylko własne.
 */
export default function OrdersWorkspace({ scope = 'mine' }) {
  const isAll = scope === 'all';
  const { settings } = useSettings();

  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [urgency, setUrgency] = useState('');
  const [filterUser, setFilterUser] = useState('');
  const [filterDate, setFilterDate] = useState('');

  const [selectedId, setSelectedId] = useState(null);
  const [drawer, setDrawer] = useState(null); // null | { order: object | null }
  const [mobileTab, setMobileTab] = useState('list');

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const params = {};
      if (isAll) {
        if (filterUser) params.userId = filterUser;
        if (filterDate) params.date = filterDate;
      }
      const { data } = await api.get('/orders', { params });
      setOrders(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się pobrać zamówień');
    } finally {
      setLoading(false);
    }
  }, [isAll, filterUser, filterDate]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!isAll) return;
    api.get('/users').then((r) => setUsers(r.data)).catch(() => {});
  }, [isAll]);

  const userById = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);
  const ownerNameOf = useMemo(
    () => (isAll ? (o) => userById[o.userId]?.fullName || userById[o.userId]?.email || null : undefined),
    [isAll, userById],
  );

  // ── Filtrowanie: szukanie → pilność → status (liczniki liczone z poprzednich kroków) ──
  const query = search.trim().toLocaleLowerCase('pl-PL');
  const searched = useMemo(() => orders.filter((o) => matches(o, query)), [orders, query]);

  const levelOf = useCallback(
    (o) => (isClosed(o.status) ? null : getUrgencyLevel(o.deliveryDate, settings.urgency)),
    [settings.urgency],
  );

  const afterUrgency = useMemo(
    () => (urgency ? searched.filter((o) => levelOf(o) === urgency) : searched),
    [searched, urgency, levelOf],
  );
  const visible = useMemo(
    () => (status ? afterUrgency.filter((o) => o.status === status) : afterUrgency),
    [afterUrgency, status],
  );

  const statusCounts = useMemo(() => {
    const c = { all: afterUrgency.length };
    STATUS_LIST.forEach((s) => { c[s] = 0; });
    afterUrgency.forEach((o) => { if (c[o.status] !== undefined) c[o.status] += 1; });
    return c;
  }, [afterUrgency]);

  const urgencyCounts = useMemo(() => {
    const c = {};
    (status ? searched.filter((o) => o.status === status) : searched).forEach((o) => {
      const lvl = levelOf(o);
      if (lvl) c[lvl] = (c[lvl] || 0) + 1;
    });
    return c;
  }, [searched, status, levelOf]);

  const groups = useMemo(() => groupOrders(visible), [visible]);

  const activeFilters = [query, status, urgency, filterUser, filterDate].filter(Boolean).length;
  function clearFilters() {
    setSearch(''); setStatus(''); setUrgency(''); setFilterUser(''); setFilterDate('');
  }

  const openCount = useMemo(() => orders.filter((o) => !isClosed(o.status)).length, [orders]);

  // ── Akcje ──────────────────────────────────────────────────────────────────
  const handleDelete = useCallback(async (order) => {
    if (!window.confirm(`Usunąć zamówienie „${order.title}"?`)) return;
    setOrders((prev) => prev.filter((o) => o.id !== order.id));
    try {
      await api.delete(`/orders/${order.id}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się usunąć zamówienia');
      load(true);
    }
  }, [load]);

  const handleStatusChange = useCallback(async (order, next) => {
    setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status: next } : o)));
    try {
      await api.patch(`/orders/${order.id}/status`, { status: next });
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się zmienić statusu');
      load(true);
    }
  }, [load]);

  const handleSelect = useCallback((order) => {
    setSelectedId((prev) => (prev === order.id ? null : order.id));
  }, []);

  const handleEdit = useCallback((order) => setDrawer({ order }), []);

  const handleMarkerClick = useCallback((order) => {
    setSelectedId(order.id);
    document.getElementById(`order-${order.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, []);

  function handleSaved() {
    setDrawer(null);
    load(true);
  }

  const title = isAll ? 'Wszystkie zamówienia' : 'Moje zamówienia';
  const subtitle = loading
    ? 'Ładowanie…'
    : `${orders.length} ${orders.length === 1 ? 'zamówienie' : 'zamówień'} · ${openCount} do realizacji`;

  const boardBody = loading ? (
    <BoardSkeleton />
  ) : orders.length === 0 ? (
    <EmptyState
      art={EmptyOrdersArt}
      title="Brak zamówień"
      text="Dodaj pierwsze zamówienie albo zaimportuj je z pliku CSV. Pojawi się na tablicy i na mapie."
      action={
        <button className="btn btn-primary" onClick={() => setDrawer({ order: null })}>
          <Plus size={17} /> Dodaj zamówienie
        </button>
      }
    />
  ) : groups.length === 0 ? (
    <EmptyState
      art={EmptySearchArt}
      title="Nic nie pasuje do filtrów"
      text="Zmień wyszukiwanie albo wyczyść filtry, żeby zobaczyć wszystkie zamówienia."
      action={<button className="btn btn-secondary" onClick={clearFilters}>Wyczyść filtry</button>}
    />
  ) : (
    <OrderBoard
      groups={groups}
      urgency={settings.urgency}
      selectedId={selectedId}
      editingId={drawer?.order?.id || null}
      ownerNameOf={ownerNameOf}
      onSelect={handleSelect}
      onEdit={handleEdit}
      onDelete={handleDelete}
      onStatusChange={handleStatusChange}
    />
  );

  return (
    <div className="flex flex-col lg:h-dvh lg:overflow-hidden">
      <div className="shrink-0 px-4 pt-5 sm:px-6 lg:pt-7">
        <PageHeader
          title={title}
          subtitle={subtitle}
          actions={
            <>
              <button
                onClick={() => load(true)}
                className="btn btn-ghost btn-icon"
                aria-label="Odśwież listę"
                title="Odśwież"
              >
                <RefreshCw size={17} />
              </button>
              <ImportExport orders={visible} onImported={() => load(true)} />
              <button onClick={() => setDrawer({ order: null })} className="btn btn-primary">
                <Plus size={17} strokeWidth={2.6} />
                <span className="hidden sm:inline">Nowe zamówienie</span>
                <span className="sm:hidden">Nowe</span>
              </button>
            </>
          }
        />

        {error && (
          <div role="alert" className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            <span>{error}</span>
            <button onClick={() => setError('')} className="font-bold underline">Zamknij</button>
          </div>
        )}

        {/* Przełącznik lista / mapa (telefon) */}
        <div role="tablist" aria-label="Widok" className="mb-4 grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 lg:hidden">
          {[
            { id: 'list', label: `Lista (${visible.length})`, Icon: List },
            { id: 'map', label: `Mapa (${visible.filter((o) => o.lat != null).length})`, Icon: MapIcon },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              role="tab"
              aria-selected={mobileTab === id}
              onClick={() => setMobileTab(id)}
              className={`flex h-10 items-center justify-center gap-2 rounded-md text-sm font-bold transition-colors ${
                mobileTab === id ? 'bg-ink text-surface' : 'text-slate-600'
              }`}
            >
              <Icon size={16} /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 pb-6 sm:px-6 lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-5">
        <section
          className={`card overflow-hidden lg:flex lg:min-h-0 lg:flex-col ${mobileTab === 'map' ? 'hidden lg:flex' : ''}`}
          aria-label="Tablica zamówień"
        >
          <div className={`shrink-0 ${!loading && orders.length === 0 ? 'hidden' : ''}`}>
            <OrdersFilters
              search={search} onSearch={setSearch}
              status={status} onStatus={setStatus} statusCounts={statusCounts}
              urgency={urgency} onUrgency={setUrgency} urgencyCounts={urgencyCounts}
              urgencyColors={settings.urgency.colors}
              admin={isAll ? { users, userId: filterUser, onUser: setFilterUser, date: filterDate, onDate: setFilterDate } : null}
              activeCount={activeFilters}
              onClear={clearFilters}
            />
          </div>
          <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">{boardBody}</div>
        </section>

        <section
          className={`card overflow-hidden ${mobileTab === 'list' ? 'hidden lg:block' : 'block'} h-[calc(100dvh-var(--chrome-top)-var(--chrome-bottom)-190px)] min-h-[360px] lg:h-full`}
          aria-label="Mapa zamówień"
        >
          <OrdersMap orders={visible} selectedId={selectedId} onMarkerClick={handleMarkerClick} />
        </section>
      </div>

      {drawer && (
        <Drawer
          onClose={() => setDrawer(null)}
          title={drawer.order ? 'Edytuj zamówienie' : 'Nowe zamówienie'}
          subtitle={drawer.order ? drawer.order.title : 'Adres zostanie sprawdzony na mapie przy zapisie'}
        >
          <OrderForm initial={drawer.order} onSaved={handleSaved} onCancel={() => setDrawer(null)} />
        </Drawer>
      )}
    </div>
  );
}
