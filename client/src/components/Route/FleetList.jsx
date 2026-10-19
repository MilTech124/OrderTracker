import { User, Gauge } from 'lucide-react';
import Plate from '../ui/Plate.jsx';
import { entryKey } from '../Map/FleetMap.jsx';
import { formatClock, formatDelay, relativeTime } from '../../lib/format.js';
import { FRESHNESS_COLOR } from '../../lib/mapIcons.js';

const FRESHNESS_LABEL = { live: 'na żywo', stale: 'nieaktualny', offline: 'brak sygnału', none: 'brak pozycji' };
const FRESHNESS_ORDER = { live: 0, stale: 1, offline: 2, none: 3 };

function delayTone(minutes) {
  if (minutes == null) return 'text-slate-500';
  if (minutes > 10) return 'text-danger';
  if (minutes > 2) return 'text-amber-700';
  return 'text-green-700';
}

/** Posortowana lista pojazdów: najpierw trasy w realizacji (świeże na górze), potem auta z lokalizatorem. */
export function sortFleetEntries(entries) {
  return [...entries].sort((a, b) => {
    if ((a.kind === 'route') !== (b.kind === 'route')) return a.kind === 'route' ? -1 : 1;
    return (FRESHNESS_ORDER[a.freshness] - FRESHNESS_ORDER[b.freshness])
      || String(a.title).localeCompare(String(b.title), 'pl');
  });
}

export default function FleetList({ entries, selectedKey, onSelect, now }) {
  return (
    <ul className="divide-y divide-slate-200">
      {sortFleetEntries(entries).map((entry) => {
        const key = entryKey(entry);
        const selected = key === selectedKey;
        const next = entry.next;
        const pos = entry.position;
        return (
          <li key={key}>
            <button
              type="button"
              onClick={() => onSelect(key)}
              aria-pressed={selected}
              className={`block w-full px-3.5 py-3 text-left transition-colors ${selected ? 'bg-signal-soft' : 'hover:bg-slate-50'}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-ink">{entry.vehicle?.name || entry.title}</p>
                  {entry.vehicle?.plate && <div className="mt-1"><Plate value={entry.vehicle.plate} /></div>}
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-bold text-slate-600">
                  <i className="h-2.5 w-2.5 rounded-full border border-[#121212]" style={{ background: FRESHNESS_COLOR[entry.freshness] }} />
                  {FRESHNESS_LABEL[entry.freshness]}
                </span>
              </div>

              <div className="mt-2 space-y-1 text-xs text-slate-600">
                {entry.kind === 'route' ? (
                  <>
                    <p className="flex items-center gap-1.5">
                      <User size={12} className="shrink-0 text-slate-400" />
                      <span className="truncate">{entry.driver?.fullName || 'brak kierowcy'}</span>
                      <span className="ml-auto shrink-0 font-bold text-ink">
                        <span className="num num-sm">{entry.progress.done}/{entry.progress.total}</span> przyst.
                      </span>
                    </p>
                    {next ? (
                      <p className="truncate">
                        Następny: <b className="text-ink">{next.title}</b>
                        {(next.etaAt || next.plannedAt) && (
                          <>
                            {' · '}
                            <span className="num num-sm text-ink">{formatClock(next.etaAt || next.plannedAt)}</span>
                            {next.etaAt ? '' : ' (plan)'}
                          </>
                        )}
                        {next.delayMin != null && (
                          <span className={`ml-1 font-bold ${delayTone(next.delayMin)}`}>{formatDelay(next.delayMin)}</span>
                        )}
                      </p>
                    ) : (
                      <p className="font-bold text-green-700">
                        {entry.returning ? 'Wraca do siedziby' : 'Wszystkie przystanki odhaczone'}
                        {entry.returning && entry.returnEtaAt && (
                          <> · <span className="num num-sm">{formatClock(entry.returnEtaAt)}</span></>
                        )}
                      </p>
                    )}
                    {next && entry.returnToBase && entry.returnEtaAt && (
                      <p className="truncate">
                        Powrót do siedziby ok. <span className="num num-sm text-ink">{formatClock(entry.returnEtaAt)}</span>
                      </p>
                    )}
                  </>
                ) : (
                  <p>Pojazd bez trasy w realizacji{pos?.ignition === false ? ' · stacyjka wyłączona' : ''}</p>
                )}
                <p className="flex items-center gap-1.5 text-slate-500">
                  <Gauge size={12} className="shrink-0 text-slate-400" />
                  {pos
                    ? <>{pos.speed != null ? `${Math.round(pos.speed * 3.6)} km/h · ` : ''}sygnał {relativeTime(pos.recordedAt, now)}{pos.source === 'device' ? ' · lokalizator' : ''}</>
                    : 'brak pozycji GPS — kierowca jeszcze nie wysłał lokalizacji'}
                </p>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
