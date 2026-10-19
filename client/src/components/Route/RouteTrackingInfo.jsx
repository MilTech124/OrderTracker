import { Satellite, RefreshCw, Loader2, MapPin, Route as RouteIcon, Clock, Lock } from 'lucide-react';
import { PremiumBadge } from '../ui/Status.jsx';
import { formatDistance, formatDuration, relativeTime } from '../../lib/format.js';
import { freshnessOf, FRESHNESS_LABEL } from '../../lib/fleetStatus.js';
import { FRESHNESS_COLOR } from '../../lib/mapIcons.js';

/**
 * Panel statusu śledzenia trasy (prezentacyjny): dane przekazuje wspólny hook useRouteTrack,
 * dzięki czemu mapa i panel nie odpytują serwera osobno.
 * locked=true (plan basic): panel wygaszony z plakietką Premium, bez danych.
 */
export default function RouteTrackingInfo({ data, loading, error, onReload, locked = false }) {
  // Wersja zablokowana (plan basic) — widoczna, ale wygaszona.
  if (locked) {
    return (
      <div className="panel-2 p-3.5">
        <div className="flex items-center gap-2">
          <Satellite size={16} className="text-slate-500" />
          <span className="flex-1 text-sm font-extrabold text-ink">Śledzenie kierowcy</span>
          <PremiumBadge />
        </div>
        <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-slate-300 bg-signal-soft p-3">
          <Lock size={15} className="mt-0.5 shrink-0 text-ink" />
          <div>
            <p className="text-sm font-bold text-ink">Śledzenie GPS na żywo jest dostępne w planie Premium</p>
            <p className="mt-0.5 text-xs text-slate-600">
              Zobaczysz w czasie rzeczywistym pozycję kierowcy, przebyte kilometry i szacowany czas dojazdu.
            </p>
          </div>
        </div>
        <div className="pointer-events-none mt-3 grid grid-cols-3 gap-2 opacity-40" aria-hidden="true">
          <Metric icon={<RouteIcon size={12} />} label="Przebyte" value="—" />
          <Metric icon={<MapPin size={12} />} label="Pozostało" value="—" />
          <Metric icon={<Clock size={12} />} label="Odhaczone" value="—" />
        </div>
      </div>
    );
  }

  const freshness = freshnessOf(data?.lastPositionAt);
  const hasTracking = data && (data.lastPositionAt || (data.track?.length ?? 0) > 0);

  return (
    <div className="panel-2 space-y-3 p-3.5">
      <div className="flex items-center gap-2">
        <Satellite size={16} className="text-slate-500" />
        <span className="flex-1 text-sm font-extrabold text-ink">Śledzenie kierowcy</span>
        {hasTracking && (
          <span
            className={`inline-flex h-6 items-center gap-1.5 rounded-[4px] border px-2 text-xs font-bold ${
              freshness === 'live'
                ? 'border-green-300 bg-green-50 text-green-700'
                : 'border-slate-300 bg-slate-100 text-slate-600'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${freshness === 'live' ? 'animate-pulse' : ''}`}
              style={{ background: FRESHNESS_COLOR[freshness] }}
            />
            {FRESHNESS_LABEL[freshness]}
          </span>
        )}
        <button
          onClick={onReload}
          disabled={loading}
          className="btn btn-ghost btn-icon btn-sm"
          title="Odśwież pozycję"
          aria-label="Odśwież pozycję"
        >
          {loading ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
        </button>
      </div>

      {error && <p className="text-xs font-semibold text-red-600">{error}</p>}

      {!hasTracking && !error && (
        <p className="text-xs leading-relaxed text-slate-500">
          Kierowca jeszcze nie wysłał pozycji GPS. Pozycja pojawi się tutaj, gdy kierowca rozpocznie trasę w swoim
          panelu na telefonie albo auto z lokalizatorem wyśle sygnał.
        </p>
      )}

      {hasTracking && (
        <>
          <div className="grid grid-cols-3 gap-2 text-center">
            <Metric icon={<RouteIcon size={12} />} label="Przebyte" value={formatDistance(data.distanceTraveledMeters)} />
            <Metric
              icon={<MapPin size={12} />}
              label="Pozostało"
              value={formatDistance(data.remainingDistanceMeters ?? data.routeDistanceMeters)}
            />
            <Metric icon={<Clock size={12} />} label="Odhaczone" value={`${data.completedStopsCount ?? 0}/${data.stopsCount ?? 0}`} />
          </div>
          {(data.remainingDurationSec ?? data.routeDurationSec) != null && (
            <p className="text-center text-xs text-slate-500">
              Szacowany czas jazdy od bieżącej pozycji:{' '}
              <strong className="text-ink">{formatDuration(data.remainingDurationSec ?? data.routeDurationSec)}</strong>
            </p>
          )}
          <p className="text-center text-xs text-slate-400">Ostatnia pozycja: {relativeTime(data.lastPositionAt)}</p>
        </>
      )}
    </div>
  );
}

function Metric({ icon, label, value }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-surface px-1 py-2">
      <p className="flex items-center justify-center gap-1 text-[11px] font-bold text-slate-500">
        {icon}
        {label}
      </p>
      <p className="num num-md mt-1 text-ink">{value}</p>
    </div>
  );
}
