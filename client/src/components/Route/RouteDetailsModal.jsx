import { useEffect, useMemo, useState } from 'react';
import {
  Navigation, Share2, MessageCircle, ClipboardCheck, Check, ChevronDown,
  Truck, UserRound, Calendar, Banknote, Timer, Printer,
} from 'lucide-react';
import RouteMap from '../Map/RouteMap.jsx';
import RouteTrackingMap from '../Map/RouteTrackingMap.jsx';
import RouteTrackingInfo from './RouteTrackingInfo.jsx';
import RouteSummaryLine from './RouteSummaryLine.jsx';
import RoutePrintSheet from './RoutePrintSheet.jsx';
import { Modal } from '../ui/Modal.jsx';
import { RouteStatusBadge } from '../ui/Status.jsx';
import Plate from '../ui/Plate.jsx';
import { StationNode } from './RouteStopsList.jsx';
import StopProof from './StopProof.jsx';
import { api } from '../../lib/api.js';
import { buildRouteStages, formatAddress } from '../../lib/googleMapsLink.js';
import { buildShareText } from '../../lib/routeShare.js';
import { stopNavUrl, getNavApp } from '../../lib/navigation.js';
import { formatClock, formatDistance, formatDuration, formatMinutes } from '../../lib/format.js';
import { plural } from '../../lib/pl.js';
import { useRouteTrack } from '../../lib/useRouteTrack.js';
import { useCompany } from '../../context/CompanyContext.jsx';

export default function RouteDetailsModal({ route, onClose }) {
  const { premium } = useCompany();
  const [completedStages, setCompletedStages] = useState([]);
  const [shareStatus, setShareStatus] = useState('idle');
  // Lista tras jest „chuda” (bez geometrii) — pełne dane trasy dociągamy przy otwarciu.
  const [full, setFull] = useState(null);

  useEffect(() => {
    setFull(null);
    if (!route?.id) return undefined;
    let cancelled = false;
    api.get(`/routes/${route.id}`)
      .then((r) => { if (!cancelled) setFull(r.data); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [route?.id]);

  const data = full || route;

  // RouteMap i listy wymagają pola `id` — snapshoty mają tylko `orderId`
  const stops = useMemo(
    () => (data?.stops || []).map((s, i) => ({ ...s, id: s.orderId || `stop-${i}` })),
    [data],
  );
  const stages = useMemo(
    () => buildRouteStages(stops, {
      origin: data?.startPoint,
      returnTo: data?.returnToBase ? data?.startPoint : null,
    }),
    [stops, data?.startPoint, data?.returnToBase],
  );
  const isMultiStage = stages.length > 1;
  const showReturn = !!data?.returnToBase && !!data?.startPoint;

  const shareText = useMemo(
    () => buildShareText(stages, stops, {
      title: data?.title,
      driverName: data?.driver?.fullName || data?.driver?.email,
    }),
    [stages, stops, data],
  );

  const live = !!(data?.driver && data?.status === 'w_realizacji');
  // Jedno odpytywanie dla mapy i panelu (co 15 s, pauza gdy karta ukryta).
  const track = useRouteTrack(data?.id, { enabled: live && premium, intervalMs: 15000 });

  if (!route) return null;

  const nextIdx = stages.findIndex((_, i) => !completedStages.includes(i));

  function openStage(index) {
    const stage = stages[index];
    if (!stage) return;
    window.open(stage.url, '_blank', 'noopener');
    if (!completedStages.includes(index)) setCompletedStages((p) => [...p, index]);
  }
  function openNextStage() {
    openStage(nextIdx === -1 ? 0 : nextIdx);
  }

  async function handleShare() {
    if (!stops.length) return;
    if (navigator.share) {
      try { await navigator.share({ title: data.title, text: shareText }); } catch { /* anulowane */ }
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

  const dwell = (stop) => (stop.arrivedAt && stop.completedAt
    ? Math.max(0, Math.round((new Date(stop.completedAt) - new Date(stop.arrivedAt)) / 1000))
    : null);

  return (
    <>
    <Modal
      onClose={onClose}
      title={data.title}
      size="xl"
      footer={
        <>
          {/* Uwagi do zamówień dochodzą dopiero z pełnych danych trasy — do tego czasu wydruk jest wyłączony. */}
          <button
            onClick={() => window.print()}
            disabled={!full || !stops.length}
            className="btn btn-secondary flex-1 sm:flex-none"
            title="Wydrukuj trasę dla kierowcy"
          >
            <Printer size={16} /> Drukuj
          </button>
          <button onClick={handleShare} className="btn btn-secondary flex-1 sm:flex-none">
            {shareStatus === 'copied'
              ? <><ClipboardCheck size={16} className="text-green-600" /> Skopiowano</>
              : <><Share2 size={16} /> Udostępnij</>}
          </button>
          <button onClick={handleWhatsApp} className="btn border-[#25D366] bg-[#25D366] text-[#0b2a16] hover:brightness-95 flex-1 sm:flex-none">
            <MessageCircle size={16} /> WhatsApp
          </button>
        </>
      }
    >
      {/* Meta + nawigacja */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-5 py-3.5">
        <RouteStatusBadge status={data.status} />
        {data.vehicle && (
          <span className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <Truck size={14} /> {data.vehicle.name} <Plate value={data.vehicle.plate} />
          </span>
        )}
        {data.driver && (
          <span className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
            <UserRound size={14} /> {data.driver.fullName || data.driver.email}
          </span>
        )}
        {data.plannedDate && (
          <span className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
            <Calendar size={14} />
            <span className="tabular-nums">{new Date(data.plannedDate).toLocaleDateString('pl-PL')}</span>
          </span>
        )}
        {data.totalAmount > 0 && (
          <span className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
            <Banknote size={14} />
            <span className="num num-sm">{data.totalAmount.toLocaleString('pl-PL')} zł</span>
          </span>
        )}
        {stops.length > 0 && (
          <button onClick={openNextStage} className="btn btn-primary btn-sm ml-auto" title="Otwórz w Google Maps">
            <Navigation size={15} />
            {isMultiStage ? `Etap ${(nextIdx === -1 ? 0 : nextIdx) + 1}/${stages.length}` : 'Nawiguj'}
          </button>
        )}
      </div>

      <RouteSummaryLine route={data} className="px-5 pb-3.5" />

      {/* Mapa */}
      <div className="h-64 border-y border-slate-200 md:h-80">
        {live && premium ? (
          <RouteTrackingMap route={{ ...data, stops }} trackData={track.data} />
        ) : (
          <RouteMap
            stops={stops}
            startPoint={data.startPoint}
            routeCoordinates={data.plannedRouteCoordinates || []}
            backgroundOrders={[]}
            interactive={false}
          />
        )}
      </div>

      {/* Śledzenie kierowcy */}
      {live && (
        <div className="px-5 pt-4">
          <RouteTrackingInfo
            data={track.data}
            loading={track.loading}
            error={track.error}
            onReload={track.reload}
            locked={!premium || track.locked}
          />
        </div>
      )}

      {/* Etapy w Google Maps (dodatek — trasa w aplikacji nie ma limitu przystanków) */}
      {isMultiStage && (
        <details className="px-5 pt-4 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex min-h-[36px] cursor-pointer list-none items-center gap-2 text-xs font-bold text-slate-600">
            <Navigation size={14} className="shrink-0" />
            <span className="flex-1">Podgląd w Google Maps: {stages.length} {plural(stages.length, 'etap', 'etapy', 'etapów')}</span>
            <ChevronDown size={14} className="shrink-0" />
          </summary>
          <p className="mt-2 text-xs leading-snug text-slate-500">
            Google Maps przyjmuje maksymalnie 10 punktów w jednym linku, dlatego podgląd jest podzielony na etapy.
            Kierowca w aplikacji nawiguje do każdego przystanku po kolei — bez limitu.
          </p>
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {stages.map((stage, idx) => {
              const isDone = completedStages.includes(idx);
              const isNext = idx === nextIdx;
              return (
                <button
                  key={idx}
                  onClick={() => openStage(idx)}
                  className={`flex min-h-[44px] items-center gap-2.5 rounded-lg border-2 px-3 text-left text-sm font-bold transition-colors ${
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
          </div>
        </details>
      )}

      {/* Przystanki jako schemat linii */}
      <div className="p-5">
        <p className="label">Przystanki ({stops.length})</p>
        <ul className="overflow-hidden rounded-lg border border-slate-200">
          {stops.map((stop, idx) => {
            const name = [stop.firstName, stop.lastName].filter(Boolean).join(' ');
            const stay = dwell(stop);
            const navUrl = stopNavUrl(stop, getNavApp());
            return (
              <li key={idx} className="flex items-stretch border-b border-slate-200 bg-surface last:border-b-0">
                <StationNode label={idx + 1} first={idx === 0} last={idx === stops.length - 1 && !showReturn} />
                <div className="min-w-0 flex-1 py-2.5 pr-3">
                  <p className="truncate text-sm font-bold text-ink">{stop.title}{name ? ` — ${name}` : ''}</p>
                  <p className="truncate text-xs text-slate-500">{formatAddress(stop) || '(brak adresu)'}</p>
                  {(stop.plannedArrivalAt || stop.serviceMinutes != null || stop.completedAt) && (
                    <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-600">
                      {stop.plannedArrivalAt && (
                        <span title="Planowany przyjazd (szacunek)">plan <span className="num num-sm text-ink">~{formatClock(stop.plannedArrivalAt)}</span></span>
                      )}
                      {stop.serviceMinutes != null && (
                        <span className="inline-flex items-center gap-1"><Timer size={12} className="text-slate-400" />{formatMinutes(stop.serviceMinutes)} na miejscu</span>
                      )}
                      {stop.completedAt && (
                        <span className="inline-flex items-center gap-1 font-bold text-green-700">
                          <Check size={12} strokeWidth={3} /> <span className="num num-sm">{formatClock(stop.completedAt)}</span>
                          {stay != null && <span className="font-normal text-slate-500">(na miejscu {formatDuration(stay)})</span>}
                        </span>
                      )}
                    </p>
                  )}
                  <StopProof routeId={data.id} stopIndex={idx} stop={stop} />
                </div>
                {navUrl && (
                  <a
                    href={navUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="grid w-9 shrink-0 place-items-center text-slate-400 hover:text-ink"
                    title="Nawiguj do tego przystanku"
                    aria-label={`Nawiguj do przystanku ${idx + 1}`}
                  >
                    <Navigation size={16} />
                  </a>
                )}
                {stop.phone && (
                  <a
                    href={`tel:${stop.phone.replace(/\s/g, '')}`}
                    className="link flex shrink-0 items-center pr-3 text-xs font-bold tabular-nums"
                  >
                    {stop.phone}
                  </a>
                )}
              </li>
            );
          })}
          {showReturn && (
            <li className="flex items-stretch bg-slate-50">
              <StationNode variant="hq" last />
              <div className="min-w-0 flex-1 py-2.5 pr-3">
                <p className="truncate text-sm font-bold text-ink">Powrót do siedziby</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-xs text-slate-600">
                  {data.plannedEndAt && (
                    <span title="Planowany powrót (szacunek)">plan <span className="num num-sm text-ink">~{formatClock(data.plannedEndAt)}</span></span>
                  )}
                  {data.returnLegDurationSec > 0 && (
                    <span>dojazd {formatDuration(data.returnLegDurationSec)}{data.returnLegDistanceMeters > 0 ? ` · ${formatDistance(data.returnLegDistanceMeters)}` : ''}</span>
                  )}
                </p>
              </div>
            </li>
          )}
        </ul>
      </div>
    </Modal>
    {full && stops.length > 0 && <RoutePrintSheet route={{ ...full, stops }} />}
    </>
  );
}
