import { Clock, Home, Route as RouteIcon, Timer } from 'lucide-react';
import { formatClock, formatDistance, formatDuration } from '../../lib/format.js';

/**
 * Podsumowanie wyliczeń trasy: dystans · jazda · czas na miejscu · godziny wyjazdu i końca.
 * Dane liczy serwer przy zapisie trasy (czasy szacunkowe, bez korków). Trasy zapisane przed
 * wprowadzeniem harmonogramu nie mają tych pól — wtedy komponent nic nie pokazuje.
 */
export default function RouteSummaryLine({ route, compact = false, className = '' }) {
  const distance = route.routeDistanceMeters;
  const drive = route.routeDurationSec;
  const service = route.routeServiceSec;
  if (distance == null && drive == null) return null;

  const total = drive != null && service != null ? drive + service : null;
  const estimate = route.planEngine === 'estimate';

  if (compact) {
    return (
      <p className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 ${className}`}>
        {distance != null && (
          <span className="inline-flex items-center gap-1"><RouteIcon size={13} className="text-slate-400" />
            <span className="num num-sm text-ink">{formatDistance(distance)}</span>
          </span>
        )}
        {total != null ? (
          <span className="inline-flex items-center gap-1" title="Jazda + czas na miejscu (szacunkowo, bez korków)">
            <Clock size={13} className="text-slate-400" />
            <span className="num num-sm text-ink">{formatDuration(total)}</span>
          </span>
        ) : drive != null && (
          <span className="inline-flex items-center gap-1"><Clock size={13} className="text-slate-400" />
            <span className="num num-sm text-ink">{formatDuration(drive)}</span> jazdy
          </span>
        )}
        {route.plannedStartAt && route.plannedEndAt && (
          <span className="num num-sm text-slate-500">
            {formatClock(route.plannedStartAt)}–{formatClock(route.plannedEndAt)}
          </span>
        )}
        {route.returnToBase && (
          <span className="inline-flex items-center gap-1" title="Dystans i czas obejmują powrót do siedziby">
            <Home size={13} className="text-slate-400" /> z powrotem
          </span>
        )}
        {estimate && <span className="font-semibold text-amber-700">szacunek</span>}
      </p>
    );
  }

  const cells = [
    distance != null && { label: 'Dystans', value: formatDistance(distance), icon: RouteIcon },
    drive != null && { label: 'Jazda', value: formatDuration(drive), icon: Clock },
    service != null && { label: 'Na miejscu', value: formatDuration(service), icon: Timer },
    total != null && { label: 'Razem', value: formatDuration(total), icon: Clock, strong: true },
  ].filter(Boolean);

  return (
    <div className={className}>
      <div className={`grid gap-2 ${cells.length >= 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
        {cells.map(({ label, value, icon: Icon, strong }) => (
          <div key={label} className={`rounded-lg border bg-surface px-2 py-2 text-center ${strong ? 'border-ink' : 'border-slate-200'}`}>
            <p className="flex items-center justify-center gap-1 text-[11px] font-bold text-slate-500"><Icon size={12} /> {label}</p>
            <p className="num num-md mt-1 text-ink">{value}</p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-slate-500">
        {route.plannedStartAt && <>Wyjazd <span className="num num-sm text-ink">{formatClock(route.plannedStartAt)}</span></>}
        {route.plannedEndAt && (
          <>
            {route.plannedStartAt ? ' · ' : ''}{route.returnToBase ? 'powrót' : 'koniec'} ok.{' '}
            <span className="num num-sm text-ink">{formatClock(route.plannedEndAt)}</span>
          </>
        )}
        {(route.plannedStartAt || route.plannedEndAt) ? ' · ' : ''}
        {estimate ? 'szacunek w linii prostej (serwer tras był niedostępny)' : 'czasy szacunkowe, bez korków'}
      </p>
    </div>
  );
}
