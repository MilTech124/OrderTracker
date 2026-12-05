import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import {
  TriangleAlert, Navigation, Check, Share2, MessageCircle, ClipboardCheck,
  SlidersHorizontal, X, List, Save, CheckCircle2,
  PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen,
  Search, Route as RouteIcon, ListChecks, MapPinOff, ChevronDown, RefreshCw,
} from 'lucide-react';
import { api } from '../lib/api.js';
import RouteMap from '../components/Map/RouteMap.jsx';
import RouteStopsList from '../components/Route/RouteStopsList.jsx';
import RoutePlanSummary from '../components/Route/RoutePlanSummary.jsx';
import SaveRouteModal from '../components/Route/SaveRouteModal.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { EmptyRoutesArt, EmptySearchArt } from '../components/ui/Illustrations.jsx';
import { buildRouteStages, formatAddress } from '../lib/googleMapsLink.js';
import { buildShareText } from '../lib/routeShare.js';
import { getUrgencyColor } from '../lib/urgency.js';
import { hasCoords } from '../lib/geo.js';
import { STATUS_LABEL } from '../lib/statusColors.js';
import { OrderStatusBadge } from '../components/ui/Status.jsx';
import {
  defaultDepartAt, fromDateTimeLocal, planKey, serviceOverridesPayload, toDateTimeLocal,
} from '../lib/planning.js';
import { planRoute } from '../lib/planningApi.js';
import { plural } from '../lib/pl.js';
import { useSettings } from '../context/SettingsContext.jsx';
import { useCompany } from '../context/CompanyContext.jsx';

/* ── Części panelu (poza komponentem strony, żeby pola nie traciły fokusu) ──── */

const PLANNABLE_STATUSES = ['nowe', 'reklamacja'];

function FiltersBlock({ users, filterUser, setFilterUser, filterDateFrom, setFilterDateFrom,
  filterDateTo, setFilterDateTo, filterName, setFilterName, filterStatus, setFilterStatus, activeFilters, clearFilters }) {
  return (
    <div className="space-y-2 border-b border-slate-200 bg-slate-50 p-3">
      <label className="relative block">
        <span className="sr-only">Wyszukaj po nazwie</span>
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          className="input pl-9"
          placeholder="Wyszukaj po nazwie"
          value={filterName}
          onChange={(e) => setFilterName(e.target.value)}
        />
      </label>
      <select className="input" value={filterUser} onChange={(e) => setFilterUser(e.target.value)} aria-label="Użytkownik">
        <option value="">Wszyscy użytkownicy</option>
        {users.map((u) => <option key={u.id} value={u.id}>{u.fullName || u.email}</option>)}
      </select>
      <select className="input" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} aria-label="Status zamówienia">
        <option value="">Nowe i reklamacje</option>
        {PLANNABLE_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABEL[status]}</option>)}
      </select>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label" htmlFor="rt-from">Dostawa od</label>
          <input id="rt-from" type="date" className="input" value={filterDateFrom} onChange={(e) => setFilterDateFrom(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="rt-to">Dostawa do</label>
          <input id="rt-to" type="date" className="input" value={filterDateTo} onChange={(e) => setFilterDateTo(e.target.value)} />
        </div>
      </div>
      {activeFilters > 0 && (
        <button onClick={clearFilters} className="text-xs font-bold text-danger underline underline-offset-2">
          Wyczyść filtry
        </button>
      )}
    </div>
  );
}

const DATE_FMT = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short' });

function OrdersList({ loading, error, onRetry, orders, totalCount, selectedSet, onToggle, urgency }) {
  if (loading) {
    return (
      <div className="space-y-px p-3" aria-busy="true">
        {[0, 1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-14 w-full" />)}
      </div>
    );
  }
  if (error) {
    return (
      <EmptyState
        art={EmptySearchArt}
        title="Nie udało się pobrać zamówień"
        text={error}
        action={<button onClick={onRetry} className="btn btn-secondary"><RefreshCw size={16} /> Spróbuj ponownie</button>}
      />
    );
  }
  if (!totalCount) {
    return (
      <EmptyState
        art={EmptyRoutesArt}
        title="Brak zamówień do zaplanowania"
        text="Na tej liście są zamówienia o statusie „Nowe” lub „Reklamacje”."
      />
    );
  }
  if (!orders.length) {
    return <EmptyState art={EmptySearchArt} title="Brak wyników" text="Zmień filtry, żeby zobaczyć więcej zamówień." />;
  }
  return (
    <ul>
      {orders.map((o) => {
        const sel = selectedSet.has(o.id);
        return (
          <li key={o.id}>
            <label
              className={`flex min-h-[56px] cursor-pointer items-start gap-3 border-b border-slate-200 px-3 py-2.5 transition-colors ${
                sel ? 'bg-signal-soft' : 'hover:bg-slate-50'
              }`}
            >
              <input type="checkbox" checked={sel} onChange={() => onToggle(o.id)} className="mt-0.5" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold leading-tight text-ink">{o.title}</span>
                {o.status === 'reklamacja' && <OrderStatusBadge status={o.status} />}
                <span className="mt-0.5 block truncate text-xs text-slate-500">{formatAddress(o) || '— brak adresu —'}</span>
              </span>
              <span className="mt-0.5 flex shrink-0 items-center gap-1.5 text-xs font-bold text-slate-600">
                {!hasCoords(o) && (
                  <MapPinOff size={13} className="text-amber-700" aria-label="Brak pinezki" title="Brak pinezki — zamówienie nie wejdzie do wyliczeń trasy" />
                )}
                <span
                  className="h-2.5 w-2.5 rounded-[2px]"
                  style={{ background: getUrgencyColor(o.deliveryDate, urgency) }}
                  aria-hidden="true"
                />
                <span className="num num-sm text-slate-600">
                  {o.deliveryDate ? DATE_FMT.format(new Date(o.deliveryDate)) : 'bez daty'}
                </span>
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

// Link Google Maps ma limit punktów po stronie Google — trasa w aplikacji go nie ma.
// Etapy są dodatkiem (podgląd w Google Maps), więc są zwinięte; główna nawigacja to aplikacja kierowcy.
function StageList({ stages, completedStages, onOpen, onReset }) {
  if (stages.length < 2) return null;
  const nextIdx = stages.findIndex((_, i) => !completedStages.includes(i));
  return (
    <details className="shrink-0 border-b border-slate-200 px-3 py-2 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex min-h-[36px] cursor-pointer list-none items-center gap-2 text-xs font-bold text-slate-600">
        <Navigation size={14} className="shrink-0" />
        <span className="flex-1">Podgląd w Google Maps: {stages.length} {plural(stages.length, 'etap', 'etapy', 'etapów')}</span>
        <ChevronDown size={14} className="shrink-0" />
      </summary>
      <div className="mt-2 space-y-2">
        <p className="text-xs leading-snug text-slate-500">
          Google Maps przyjmuje maksymalnie 10 punktów w jednym linku, dlatego podgląd jest podzielony.
          Trasa w aplikacji nie ma limitu przystanków — kierowca nawiguje do każdego przystanku po kolei.
        </p>
        <div className="space-y-1.5">
          {stages.map((stage, idx) => {
            const isDone = completedStages.includes(idx);
            const isNext = idx === nextIdx;
            return (
              <button
                key={idx}
                onClick={() => onOpen(idx)}
                className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-lg border-2 px-3 text-left text-sm font-bold transition-colors ${
                  isNext
                    ? 'border-ink bg-signal text-[#121212]'
                    : isDone
                      ? 'border-green-200 bg-green-50 text-green-800'
                      : 'border-slate-200 bg-surface text-slate-700 hover:border-slate-400'
                }`}
              >
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-extrabold ${
                    isNext ? 'bg-[#121212] text-signal' : isDone ? 'bg-success text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {isDone ? <Check size={13} strokeWidth={3} /> : idx + 1}
                </span>
                Etap {idx + 1}
                <span className="text-xs font-semibold opacity-70">(przystanki {stage.from}–{stage.to}{stage.returnsToBase ? ' + powrót' : ''})</span>
                <Navigation size={14} className="ml-auto shrink-0" />
              </button>
            );
          })}
          {completedStages.length > 0 && (
            <button onClick={onReset} className="px-1 text-xs font-bold text-slate-500 underline underline-offset-2">
              Zresetuj postęp
            </button>
          )}
        </div>
      </div>
    </details>
  );
}

function RouteBody({ stops, startPoint, onReorder, onRemove, summaryProps, listProps }) {
  if (!stops.length) {
    return (
      <EmptyState
        art={EmptyRoutesArt}
        title="Zbuduj trasę"
        text="Zaznacz zamówienia na liście albo kliknij pinezki na mapie. Potem użyj „Zaplanuj mi” albo przeciągnij, żeby ustalić kolejność."
      />
    );
  }
  return (
    <>
      <RoutePlanSummary {...summaryProps} />
      <p className="mb-2.5 text-xs text-slate-500">Przeciągnij uchwyt, aby zmienić kolejność przystanków.</p>
      <RouteStopsList stops={stops} startPoint={startPoint} onReorder={onReorder} onRemove={onRemove} {...listProps} />
    </>
  );
}

function RouteFooter({ show, onSave, onShare, onWhatsApp, shareStatus }) {
  if (!show) return null;
  return (
    <div className="shrink-0 space-y-2 border-t border-slate-200 bg-slate-50 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <button onClick={onSave} className="btn btn-primary w-full min-h-[44px]">
        <Save size={16} /> Zapisz trasę
      </button>
      <div className="flex gap-2">
        <button onClick={onShare} className="btn btn-secondary btn-sm flex-1">
          {shareStatus === 'copied'
            ? <><ClipboardCheck size={15} className="text-green-600" /> Skopiowano</>
            : <><Share2 size={15} /> Udostępnij</>}
        </button>
        <button onClick={onWhatsApp} className="btn btn-sm border-[#25D366] bg-[#25D366] text-[#0b2a16] hover:brightness-95">
          <MessageCircle size={15} /> WhatsApp
        </button>
      </div>
    </div>
  );
}

const sameOrder = (a, b) => a.length === b.length && a.every((id, i) => id === b[i]);

/* ── Strona planowania ─────────────────────────────────────────────────────── */

export default function AdminRoutes() {
  const { settings } = useSettings();
  const { headquarters, hasHeadquarters, planning } = useCompany();
  // Świeża firma ma obiekt siedziby bez współrzędnych — nie jest to punkt startu trasy.
  const startPoint = hasHeadquarters ? headquarters : null;

  const [users, setUsers] = useState([]);
  const [orders, setOrders] = useState([]);
  // Zamówienia, które kiedykolwiek widzieliśmy — zaznaczone przystanki zostają w trasie,
  // nawet gdy zmiana filtra wyrzuci je z listy po lewej.
  const [knownOrders, setKnownOrders] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [filterUser, setFilterUser] = useState('');
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [filterName, setFilterName] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  // Jedyne źródło prawdy o trasie: uporządkowana lista id zamówień.
  const [stopsOrder, setStopsOrder] = useState([]);
  const selectedSet = useMemo(() => new Set(stopsOrder), [stopsOrder]);

  // ── Układ ──────────────────────────────────────────────────────────────────
  const [showLeft, setShowLeft] = useState(true); // desktop: lewy panel
  const [showRight, setShowRight] = useState(false); // desktop: prawy panel
  const [showFilters, setShowFilters] = useState(false);
  const [mobileSheet, setMobileSheet] = useState(null); // null | 'orders' | 'route'

  // ── Etapy trasy (podgląd w Google Maps) ────────────────────────────────────
  const [completedStages, setCompletedStages] = useState([]);

  const [shareStatus, setShareStatus] = useState('idle');

  // ── Zapis trasy ────────────────────────────────────────────────────────────
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [savedRoute, setSavedRoute] = useState(null);

  // ── Plan trasy: wyjazd, powrót, czasy pobytu, wynik z serwera ──────────────
  const defaultDepart = useMemo(() => defaultDepartAt(planning), [planning.workdayStart]); // eslint-disable-line react-hooks/exhaustive-deps
  const [departLocal, setDepartLocal] = useState(''); // '' = domyślnie (początek dnia pracy)
  const departValue = departLocal || toDateTimeLocal(defaultDepart);
  const departAt = useMemo(() => fromDateTimeLocal(departValue), [departValue]);
  const [returnOverride, setReturnOverride] = useState(null); // null = ustawienie firmy
  const returnToBase = returnOverride ?? planning.returnToBase;
  const [overrides, setOverrides] = useState({}); // { idZamówienia: minuty }
  const [plan, setPlan] = useState({ status: 'idle', data: null, error: '' });
  const [optimizing, setOptimizing] = useState(false);
  const [optimizeError, setOptimizeError] = useState('');
  const [undoOrder, setUndoOrder] = useState(null);
  const appliedKey = useRef(null);

  // ── Dane ───────────────────────────────────────────────────────────────────
  async function loadOrders() {
    setLoading(true);
    setLoadError('');
    try {
      // Zapisane w trasie dostają status "w_trasie" i znikają z tej strony.
      const params = { status: PLANNABLE_STATUSES.join(',') };
      if (filterUser) params.userId = filterUser;
      if (filterDateFrom) params.dateFrom = filterDateFrom;
      if (filterDateTo) params.dateTo = filterDateTo;
      const { data } = await api.get('/orders', { params });
      setOrders(data);
      setKnownOrders((prev) => {
        const next = { ...prev };
        data.forEach((o) => { next[o.id] = o; });
        return next;
      });
    } catch (err) {
      setLoadError(err.response?.data?.error || 'Sprawdź połączenie z internetem i spróbuj ponownie.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    api.get('/users').then((r) => setUsers(r.data)).catch(() => setUsers([]));
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadOrders(); }, [filterUser, filterDateFrom, filterDateTo]);

  function handleRouteSaved(route) {
    setShowSaveModal(false);
    setStopsOrder([]);
    setOverrides({});
    setUndoOrder(null);
    setPlan({ status: 'idle', data: null, error: '' });
    appliedKey.current = null;
    setSavedRoute(route);
    setMobileSheet(null);
    loadOrders();
    setTimeout(() => setSavedRoute(null), 6000);
  }

  // ── Wybór / przystanki ─────────────────────────────────────────────────────
  const prevStopsLen = useRef(0);

  function toggleSelect(orderId) {
    setStopsOrder((prev) => (prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]));
  }
  function removeStop(orderId) {
    setStopsOrder((prev) => prev.filter((id) => id !== orderId));
  }
  function reorderStops(newArr) {
    setStopsOrder(newArr.map((s) => s.id));
  }

  const filteredOrders = useMemo(() => {
    const query = filterName.trim().toLocaleLowerCase('pl-PL');
    const candidates = filterStatus ? orders.filter((order) => order.status === filterStatus) : orders;
    if (!query) return candidates;

    return candidates.filter((order) => [
      order.title,
      order.firstName,
      order.lastName,
      [order.firstName, order.lastName].filter(Boolean).join(' '),
    ].some((value) => (value || '').toLocaleLowerCase('pl-PL').includes(query)));
  }, [orders, filterName, filterStatus]);

  function selectAllVisible() {
    const visibleIds = filteredOrders.map((o) => o.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedSet.has(id));
    setStopsOrder((prev) => (allSelected
      ? prev.filter((id) => !visibleIds.includes(id))
      : [...prev, ...visibleIds.filter((id) => !prev.includes(id))]));
  }
  const allVisibleSelected = filteredOrders.length > 0 && filteredOrders.every((o) => selectedSet.has(o.id));

  const stops = useMemo(
    () => stopsOrder.map((id) => knownOrders[id]).filter(Boolean),
    [stopsOrder, knownOrders],
  );
  const pinnedCount = useMemo(() => stops.filter(hasCoords).length, [stops]);

  const stages = useMemo(
    () => buildRouteStages(stops, { origin: startPoint, returnTo: returnToBase ? startPoint : null }),
    [stops, startPoint, returnToBase],
  );
  const isMultiStage = stages.length > 1;

  // Pierwszy dodany przystanek otwiera prawy panel
  useEffect(() => {
    if (stops.length > 0 && prevStopsLen.current === 0) {
      setShowRight(true);
    }
    prevStopsLen.current = stops.length;
  }, [stops.length]);

  // Zmiana trasy zeruje postęp etapów (to tylko pomoc przy podglądzie w Google Maps)
  useEffect(() => { setCompletedStages([]); }, [stopsOrder.join(',')]);

  // ── Przeliczanie czasów (po zmianie kolejności/przystanków/czasu pobytu/wyjazdu) ──
  const key = useMemo(
    () => planKey({ orderIds: stopsOrder, returnToBase, departAt, overrides }),
    [stopsOrder, returnToBase, departAt, overrides],
  );
  useEffect(() => {
    if (!stopsOrder.length) {
      setPlan({ status: 'idle', data: null, error: '' });
      appliedKey.current = null;
      return undefined;
    }
    if (appliedKey.current === key) return undefined; // wynik „Zaplanuj mi” już jest w stanie

    setPlan((p) => ({ ...p, status: 'loading', error: '' }));
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await planRoute({
          orderIds: stopsOrder,
          optimize: false,
          returnToBase,
          departAt: departAt ? departAt.toISOString() : undefined,
          serviceMinutes: serviceOverridesPayload(overrides),
          geometry: true,
        }, { signal: controller.signal });
        appliedKey.current = key;
        setPlan({ status: 'ok', data, error: '' });
      } catch (err) {
        if (axios.isCancel(err)) return;
        setPlan({ status: 'error', data: null, error: err.response?.data?.error || 'Nie udało się przeliczyć czasów trasy' });
      }
    }, 700);
    return () => { clearTimeout(timer); controller.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  async function handleOptimize() {
    if (optimizing || stopsOrder.length < 2) return;
    setOptimizing(true);
    setOptimizeError('');
    try {
      const data = await planRoute({
        orderIds: stopsOrder,
        optimize: true,
        returnToBase,
        departAt: departAt ? departAt.toISOString() : undefined,
        serviceMinutes: serviceOverridesPayload(overrides),
        geometry: true,
      });
      setUndoOrder(stopsOrder);
      appliedKey.current = planKey({ orderIds: data.order, returnToBase, departAt, overrides });
      setStopsOrder(data.order);
      setPlan({ status: 'ok', data, error: '' });
    } catch (err) {
      setOptimizeError(err.response?.data?.error || 'Nie udało się zaplanować trasy. Spróbuj ponownie.');
    } finally {
      setOptimizing(false);
    }
  }
  function handleUndo() {
    if (!undoOrder) return;
    setStopsOrder(undoOrder);
    setUndoOrder(null);
  }

  // Dane planu pasują do listy tylko wtedy, gdy kolejność jest ta sama.
  const aligned = plan.status !== 'idle' && plan.data && sameOrder(plan.data.order, stopsOrder);
  const schedule = useMemo(() => {
    if (!aligned) return null;
    return Object.fromEntries(plan.data.stops.map((s) => [s.orderId, s]));
  }, [aligned, plan.data]);
  const roadCoordinates = aligned ? plan.data.coordinates || [] : [];

  const getServiceMinutes = (stop) => (
    overrides[stop.id] ?? schedule?.[stop.id]?.serviceMinutes ?? stop.serviceMinutes ?? planning.serviceMinutes
  );
  function handleServiceChange(id, minutes) {
    setOverrides((prev) => ({ ...prev, [id]: minutes }));
  }

  // ── Nawigacja (podgląd w Google Maps) ──────────────────────────────────────
  function openStage(index) {
    const stage = stages[index];
    if (!stage) return;
    window.open(stage.url, '_blank', 'noopener');
    if (!completedStages.includes(index)) setCompletedStages((p) => [...p, index]);
  }
  const nextStageIdx = stages.findIndex((_, i) => !completedStages.includes(i));
  function openNextStage() {
    openStage(nextStageIdx === -1 ? 0 : nextStageIdx);
  }
  const guideLabel = isMultiStage
    ? `Etap ${(nextStageIdx === -1 ? 0 : nextStageIdx) + 1}/${stages.length}`
    : 'Prowadź';

  // ── Udostępnianie ──────────────────────────────────────────────────────────
  const shareText = useMemo(() => buildShareText(stages, stops), [stages, stops]);

  async function handleShare() {
    if (!stops.length) return;
    if (navigator.share) {
      try { await navigator.share({ title: 'Trasa dostawy', text: shareText }); } catch { /* anulowane */ }
    } else {
      try {
        await navigator.clipboard.writeText(shareText);
        setShareStatus('copied');
        setTimeout(() => setShareStatus('idle'), 2500);
      } catch { /* brak dostępu do schowka */ }
    }
  }
  function handleWhatsApp() {
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener');
  }

  // ── Filtry ─────────────────────────────────────────────────────────────────
  const activeFilters = [filterUser, filterDateFrom, filterDateTo, filterName, filterStatus].filter(Boolean).length;
  function clearFilters() {
    setFilterUser(''); setFilterDateFrom(''); setFilterDateTo(''); setFilterName('');
    setFilterStatus('');
  }
  const filtersProps = {
    users, filterUser, setFilterUser, filterDateFrom, setFilterDateFrom,
    filterDateTo, setFilterDateTo, filterName, setFilterName, filterStatus, setFilterStatus, activeFilters, clearFilters,
  };
  const countLabel = `${filteredOrders.length}${filteredOrders.length !== orders.length ? `/${orders.length}` : ''}`;

  const ordersList = (
    <OrdersList
      loading={loading}
      error={loadError}
      onRetry={loadOrders}
      orders={filteredOrders}
      totalCount={orders.length}
      selectedSet={selectedSet}
      onToggle={toggleSelect}
      urgency={settings.urgency}
    />
  );

  const summaryProps = {
    stopCount: stops.length,
    pinnedCount,
    hasStart: !!startPoint,
    plan,
    departLocal: departValue,
    onDepartChange: setDepartLocal,
    returnToBase,
    onReturnChange: setReturnOverride,
    workdayEnd: planning.workdayEnd,
    onOptimize: handleOptimize,
    optimizing,
    onUndo: handleUndo,
    canUndo: !!undoOrder,
    optimizeError,
  };
  const listProps = {
    departAt,
    schedule,
    getServiceMinutes,
    onServiceChange: handleServiceChange,
    returnToBase,
    returnLeg: aligned ? plan.data.returnLeg : null,
    endsAt: aligned ? plan.data.totals?.endsAt : null,
  };
  const routeBody = (
    <RouteBody
      stops={stops}
      startPoint={startPoint}
      onReorder={reorderStops}
      onRemove={removeStop}
      summaryProps={summaryProps}
      listProps={listProps}
    />
  );
  const routeFooter = (
    <RouteFooter
      show={stops.length > 0}
      onSave={() => setShowSaveModal(true)}
      onShare={handleShare}
      onWhatsApp={handleWhatsApp}
      shareStatus={shareStatus}
    />
  );
  const stageList = (
    <StageList
      stages={stages}
      completedStages={completedStages}
      onOpen={openStage}
      onReset={() => setCompletedStages([])}
    />
  );

  const iconBtn = 'btn btn-ghost btn-icon btn-sm';
  const selectAllBtn = (
    <button
      onClick={selectAllVisible}
      title={allVisibleSelected ? 'Odznacz widoczne zamówienia' : 'Zaznacz wszystkie widoczne zamówienia'}
      aria-label={allVisibleSelected ? 'Odznacz widoczne zamówienia' : 'Zaznacz wszystkie widoczne zamówienia'}
      aria-pressed={allVisibleSelected}
      disabled={!filteredOrders.length}
      className={`${iconBtn} ${allVisibleSelected ? 'bg-signal text-[#121212]' : ''}`}
    >
      <ListChecks size={16} />
    </button>
  );

  // ── RENDER ──────────────────────────────────────────────────────────────────
  return (
    <div
      className="relative isolate flex overflow-hidden bg-slate-100"
      style={{ height: 'calc(100dvh - var(--chrome-top) - var(--chrome-bottom))' }}
    >
      {/* ══ LEWY PANEL — ZAMÓWIENIA (desktop) ══ */}
      <aside
        className={`hidden shrink-0 overflow-hidden bg-surface transition-[width] duration-200 ease-out lg:block ${
          showLeft ? 'w-[340px] border-r border-slate-300' : 'w-0'
        }`}
        aria-hidden={!showLeft}
      >
        <div className="flex h-full w-[340px] flex-col">
          <div className="flex shrink-0 items-center gap-1 border-b-[3px] border-ink px-3 py-2.5">
            <h2 className="flex-1 text-[15px] font-extrabold">
              Zamówienia <span className="num num-sm ml-1 text-slate-500">{countLabel}</span>
            </h2>
            {selectAllBtn}
            <button
              onClick={() => setShowFilters((v) => !v)}
              title="Filtry"
              aria-label="Filtry"
              aria-expanded={showFilters}
              className={`${iconBtn} relative ${activeFilters ? 'text-ink' : ''}`}
            >
              <SlidersHorizontal size={16} />
              {activeFilters > 0 && (
                <span className="absolute -right-0.5 -top-0.5 grid h-4 w-4 place-items-center rounded-full bg-signal text-[10px] font-extrabold text-[#121212] ring-2 ring-surface">
                  {activeFilters}
                </span>
              )}
            </button>
            <button onClick={() => setShowLeft(false)} className={iconBtn} aria-label="Zwiń panel zamówień" title="Zwiń">
              <PanelLeftClose size={16} />
            </button>
          </div>
          {showFilters && <FiltersBlock {...filtersProps} />}
          <div className="min-h-0 flex-1 overflow-y-auto">{ordersList}</div>
        </div>
      </aside>

      {/* ══ MAPA ══ */}
      <div className="relative min-w-0 flex-1">
        <RouteMap
          stops={stops}
          startPoint={startPoint}
          routeCoordinates={roadCoordinates}
          backgroundOrders={filteredOrders}
          onAddStop={(o) => toggleSelect(o.id)}
          onRemoveStop={removeStop}
        />

        {/* przyciski otwierające zwinięte panele (desktop) */}
        {!showLeft && (
          <button
            onClick={() => setShowLeft(true)}
            className="btn btn-secondary btn-sm absolute left-3 top-3 z-[600] hidden shadow-pop lg:inline-flex"
          >
            <PanelLeftOpen size={16} /> Zamówienia
            {filteredOrders.length > 0 && <span className="num num-sm text-slate-500">{filteredOrders.length}</span>}
          </button>
        )}
        {!showRight && (
          <button
            onClick={() => setShowRight(true)}
            className="btn btn-secondary btn-sm absolute right-3 top-3 z-[600] hidden shadow-pop lg:inline-flex"
          >
            {stops.length > 0 && (
              <span className="num num-sm grid h-5 min-w-[20px] place-items-center rounded-full bg-signal px-1 text-[#121212]">
                {stops.length}
              </span>
            )}
            Trasa <PanelRightOpen size={16} />
          </button>
        )}

        {/* komunikaty */}
        {savedRoute && (
          <div
            role="status"
            className="absolute left-1/2 top-16 z-[700] flex max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-2.5 rounded-lg border-2 border-ink bg-signal py-2 pl-3 pr-2 text-sm font-bold text-[#121212] shadow-pop"
          >
            <CheckCircle2 size={18} className="shrink-0" />
            <span className="min-w-0 truncate">Trasa „{savedRoute.title}” zapisana</span>
            <Link
              to="/admin/planned-routes"
              className="shrink-0 rounded-md bg-[#121212] px-2.5 py-1 text-white hover:opacity-90"
            >
              Zobacz
            </Link>
            <button onClick={() => setSavedRoute(null)} className="shrink-0 p-1" aria-label="Zamknij komunikat">
              <X size={15} />
            </button>
          </div>
        )}

        {!hasHeadquarters && !savedRoute && (
          <div className="absolute left-1/2 top-16 z-[690] flex max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 shadow-pop md:text-sm">
            <TriangleAlert size={16} className="shrink-0" />
            <span>Ustaw siedzibę firmy, aby trasy zaczynały się we właściwym miejscu.</span>
            <Link to="/settings" className="shrink-0 font-extrabold underline">Ustaw teraz</Link>
          </div>
        )}
      </div>

      {/* ══ PRAWY PANEL — NOWA TRASA (desktop) ══ */}
      <aside
        className={`hidden shrink-0 overflow-hidden bg-surface transition-[width] duration-200 ease-out lg:block ${
          showRight ? 'w-[340px] border-l border-slate-300' : 'w-0'
        }`}
        aria-hidden={!showRight}
      >
        <div className="flex h-full w-[340px] flex-col">
          <div className="flex shrink-0 items-center gap-1 border-b-[3px] border-ink px-3 py-2.5">
            <button onClick={() => setShowRight(false)} className={iconBtn} aria-label="Zwiń panel trasy" title="Zwiń">
              <PanelRightClose size={16} />
            </button>
            <h2 className="flex-1 text-[15px] font-extrabold">
              Nowa trasa <span className="num num-sm ml-1 text-slate-500">{stops.length} pkt</span>
            </h2>
            {stops.length > 0 && (
              <button onClick={openNextStage} className="btn btn-primary btn-sm" title="Otwórz w Google Maps">
                <Navigation size={14} /> {guideLabel}
              </button>
            )}
          </div>
          {stageList}
          <div className="min-h-0 flex-1 overflow-y-auto p-3">{routeBody}</div>
          {routeFooter}
        </div>
      </aside>

      {/* ══ TELEFON: tło szuflad ══ */}
      {mobileSheet && (
        <button
          aria-label="Zamknij panel"
          className="absolute inset-0 z-[940] bg-black/40 lg:hidden"
          onClick={() => setMobileSheet(null)}
        />
      )}

      {/* ══ TELEFON: SZUFLADA ZAMÓWIEŃ ══ */}
      <div
        className={`absolute inset-x-0 bottom-0 z-[950] flex max-h-[76%] flex-col rounded-t-2xl border-t-[3px] border-ink bg-surface shadow-pop transition-transform duration-300 ease-out lg:hidden ${
          mobileSheet === 'orders' ? 'translate-y-0' : 'translate-y-full'
        }`}
        aria-hidden={mobileSheet !== 'orders'}
      >
        <div className="flex shrink-0 items-center justify-between px-4 py-3">
          <h2 className="text-base font-extrabold">
            Zamówienia <span className="num num-sm ml-1 text-slate-500">{countLabel}</span>
          </h2>
          <div className="flex items-center gap-1">
            {selectAllBtn}
            <button
              onClick={() => setShowFilters((v) => !v)}
              className={`${iconBtn} relative`}
              aria-label="Filtry"
              aria-expanded={showFilters}
            >
              <SlidersHorizontal size={17} />
              {activeFilters > 0 && (
                <span className="absolute -right-0.5 -top-0.5 grid h-4 w-4 place-items-center rounded-full bg-signal text-[10px] font-extrabold text-[#121212] ring-2 ring-surface">
                  {activeFilters}
                </span>
              )}
            </button>
            <button onClick={() => setMobileSheet(null)} className={iconBtn} aria-label="Zamknij">
              <X size={19} />
            </button>
          </div>
        </div>
        {showFilters && <FiltersBlock {...filtersProps} />}
        <div className="min-h-0 flex-1 overflow-y-auto border-t border-slate-200 pb-[env(safe-area-inset-bottom)]">
          {ordersList}
        </div>
      </div>

      {/* ══ TELEFON: SZUFLADA TRASY ══ */}
      <div
        className={`absolute inset-x-0 bottom-0 z-[950] flex max-h-[82%] flex-col rounded-t-2xl border-t-[3px] border-ink bg-surface shadow-pop transition-transform duration-300 ease-out lg:hidden ${
          mobileSheet === 'route' ? 'translate-y-0' : 'translate-y-full'
        }`}
        aria-hidden={mobileSheet !== 'route'}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 px-4 py-3">
          <h2 className="text-base font-extrabold">
            Nowa trasa <span className="num num-sm ml-1 text-slate-500">{stops.length} pkt</span>
          </h2>
          <div className="flex items-center gap-1">
            {stops.length > 0 && (
              <button onClick={openNextStage} className="btn btn-primary btn-sm" title="Otwórz w Google Maps">
                <Navigation size={14} /> {guideLabel}
              </button>
            )}
            <button onClick={() => setMobileSheet(null)} className={iconBtn} aria-label="Zamknij">
              <X size={19} />
            </button>
          </div>
        </div>
        {stageList}
        <div className="min-h-0 flex-1 overflow-y-auto border-t border-slate-200 p-3">{routeBody}</div>
        {routeFooter}
      </div>

      {/* ══ TELEFON: PŁYWAJĄCY PASEK ══ */}
      <div
        className={`absolute bottom-3 left-1/2 z-[900] flex -translate-x-1/2 overflow-hidden rounded-xl border-2 border-ink bg-surface shadow-pop transition-transform duration-300 ease-out lg:hidden ${
          mobileSheet ? 'translate-y-[200%]' : 'translate-y-0'
        }`}
      >
        <button
          onClick={() => setMobileSheet('orders')}
          className="flex h-12 items-center gap-2 px-4 text-sm font-bold active:bg-slate-100"
        >
          <List size={18} /> Zamówienia
          <span className="num num-sm text-slate-500">{filteredOrders.length}</span>
        </button>
        <span className="w-0.5 bg-ink" aria-hidden="true" />
        <button
          onClick={() => setMobileSheet('route')}
          className={`flex h-12 items-center gap-2 px-4 text-sm font-bold active:brightness-95 ${stops.length ? 'bg-signal text-[#121212]' : ''}`}
        >
          <RouteIcon size={18} /> Trasa
          <span className="num num-sm">{stops.length ? `${stops.length} pkt` : 'pusta'}</span>
        </button>
      </div>

      {/* ══ MODAL ZAPISU TRASY ══ */}
      <SaveRouteModal
        open={showSaveModal}
        stops={stops}
        startPoint={startPoint}
        plan={aligned && plan.status === 'ok' ? plan.data : null}
        departAt={departAt}
        returnToBase={returnToBase}
        serviceOverrides={serviceOverridesPayload(overrides)}
        onClose={() => setShowSaveModal(false)}
        onSaved={handleRouteSaved}
      />
    </div>
  );
}
