import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Truck, UserRound, Calendar, Banknote, List,
  Navigation, Share2, MessageCircle, Pencil, Trash2, Map as MapIcon,
  Play, CheckCircle2, Ban, Route as RouteIcon, ClipboardCheck, Satellite,
} from 'lucide-react';
import { api } from '../lib/api.js';
import RouteDetailsModal from '../components/Route/RouteDetailsModal.jsx';
import EditRouteModal from '../components/Route/EditRouteModal.jsx';
import RouteSummaryLine from '../components/Route/RouteSummaryLine.jsx';
import FleetView from '../components/Route/FleetView.jsx';
import FleetLocked from '../components/Route/FleetLocked.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Plate from '../components/ui/Plate.jsx';
import { PremiumBadge, RouteStatusBadge } from '../components/ui/Status.jsx';
import { EmptyRoutesArt, RouteLineMini } from '../components/ui/Illustrations.jsx';
import { buildRouteStages } from '../lib/googleMapsLink.js';
import { buildShareText } from '../lib/routeShare.js';
import { ROUTE_STATUS_LABEL, ROUTE_STATUS_LIST, ROUTE_STATUS_COLOR } from '../lib/routeStatus.js';
import { readableOn } from '../lib/color.js';
import { plural } from '../lib/pl.js';
import { useCompany } from '../context/CompanyContext.jsx';

// Trasa z powrotem do siedziby kończy link nawigacji w siedzibie.
const stagesOf = (route) => buildRouteStages(route.stops, {
  origin: route.startPoint,
  returnTo: route.returnToBase ? route.startPoint : null,
});

function routeShareText(route) {
  const stages = stagesOf(route);
  return buildShareText(stages, route.stops, {
    title: route.title,
    driverName: route.driver?.fullName || route.driver?.email,
    summary: route.routeDistanceMeters != null || route.routeDurationSec != null
      ? {
          distanceMeters: route.routeDistanceMeters,
          totalSec: route.routeDurationSec != null && route.routeServiceSec != null
            ? route.routeDurationSec + route.routeServiceSec
            : null,
          startAt: route.plannedStartAt,
          endsAt: route.plannedEndAt,
        }
      : undefined,
  });
}

const stopsWord = (n) => plural(n, 'przystanek', 'przystanki', 'przystanków');

// Odpowiedzi mutujące zawierają pełne dane (z geometrią) — na liście trzymamy wersję „chudą”.
function lightRoute(route) {
  const { plannedRouteCoordinates, remainingRouteCoordinates, currentLocation, ...rest } = route;
  return rest;
}

const VIEW_KEY = 'plannedRoutesView';
function loadView() {
  try {
    return localStorage.getItem(VIEW_KEY) === 'map' ? 'map' : 'list';
  } catch {
    return 'list';
  }
}

function FilterCell({ label, count, color, active, onClick }) {
  const style = active
    ? color
      ? { background: color, color: readableOn(color), borderColor: 'rgb(var(--ink))' }
      : { background: 'rgb(var(--ink))', color: 'rgb(var(--surface))', borderColor: 'rgb(var(--ink))' }
    : undefined;
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      style={style}
      className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border-2 px-3 text-[13px] font-bold transition-colors ${
        active ? '' : 'border-slate-200 bg-surface text-slate-700 hover:border-slate-400'
      }`}
    >
      {color && !active && <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: color }} />}
      {label}
      <span className="num num-sm opacity-90">{count}</span>
    </button>
  );
}

// Przełącznik widoku: lista tras / mapa floty (Premium).
function ViewSwitch({ view, onChange, premium }) {
  const items = [
    { id: 'list', label: 'Lista tras', icon: List },
    { id: 'map', label: 'Mapa floty', icon: Satellite, premium: true },
  ];
  return (
    <div role="tablist" aria-label="Widok zaplanowanych tras" className="inline-flex rounded-lg border-2 border-ink bg-surface p-0.5">
      {items.map(({ id, label, icon: Icon, premium: needsPremium }) => {
        const active = view === id;
        return (
          <button
            key={id}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(id)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-[13px] font-bold transition-colors ${
              active ? 'bg-ink text-surface' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Icon size={15} /> {label}
            {needsPremium && !premium && <PremiumBadge className="ml-0.5 !h-[18px] !px-1" />}
          </button>
        );
      })}
    </div>
  );
}

export default function AdminPlannedRoutes() {
  const { premium } = useCompany();
  const [view, setView] = useState(loadView);
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [detailsRoute, setDetailsRoute] = useState(null);
  const [editRoute, setEditRoute] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  function changeView(next) {
    setView(next);
    try { localStorage.setItem(VIEW_KEY, next); } catch { /* tryb prywatny */ }
  }

  async function loadRoutes() {
    setLoading(true);
    try {
      const { data } = await api.get('/routes');
      setRoutes(data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się pobrać tras. Sprawdź połączenie i spróbuj ponownie.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { loadRoutes(); }, []);

  const filtered = useMemo(
    () => (statusFilter ? routes.filter((r) => r.status === statusFilter) : routes),
    [routes, statusFilter],
  );

  const countByStatus = useMemo(() => {
    const m = {};
    routes.forEach((r) => { m[r.status] = (m[r.status] || 0) + 1; });
    return m;
  }, [routes]);

  function replaceRoute(updated) {
    const light = lightRoute(updated);
    setRoutes((p) => p.map((r) => (r.id === light.id ? light : r)));
  }

  async function changeStatus(route, status, confirmMsg) {
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    setError('');
    try {
      const { data } = await api.patch(`/routes/${route.id}/status`, { status });
      replaceRoute(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się zmienić statusu trasy');
    }
  }

  async function handleDelete(route) {
    if (!window.confirm(`Usunąć trasę „${route.title}"? Statusy zamówień pozostaną bez zmian.`)) return;
    setError('');
    try {
      await api.delete(`/routes/${route.id}`);
      setRoutes((p) => p.filter((r) => r.id !== route.id));
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się usunąć trasy');
    }
  }

  // Jeden etap → od razu Google Maps. Dłuższa trasa → szczegóły z listą wszystkich etapów
  // (wcześniej ikona otwierała tylko pierwsze 10 przystanków).
  function handleNavigate(route) {
    const stages = stagesOf(route);
    if (stages.length > 1) {
      setDetailsRoute(route);
      return;
    }
    if (stages[0]) window.open(stages[0].url, '_blank', 'noopener');
  }

  async function handleShare(route) {
    const text = routeShareText(route);
    if (navigator.share) {
      try { await navigator.share({ title: route.title, text }); } catch { /* anulowane */ }
    } else {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedId(route.id);
        setTimeout(() => setCopiedId(null), 2500);
      } catch { /* brak dostępu do schowka */ }
    }
  }
  function handleWhatsApp(route) {
    window.open(`https://wa.me/?text=${encodeURIComponent(routeShareText(route))}`, '_blank', 'noopener');
  }

  const isActive = (r) => r.status === 'zaplanowana' || r.status === 'w_realizacji';
  const subtitle = loading
    ? 'Ładowanie…'
    : `${routes.length} ${plural(routes.length, 'trasa', 'trasy', 'tras')}${
        countByStatus.w_realizacji ? ` · ${countByStatus.w_realizacji} w realizacji` : ''
      }`;

  const actionBtn = 'btn btn-ghost btn-icon btn-sm';

  return (
    <div className="mx-auto max-w-7xl px-4 pb-8 pt-5 sm:px-6 lg:pt-7">
      <PageHeader
        title="Zaplanowane trasy"
        subtitle={subtitle}
        actions={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <ViewSwitch view={view} onChange={changeView} premium={premium} />
            <Link to="/admin/routes" className="btn btn-primary">
              <RouteIcon size={17} /> Zaplanuj nową
            </Link>
          </div>
        }
      />

      {view === 'map' ? (
        premium ? <FleetView /> : <FleetLocked />
      ) : (
        <>
          {/* Filtry statusów */}
          <div className="-mx-4 mb-5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            <div className="flex min-w-max gap-2">
              <FilterCell label="Wszystkie" count={routes.length} active={!statusFilter} onClick={() => setStatusFilter('')} />
              {ROUTE_STATUS_LIST.map((s) => (
                <FilterCell
                  key={s}
                  label={ROUTE_STATUS_LABEL[s]}
                  count={countByStatus[s] || 0}
                  color={ROUTE_STATUS_COLOR[s]}
                  active={statusFilter === s}
                  onClick={() => setStatusFilter(statusFilter === s ? '' : s)}
                />
              ))}
            </div>
          </div>

          {error && (
            <div role="alert" className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700">
              <span className="min-w-0 flex-1">{error}</span>
              <button onClick={loadRoutes} className="btn btn-secondary btn-sm">Spróbuj ponownie</button>
            </div>
          )}

          {loading ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
              {[0, 1, 2].map((i) => <div key={i} className="skeleton h-56" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="card">
              <EmptyState
                art={EmptyRoutesArt}
                title={routes.length === 0 ? 'Brak zaplanowanych tras' : 'Brak tras o tym statusie'}
                text={routes.length === 0 ? 'Zbuduj trasę z zamówień na mapie i zapisz ją, a pojawi się tutaj.' : 'Wybierz inny status, żeby zobaczyć pozostałe trasy.'}
                action={
                  routes.length === 0 ? (
                    <Link to="/admin/routes" className="btn btn-primary">
                      <RouteIcon size={17} /> Przejdź do planowania tras
                    </Link>
                  ) : (
                    <button onClick={() => setStatusFilter('')} className="btn btn-secondary">Pokaż wszystkie</button>
                  )
                }
              />
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((route) => (
                <article
                  key={route.id}
                  className={`card card-hover flex flex-col overflow-hidden ${route.status === 'anulowana' ? 'opacity-75' : ''}`}
                >
                  <div className="h-1.5 w-full" style={{ background: ROUTE_STATUS_COLOR[route.status] }} aria-hidden="true" />

                  {/* Górna część — klik = szczegóły */}
                  <button onClick={() => setDetailsRoute(route)} className="w-full p-4 pb-3 text-left" aria-label={`Szczegóły trasy ${route.title}`}>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="break-words text-[17px] font-extrabold leading-snug text-ink">{route.title}</h3>
                      <RouteStatusBadge status={route.status} className="shrink-0" />
                    </div>

                    <div className="mt-3 flex items-center gap-3">
                      <RouteLineMini count={route.stopsCount} className="h-9 min-w-0 flex-1" />
                      <p className="shrink-0 text-right leading-none">
                        <span className="num num-lg block">{route.stopsCount}</span>
                        <span className="text-[11px] font-bold text-slate-500">{stopsWord(route.stopsCount)}</span>
                      </p>
                    </div>

                    <RouteSummaryLine route={route} compact className="mt-3" />

                    <div className="mt-3 space-y-2 text-sm text-slate-600">
                      <p className="flex items-center gap-2">
                        <Truck size={15} className="shrink-0 text-slate-400" />
                        {route.vehicle ? (
                          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="truncate font-semibold">{route.vehicle.name}</span>
                            <Plate value={route.vehicle.plate} />
                          </span>
                        ) : (
                          <span className="text-slate-400">brak pojazdu</span>
                        )}
                      </p>
                      <p className="flex items-center gap-2">
                        <UserRound size={15} className="shrink-0 text-slate-400" />
                        {route.driver ? (
                          <span className="truncate font-semibold">{route.driver.fullName || route.driver.email}</span>
                        ) : (
                          <span className="text-slate-400">brak kierowcy</span>
                        )}
                      </p>
                      <p className="flex items-center gap-2 text-xs">
                        <Calendar size={15} className="shrink-0 text-slate-400" />
                        <span className="tabular-nums">
                          {route.plannedDate
                            ? `Realizacja: ${new Date(route.plannedDate).toLocaleDateString('pl-PL')}`
                            : `Utworzono: ${new Date(route.createdAt).toLocaleDateString('pl-PL')}`}
                        </span>
                        {route.totalAmount > 0 && (
                          <span className="ml-auto flex items-center gap-1.5 text-sm font-bold text-ink">
                            <Banknote size={15} className="text-slate-400" />
                            <span className="num num-md">{route.totalAmount.toLocaleString('pl-PL')} zł</span>
                          </span>
                        )}
                      </p>
                    </div>
                  </button>

                  {/* Akcje */}
                  <div className="mt-auto flex items-center gap-0.5 border-t border-slate-200 px-2.5 py-2">
                    <button onClick={() => setDetailsRoute(route)} title="Pokaż na mapie" aria-label="Pokaż na mapie" className={actionBtn}>
                      <MapIcon size={17} />
                    </button>
                    <button onClick={() => handleNavigate(route)} title="Nawiguj (Google Maps)" aria-label="Nawiguj w Google Maps" className={actionBtn}>
                      <Navigation size={17} />
                    </button>
                    <button onClick={() => handleShare(route)} title="Udostępnij" aria-label="Udostępnij" className={actionBtn}>
                      {copiedId === route.id ? <ClipboardCheck size={17} className="text-green-600" /> : <Share2 size={17} />}
                    </button>
                    <button onClick={() => handleWhatsApp(route)} title="WhatsApp" aria-label="Wyślij przez WhatsApp" className={`${actionBtn} hover:text-[#128c4a]`}>
                      <MessageCircle size={17} />
                    </button>
                    <div className="ml-auto flex items-center gap-0.5">
                      {isActive(route) && (
                        <button onClick={() => setEditRoute(route)} title="Edytuj" aria-label="Edytuj trasę" className={actionBtn}>
                          <Pencil size={17} />
                        </button>
                      )}
                      <button onClick={() => handleDelete(route)} title="Usuń" aria-label="Usuń trasę" className={`${actionBtn} hover:text-danger`}>
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>

                  {/* Przycisk cyklu życia */}
                  {isActive(route) && (
                    <div className="flex gap-2 px-3 pb-3">
                      {route.status === 'zaplanowana' && (
                        <button onClick={() => changeStatus(route, 'w_realizacji')} className="btn btn-primary flex-1">
                          <Play size={15} /> Rozpocznij realizację
                        </button>
                      )}
                      {route.status === 'w_realizacji' && (
                        <button
                          onClick={() => changeStatus(route, 'zakonczona',
                            `Zakończyć trasę „${route.title}"? Wszystkie zamówienia z trasy otrzymają status „Dostarczone".`)}
                          className="btn flex-1 border-success bg-success text-white hover:brightness-110"
                        >
                          <CheckCircle2 size={15} /> Zakończ trasę
                        </button>
                      )}
                      <button
                        onClick={() => changeStatus(route, 'anulowana',
                          `Anulować trasę „${route.title}"? Statusy zamówień pozostaną bez zmian.`)}
                        title="Anuluj trasę"
                        className="btn btn-secondary px-3"
                      >
                        <Ban size={15} /> Anuluj
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* Okna */}
      {detailsRoute && (
        <RouteDetailsModal route={detailsRoute} onClose={() => setDetailsRoute(null)} />
      )}
      {editRoute && (
        <EditRouteModal
          route={editRoute}
          onClose={() => setEditRoute(null)}
          onSaved={(updated) => { replaceRoute(updated); setEditRoute(null); }}
        />
      )}
    </div>
  );
}
