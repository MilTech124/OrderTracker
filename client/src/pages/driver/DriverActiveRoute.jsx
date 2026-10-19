import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, Phone, Navigation, Check, Loader2, TriangleAlert, ExternalLink, Lock, Undo2,
  PartyPopper, MapPin, Play, Flag, Satellite, Timer, Ban,
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, ZoomControl } from 'react-leaflet';
import { driverApi } from '../../lib/driverApi.js';
import { useDriverTracking } from '../../lib/useDriverTracking.js';
import { useLiveEta } from '../../lib/useLiveEta.js';
import { useNow } from '../../lib/useFleetLive.js';
import { formatAddress, buildRouteUrls, hasAddress } from '../../lib/googleMapsLink.js';
import { hasCoords } from '../../lib/geo.js';
import { stopNavUrl, getNavApp, setNavApp, NAV_APPS } from '../../lib/navigation.js';
import { trackSegments, GAP_STYLE } from '../../lib/trackSegments.js';
import { freshnessOf } from '../../lib/fleetStatus.js';
import {
  formatClock, formatDelay, formatDistance, formatDuration, formatMinutes,
} from '../../lib/format.js';
import {
  makeStopIcon, makeVehicleIcon, makeHeadquartersIcon, ROUTE_CASING, ROUTE_CORE, TRACK_CASING, TRACK_CORE,
} from '../../lib/mapIcons.js';
import DriverHeader from '../../components/Layout/DriverHeader.jsx';
import TrackingBanner from '../../components/driver/TrackingBanner.jsx';
import TrackingNoticeModal from '../../components/driver/TrackingNoticeModal.jsx';
import RouteSummaryLine from '../../components/Route/RouteSummaryLine.jsx';
import { StationNode } from '../../components/Route/RouteStopsList.jsx';
import { PremiumBadge } from '../../components/ui/Status.jsx';
import { StopsProgress } from './DriverDashboard.jsx';

const POLAND_CENTER = [52.0693, 19.4803];

const delayTone = (minutes) => {
  if (minutes == null) return 'text-slate-500';
  if (minutes > 10) return 'text-danger';
  if (minutes > 2) return 'text-amber-700';
  return 'text-green-700';
};

export default function DriverActiveRoute() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pendingIdx, setPendingIdx] = useState(null);
  const [starting, setStarting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [navApp, setNavAppState] = useState(getNavApp);
  const now = useNow(15_000);

  async function loadRoute({ silent = false } = {}) {
    try {
      const { data } = await driverApi.get(`/driver/routes/${id}`);
      setRoute(data);
      setError('');
    } catch (err) {
      if (!silent) setError(err.response?.data?.error || 'Nie udało się pobrać trasy. Sprawdź połączenie z internetem.');
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    setLoading(true);
    loadRoute();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Dyspozytor mógł zmienić trasę lub jej status — odświeżamy po cichu co 2 minuty.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') loadRoute({ silent: true });
    }, 120_000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const isPlanned = route?.status === 'zaplanowana';
  const isActive = route?.status === 'w_realizacji';
  const isClosed = route?.status === 'zakonczona' || route?.status === 'anulowana';

  // Śledzenie GPS: tylko trasa w realizacji i plan Premium; wznawia się po restarcie aplikacji.
  const tracking = useDriverTracking(route);
  const { premium } = tracking;
  const live = useLiveEta(id, {
    enabled: premium && isActive,
    onStatus: (status) => { if (route && status && status !== route.status) loadRoute({ silent: true }); },
  });

  // ── Akcje ──────────────────────────────────────────────────────────────────

  async function doStartRoute() {
    setStarting(true);
    setError('');
    try {
      const { data } = await driverApi.post(`/driver/routes/${id}/start`);
      setRoute(data);
      tracking.startNow();
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się rozpocząć trasy');
    } finally {
      setStarting(false);
    }
  }
  function handleStartRoute() {
    if (tracking.ensureNotice(doStartRoute)) return;
    doStartRoute();
  }

  async function handleFinishRoute() {
    if (!window.confirm('Zakończyć trasę? Zamówienia z trasy dostaną status „Dostarczone”.')) return;
    setFinishing(true);
    setError('');
    try {
      const { data } = await driverApi.post(`/driver/routes/${id}/finish`);
      setRoute(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się zakończyć trasy');
    } finally {
      setFinishing(false);
    }
  }

  async function toggleStop(idx) {
    if (!route) return;
    setPendingIdx(idx);
    try {
      const { data } = await driverApi.patch(`/driver/routes/${id}/stop/${idx}/complete`);
      setRoute((prev) => {
        if (!prev) return prev;
        const stops = prev.stops.map((s, i) => ({
          ...s,
          completedAt: data.stops[i]?.completedAt ?? null,
          arrivedAt: data.stops[i]?.arrivedAt ?? s.arrivedAt ?? null,
        }));
        return { ...prev, stops };
      });
      setError('');
      live.refresh();
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się odhaczyć przystanku');
    } finally {
      setPendingIdx(null);
    }
  }

  // „Dostarczone i nawiguj dalej”: otwiera nawigację do kolejnego celu w tym samym kliknięciu (przeglądarka
  // pozwala otworzyć kartę tylko w reakcji na dotyk), a potem odhacza przystanek.
  function deliverAndNavigate(idx, url) {
    if (url) window.open(url, '_blank', 'noopener');
    toggleStop(idx);
  }

  function chooseNavApp(appId) {
    setNavApp(appId);
    setNavAppState(appId);
  }

  // ── Dane do wyświetlenia ───────────────────────────────────────────────────

  const stops = route?.stops || [];
  const completedCount = stops.filter((s) => s.completedAt).length;
  const allDone = stops.length > 0 && completedCount === stops.length;
  const nextIdx = stops.findIndex((s) => !s.completedAt);
  const nextStop = nextIdx >= 0 ? stops[nextIdx] : null;
  const etas = live.data?.etas || [];
  const etaOf = (idx) => etas[idx] || null;

  const validStops = useMemo(
    () => stops.map((stop, index) => ({ stop, index })).filter(({ stop }) => stop.lat != null && stop.lng != null),
    [stops],
  );
  const stopPoints = validStops.map(({ stop }) => [stop.lat, stop.lng]);

  const localFix = tracking.state.lastFix;
  const serverFix = route?.currentLocation;
  const driverPos = localFix
    ? [localFix.lat, localFix.lng]
    : serverFix?.lat != null ? [serverFix.lat, serverFix.lng] : null;
  const heading = localFix?.heading ?? serverFix?.heading ?? null;
  const freshness = localFix ? 'live' : freshnessOf(serverFix?.recordedAt, now);

  const trail = useMemo(() => trackSegments(route?.track || []), [route?.track]);
  const remainingStops = stops.filter((s) => !s.completedAt);
  // Trasa z powrotem do siedziby: ostatni etap to dojazd na bazę (po odhaczeniu wszystkich przystanków).
  const base = route?.returnToBase && route.startPoint && (hasCoords(route.startPoint) || hasAddress(route.startPoint))
    ? route.startPoint
    : null;
  const remainingPoints = remainingStops.filter((s) => s.lat != null && s.lng != null).map((s) => [s.lat, s.lng]);
  const basePoint = base && hasCoords(base) ? [Number(base.lat), Number(base.lng)] : null;
  const activeRoutePath = [
    ...(driverPos ? [driverPos] : []),
    ...remainingPoints,
    ...(basePoint ? [basePoint] : []),
  ];
  const remainingRoadPath = (live.data?.remaining?.coordinates?.length
    ? live.data.remaining.coordinates
    : route?.remainingRouteCoordinates || [])
    .filter((point) => Array.isArray(point) && point.length >= 2)
    .map(([lng, lat]) => [lat, lng]);
  const displayedRoutePath = remainingRoadPath.length > 1 ? remainingRoadPath : activeRoutePath;

  // Kolejne przystanki w Google Maps (dodatek; limit punktów w linku narzuca Google).
  const navigationOrigin = driverPos ? { lat: driverPos[0], lng: driverPos[1] } : null;
  const mapsUrls = buildRouteUrls(remainingStops, {
    origin: navigationOrigin,
    returnTo: base,
    useCurrentLocation: !navigationOrigin,
  });

  const remainingDistance = live.data?.remaining?.distanceMeters ?? route?.remainingDistanceMeters;
  const remainingDuration = live.data?.remaining?.durationSec ?? route?.remainingDurationSec;
  const lastStopIdx = stops.length - 1;
  const lastEta = etaOf(lastStopIdx)?.etaAt;
  const lastStopEnd = lastEta && stops[lastStopIdx]
    ? new Date(new Date(lastEta).getTime() + (stops[lastStopIdx].serviceMinutes ?? 0) * 60_000)
    : null;
  const returnEta = base
    ? (live.data?.returnEtaAt ? new Date(live.data.returnEtaAt) : (route?.plannedEndAt ? new Date(route.plannedEndAt) : null))
    : null;
  const returnIsLive = !!(base && live.data?.returnEtaAt);
  const endsAt = base ? returnEta : lastStopEnd;

  // Cel po bieżącym przystanku: kolejny nieukończony przystanek z lokalizacją, a na końcu siedziba (powrót).
  const followingStop = nextIdx >= 0
    ? stops.slice(nextIdx + 1).find((s) => !s.completedAt && stopNavUrl(s, navApp))
    : null;
  const followingTarget = followingStop || base;
  const followingUrl = followingTarget ? stopNavUrl(followingTarget, navApp) : null;
  const nextEta = nextIdx >= 0 ? etaOf(nextIdx) : null;
  const arrivedAt = nextStop ? (nextEta?.arrivedAt || nextStop.arrivedAt) : null;
  const onSiteMs = arrivedAt ? Math.max(0, now - new Date(arrivedAt).getTime()) : null;

  // ── Widoki zastępcze ───────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-paper text-slate-400">
        <Loader2 className="animate-spin" size={30} />
      </div>
    );
  }

  if (error && !route) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-paper px-6 text-center">
        <TriangleAlert className="mb-3 text-red-500" size={32} />
        <p className="mb-5 max-w-xs text-ink">{error}</p>
        <div className="flex gap-2">
          <button onClick={() => { setLoading(true); loadRoute(); }} className="btn btn-secondary min-h-[48px]">Spróbuj ponownie</button>
          <Link to="/driver" className="btn btn-primary min-h-[48px]">Wróć do listy</Link>
        </div>
      </div>
    );
  }

  if (!route) return null;

  const showNextCard = isActive && !allDone && nextStop;

  return (
    <div className="min-h-dvh bg-paper pb-[env(safe-area-inset-bottom)]">
      <DriverHeader
        title={route.title}
        subtitle={`${completedCount} z ${stops.length} przystanków`}
        banner={<TrackingBanner premium={premium} routeActive={isActive} onStart={tracking.startNow} />}
        left={
          <button
            onClick={() => navigate('/driver')}
            className="-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-white hover:bg-white/10"
            aria-label="Wróć do listy tras"
          >
            <ArrowLeft size={22} />
          </button>
        }
      />
      <div className="bg-rail pb-3">
        <div className="mx-auto max-w-3xl px-4">
          <StopsProgress total={stops.length} done={completedCount} />
        </div>
      </div>

      <main className="mx-auto max-w-3xl space-y-4 px-4 pb-10 pt-4">
        {/* Plan basic: śledzenie jest funkcją Premium (mapa i odhaczanie działają) */}
        {!premium && !isClosed && <GpsLockedPanel />}

        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-semibold text-red-700">
            {error}
          </div>
        )}

        {/* Start trasy */}
        {isPlanned && (
          <section className="overflow-hidden rounded-xl border-2 border-ink bg-surface" aria-label="Rozpocznij trasę">
            <div className="bg-[#121212] px-4 py-2 text-signal">
              <h2 className="text-[13px] font-extrabold uppercase tracking-[0.06em] [font-stretch:80%]">Gotowa do startu</h2>
            </div>
            <div className="space-y-3 px-4 pb-4 pt-3">
              <RouteSummaryLine route={route} />
              <p className="text-sm text-slate-600">
                {premium
                  ? 'Po starcie Twoja lokalizacja jest przekazywana dyspozytorowi do końca trasy. Trzymaj aplikację na wierzchu i nie blokuj telefonu.'
                  : 'Po starcie możesz odhaczać przystanki, a dyspozytor widzi postęp trasy.'}
              </p>
              <button
                onClick={handleStartRoute}
                disabled={starting}
                className="btn btn-primary min-h-[56px] w-full text-base"
              >
                {starting ? <Loader2 size={20} className="animate-spin" /> : <Play size={20} />}
                Rozpocznij trasę
              </button>
            </div>
          </section>
        )}

        {isClosed && (
          <section className="rounded-xl border-2 border-ink bg-surface p-5" aria-label="Trasa zamknięta">
            <p className="flex items-center gap-2 text-xl font-extrabold text-ink">
              {route.status === 'zakonczona' ? <><PartyPopper size={24} /> Trasa zakończona</> : <><Ban size={24} /> Trasa anulowana</>}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {route.status === 'zakonczona'
                ? `Odhaczono ${completedCount} z ${stops.length} przystanków. Dziękujemy!`
                : 'Dyspozytor anulował tę trasę. Śledzenie lokalizacji zostało wyłączone.'}
            </p>
            <Link to="/driver" className="btn btn-primary mt-4 min-h-[52px] w-full">Wróć do listy tras</Link>
          </section>
        )}

        {/* Koniec trasy */}
        {isActive && allDone && (
          <section className="overflow-hidden rounded-xl border-2 border-ink bg-signal p-5 text-[#121212]">
            <p className="flex items-center gap-2 text-xl font-extrabold">
              <PartyPopper size={24} /> Wszystkie przystanki odhaczone
            </p>
            {base ? (
              <>
                <p className="mt-1 text-sm font-semibold">
                  Wróć do siedziby: {base.name || 'siedziba firmy'}{formatAddress(base) ? ` — ${formatAddress(base)}` : ''}.
                  {returnEta && (
                    <> {returnIsLive ? 'Powrót ok.' : 'Planowany powrót'} <span className="num num-md">{formatClock(returnEta)}</span>.</>
                  )}
                </p>
                {stopNavUrl(base, navApp) && (
                  <a
                    href={stopNavUrl(base, navApp)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn mt-4 min-h-[56px] w-full border-[#121212] bg-surface text-base text-ink hover:bg-white"
                  >
                    <Navigation size={20} />
                    Nawiguj do siedziby
                  </a>
                )}
                <p className="mt-3 text-sm font-semibold">Zakończ trasę po powrocie albo wcześniej, jeśli dyspozytor tego nie wymaga.</p>
              </>
            ) : (
              <p className="mt-1 text-sm font-semibold">Dobra robota. Zakończ trasę, żeby dyspozytor widział, że jesteś po wszystkim.</p>
            )}
            <button
              onClick={handleFinishRoute}
              disabled={finishing}
              className="btn mt-4 min-h-[56px] w-full border-[#121212] bg-[#121212] text-base text-white hover:bg-[#2a2a2a]"
            >
              {finishing ? <Loader2 size={20} className="animate-spin" /> : <Flag size={20} />}
              Zakończ trasę
            </button>
          </section>
        )}

        {/* Następny przystanek */}
        {showNextCard && (
          <section className="overflow-hidden rounded-xl border-2 border-ink bg-signal text-[#121212]" aria-label="Następny przystanek">
            <div className="flex items-center justify-between gap-3 bg-[#121212] px-4 py-2 text-signal">
              <h2 className="text-[13px] font-extrabold uppercase tracking-[0.06em] [font-stretch:80%]">Następny przystanek</h2>
              <p className="num num-md">{nextIdx + 1}/{stops.length}</p>
            </div>
            <div className="px-4 pb-4 pt-3">
              <h3 className="text-[26px] font-extrabold leading-[1.1] [font-stretch:88%]">{nextStop.title || nextStop.city}</h3>
              <p className="mt-1.5 flex items-start gap-1.5 text-base font-semibold leading-snug">
                <MapPin size={18} className="mt-0.5 shrink-0" /> {formatAddress(nextStop) || '(brak adresu)'}
              </p>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-bold">
                {(nextEta?.etaAt || nextStop.plannedArrivalAt) && !arrivedAt && (
                  <span>
                    {nextEta?.etaAt ? 'Dojazd ok.' : 'Plan:'}{' '}
                    <span className="num num-md">{formatClock(nextEta?.etaAt || nextStop.plannedArrivalAt)}</span>
                    {nextEta?.delayMin != null && nextEta.etaAt && (
                      <span className="ml-1.5 rounded bg-[#121212] px-1.5 py-0.5 text-xs text-signal">{formatDelay(nextEta.delayMin)}</span>
                    )}
                  </span>
                )}
                {nextStop.serviceMinutes != null && (
                  <span className="inline-flex items-center gap-1"><Timer size={14} /> pobyt {formatMinutes(nextStop.serviceMinutes)}</span>
                )}
                {nextStop.amount != null && (
                  <span>Do pobrania: <span className="num num-md">{nextStop.amount} zł</span></span>
                )}
              </div>

              {arrivedAt && (
                <p className="mt-3 flex items-center gap-2 rounded-lg border-2 border-[#121212] bg-white px-3 py-2 text-sm font-extrabold">
                  <MapPin size={16} /> Jesteś na miejscu od <span className="num num-md">{formatClock(arrivedAt)}</span>
                  <span className="font-bold text-slate-600">({formatDuration((onSiteMs || 0) / 1000)})</span>
                </p>
              )}

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <a
                  href={stopNavUrl(nextStop, navApp) || undefined}
                  target="_blank"
                  rel="noreferrer"
                  className="btn min-h-[52px] border-[#121212] bg-[#121212] text-[15px] text-white hover:bg-[#2a2a2a]"
                >
                  <Navigation size={18} /> Nawiguj
                </a>
                {nextStop.phone ? (
                  <a
                    href={`tel:${nextStop.phone.replace(/\s/g, '')}`}
                    className="btn min-h-[52px] border-[#121212] bg-white text-[15px] text-[#121212] hover:bg-slate-100"
                  >
                    <Phone size={18} /> Zadzwoń
                  </a>
                ) : (
                  <span className="grid min-h-[52px] place-items-center rounded-md border-2 border-dashed border-[#121212]/40 text-sm font-semibold opacity-70">
                    brak telefonu
                  </span>
                )}
                {followingUrl && (
                  <button
                    onClick={() => deliverAndNavigate(nextIdx, followingUrl)}
                    disabled={pendingIdx === nextIdx}
                    className="btn col-span-2 min-h-[56px] border-[#121212] bg-white text-base text-[#121212] hover:bg-slate-100"
                  >
                    {pendingIdx === nextIdx ? <Loader2 size={20} className="animate-spin" /> : <Check size={22} strokeWidth={3} />}
                    {followingStop ? 'Dostarczone i nawiguj dalej' : 'Dostarczone i nawiguj do siedziby'}
                  </button>
                )}
                <button
                  onClick={() => toggleStop(nextIdx)}
                  disabled={pendingIdx === nextIdx}
                  className={`btn col-span-2 border-[#121212] bg-white text-[#121212] hover:bg-slate-100 ${followingUrl ? 'min-h-[44px] text-sm' : 'min-h-[56px] text-base'}`}
                >
                  {!followingUrl && (pendingIdx === nextIdx ? <Loader2 size={20} className="animate-spin" /> : <Check size={22} strokeWidth={3} />)}
                  {followingUrl ? 'Tylko dostarczone' : 'Dostarczone'}
                </button>
              </div>

              <div className="mt-3 flex items-center gap-2 text-xs font-bold" role="group" aria-label="Aplikacja nawigacyjna">
                <span className="opacity-70">Nawigacja:</span>
                {NAV_APPS.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => chooseNavApp(app.id)}
                    aria-pressed={navApp === app.id}
                    className={`min-h-[36px] rounded-md border-2 px-2.5 ${
                      navApp === app.id ? 'border-[#121212] bg-[#121212] text-signal' : 'border-[#121212]/40 hover:border-[#121212]'
                    }`}
                  >
                    {app.label}
                  </button>
                ))}
              </div>
              {premium && (
                <p className="mt-2 text-xs font-semibold opacity-75">
                  Po otwarciu nawigacji wróć do tej aplikacji — śledzenie działa najlepiej, gdy jest na wierzchu.
                </p>
              )}
            </div>
          </section>
        )}

        {/* Mapka */}
        <div className="card overflow-hidden">
          <div className="h-72">
            <MapContainer
              center={driverPos || stopPoints[0] || POLAND_CENTER}
              zoom={stopPoints.length > 1 ? 11 : 13}
              style={{ height: '100%', width: '100%' }}
              scrollWheelZoom
              zoomControl={false}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <ZoomControl position="bottomright" />
              {displayedRoutePath.length > 1 && (
                <>
                  <Polyline positions={displayedRoutePath} pathOptions={ROUTE_CASING} />
                  <Polyline positions={displayedRoutePath} pathOptions={ROUTE_CORE} />
                </>
              )}
              {trail.gaps.map((gap, i) => <Polyline key={`g${i}`} positions={gap} pathOptions={GAP_STYLE} />)}
              {trail.segments.filter((segment) => segment.length > 1).map((segment, i) => (
                <span key={`t${i}`}>
                  <Polyline positions={segment} pathOptions={TRACK_CASING} />
                  <Polyline positions={segment} pathOptions={TRACK_CORE} />
                </span>
              ))}
              {validStops.map(({ stop, index }) => (
                <Marker
                  key={index}
                  position={[stop.lat, stop.lng]}
                  icon={makeStopIcon(index, { done: !!stop.completedAt, first: index === 0 })}
                  zIndexOffset={500}
                >
                  <Popup>
                    <p className="text-[15px] font-extrabold leading-tight">{index + 1}. {stop.title || stop.city}</p>
                    <p className="mt-1 text-xs text-slate-500">{formatAddress(stop)}</p>
                  </Popup>
                </Marker>
              ))}
              {basePoint && (
                <Marker position={basePoint} icon={makeHeadquartersIcon()} zIndexOffset={400}>
                  <Popup>
                    <p className="text-[15px] font-extrabold leading-tight">{base.name || 'Siedziba firmy'}</p>
                    <p className="mt-1 text-xs text-slate-500">Powrót po ostatnim przystanku</p>
                  </Popup>
                </Marker>
              )}
              {driverPos && (
                <Marker position={driverPos} icon={makeVehicleIcon({ heading, freshness })} zIndexOffset={1000}>
                  <Popup>
                    <p className="font-extrabold">Twoja pozycja</p>
                    {localFix?.accuracy ? (
                      <p className="text-xs text-slate-500">dokładność: ±{Math.round(localFix.accuracy)} m</p>
                    ) : null}
                  </Popup>
                </Marker>
              )}
            </MapContainer>
          </div>
        </div>

        {/* Dystanse i czas do końca */}
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { label: 'Przebyte', value: formatDistance(route.distanceTraveledMeters ?? 0) },
            { label: 'Cała trasa', value: formatDistance(route.routeDistanceMeters) },
            { label: 'Do końca', value: formatDistance(remainingDistance), strong: true },
          ].map((m) => (
            <div key={m.label} className={`card px-2 py-3 text-center ${m.strong ? 'border-ink' : ''}`}>
              <p className="text-[11px] font-bold text-slate-500">{m.label}</p>
              <p className="num num-lg mt-1.5 text-ink">{m.value}</p>
            </div>
          ))}
        </div>
        {isActive && (remainingDuration != null || endsAt) && (
          <p className="-mt-1 text-center text-xs text-slate-500">
            {remainingDuration != null && <>Jazda do końca ok. <b className="text-ink">{formatDuration(remainingDuration)}</b></>}
            {endsAt && <> · {base ? 'powrót do siedziby' : 'koniec trasy'} ok. <b className="num num-sm text-ink">{formatClock(endsAt)}</b></>}
            {' '}(szacunkowo, bez korków)
          </p>
        )}

        {isActive && mapsUrls.length > 0 && (
          <a
            href={mapsUrls[0]}
            target="_blank"
            rel="noreferrer"
            className="btn btn-secondary min-h-[52px] w-full text-[15px]"
          >
            <Navigation size={18} />
            Otwórz kolejne przystanki w Google Maps
            <ExternalLink size={15} className="opacity-60" />
          </a>
        )}

        {/* Lista przystanków: schemat linii */}
        <section aria-label="Przystanki">
          <h2 className="mb-2 px-1 text-base font-extrabold text-ink">Przystanki</h2>
          <ul className="overflow-hidden rounded-xl border border-slate-200 bg-surface">
            {stops.map((stop, idx) => {
              const done = !!stop.completedAt;
              const isNext = idx === nextIdx && isActive;
              const eta = etaOf(idx);
              const stay = stop.arrivedAt && stop.completedAt
                ? Math.max(0, Math.round((new Date(stop.completedAt) - new Date(stop.arrivedAt)) / 1000))
                : null;
              return (
                <li
                  key={idx}
                  className={`flex items-stretch border-b border-slate-200 last:border-b-0 ${isNext ? 'bg-signal-soft' : ''}`}
                >
                  <StationNode label={idx + 1} first={idx === 0} last={idx === stops.length - 1 && !base} />
                  <div className={`min-w-0 flex-1 py-3 pr-2 ${done ? 'opacity-60' : ''}`}>
                    <p className={`text-[15px] font-extrabold leading-tight text-ink ${done ? 'line-through' : ''}`}>
                      {stop.title || stop.city}
                    </p>
                    <p className="mt-0.5 text-[13px] text-slate-600">{formatAddress(stop) || '(brak adresu)'}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      {!done && (eta?.etaAt || stop.plannedArrivalAt) && (
                        <span className="text-slate-600">
                          {eta?.etaAt ? 'ok.' : 'plan'} <span className="num num-sm text-ink">{formatClock(eta?.etaAt || stop.plannedArrivalAt)}</span>
                          {eta?.delayMin != null && eta.etaAt && (
                            <span className={`ml-1 font-bold ${delayTone(eta.delayMin)}`}>{formatDelay(eta.delayMin)}</span>
                          )}
                        </span>
                      )}
                      {stop.phone && (
                        <a href={`tel:${stop.phone}`} className="link inline-flex items-center gap-1 font-bold tabular-nums">
                          <Phone size={12} /> {stop.phone}
                        </a>
                      )}
                      {stop.amount != null && <span className="num num-sm text-slate-600">{stop.amount} zł</span>}
                      {done && (
                        <span className="inline-flex items-center gap-1 font-bold text-green-700">
                          <Check size={12} strokeWidth={3} /> {formatClock(stop.completedAt)}
                          {stay != null && <span className="font-normal text-slate-500">({formatDuration(stay)} na miejscu)</span>}
                        </span>
                      )}
                    </div>
                  </div>
                  {isActive && (
                    <button
                      onClick={() => toggleStop(idx)}
                      disabled={pendingIdx === idx}
                      className={`m-2 grid h-12 w-12 shrink-0 place-items-center self-center rounded-lg border-2 transition-colors ${
                        done
                          ? 'border-slate-300 bg-slate-100 text-slate-600 hover:border-ink'
                          : 'border-ink bg-surface text-ink hover:bg-signal'
                      }`}
                      aria-label={done ? `Cofnij odhaczenie: ${stop.title || stop.city}` : `Odhacz jako dostarczone: ${stop.title || stop.city}`}
                      title={done ? 'Cofnij odhaczenie' : 'Odhacz jako dostarczone'}
                    >
                      {pendingIdx === idx ? (
                        <Loader2 size={20} className="animate-spin" />
                      ) : done ? (
                        <Undo2 size={20} />
                      ) : (
                        <Check size={24} strokeWidth={3} />
                      )}
                    </button>
                  )}
                </li>
              );
            })}
            {base && (
              <li className={`flex items-stretch ${isActive && allDone ? 'bg-signal-soft' : ''}`}>
                <StationNode variant="hq" last />
                <div className="min-w-0 flex-1 py-3 pr-3">
                  <p className="text-[15px] font-extrabold leading-tight text-ink">Powrót do siedziby</p>
                  <p className="mt-0.5 text-[13px] text-slate-600">{base.name ? `${base.name} · ` : ''}{formatAddress(base)}</p>
                  {(returnEta || route.returnLegDurationSec > 0) && (
                    <p className="mt-1.5 text-xs text-slate-600">
                      {returnEta && (
                        <span>{returnIsLive ? 'ok.' : 'plan'} <span className="num num-sm text-ink">{formatClock(returnEta)}</span></span>
                      )}
                      {route.returnLegDurationSec > 0 && (
                        <span>{returnEta ? ' · ' : ''}dojazd {formatDuration(route.returnLegDurationSec)}
                          {route.returnLegDistanceMeters > 0 ? ` · ${formatDistance(route.returnLegDistanceMeters)}` : ''}</span>
                      )}
                    </p>
                  )}
                </div>
              </li>
            )}
          </ul>
        </section>
      </main>

      <TrackingNoticeModal open={tracking.noticeOpen} onAccept={tracking.acceptNotice} onCancel={tracking.cancelNotice} />
    </div>
  );
}

// Wersja panelu GPS dla planu basic — wygaszona z plakietką Premium.
// Mapa, start/koniec trasy i odhaczanie przystanków działają nadal (nie są premium-only).
function GpsLockedPanel() {
  return (
    <div className="rounded-xl border border-slate-300 bg-signal-soft p-3.5">
      <div className="flex items-center gap-2">
        <Satellite size={17} className="text-slate-500" />
        <span className="flex-1 text-sm font-extrabold text-ink">Śledzenie GPS</span>
        <PremiumBadge />
      </div>
      <div className="mt-2.5 flex items-start gap-2.5">
        <Lock size={15} className="mt-0.5 shrink-0 text-ink" />
        <div>
          <p className="text-sm font-bold text-ink">Wysyłanie lokalizacji jest dostępne w planie Premium</p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
            Twoja firma korzysta z planu podstawowego. Mapa, start i koniec trasy oraz odhaczanie przystanków działają,
            ale wysyłanie pozycji GPS do dyspozytora jest wyłączone.
          </p>
        </div>
      </div>
    </div>
  );
}
