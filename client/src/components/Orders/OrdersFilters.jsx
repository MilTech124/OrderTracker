import { useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { STATUS_COLOR, STATUS_LABEL, STATUS_LIST } from '../../lib/statusColors.js';
import { URGENCY_LABEL, URGENCY_LEVELS } from '../../lib/urgency.js';
import { readableOn } from '../../lib/color.js';

/** Komórka statusu — filtr, który po wybraniu przyjmuje kolor statusu. */
function StatusCell({ label, count, color, active, onClick }) {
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
      className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border-2 px-2.5 text-[13px] font-bold transition-colors ${
        active ? '' : 'border-slate-200 bg-surface text-slate-700 hover:border-slate-400'
      }`}
    >
      {color && !active && <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: color }} />}
      {label}
      <span className="num num-sm opacity-90">{count}</span>
    </button>
  );
}

export default function OrdersFilters({
  search, onSearch,
  status, onStatus, statusCounts,
  urgency, onUrgency, urgencyCounts, urgencyColors,
  admin = null, // { users, userId, onUser, date, onDate }
  activeCount, onClear,
}) {
  const [showMore, setShowMore] = useState(false);
  const extraActive = admin ? [admin.userId, admin.date].filter(Boolean).length : 0;

  return (
    <div className="space-y-3 border-b border-slate-200 bg-surface p-3 sm:p-4">
      <div className="flex gap-2">
        <label className="relative block min-w-0 flex-1">
          <span className="sr-only">Szukaj zamówień</span>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Szukaj zamówień…"
            className="input pl-9"
          />
        </label>
        {admin && (
          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            aria-expanded={showMore}
            className={`btn relative shrink-0 ${showMore || extraActive ? 'btn-dark' : 'btn-secondary'}`}
          >
            <SlidersHorizontal size={16} />
            <span className="hidden sm:inline">Filtry</span>
            {extraActive > 0 && (
              <span className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-signal text-[11px] font-extrabold text-[#121212] ring-2 ring-surface">
                {extraActive}
              </span>
            )}
          </button>
        )}
      </div>

      {admin && showMore && (
        <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
          <div>
            <label className="label">Użytkownik</label>
            <select className="input" value={admin.userId} onChange={(e) => admin.onUser(e.target.value)}>
              <option value="">Wszyscy</option>
              {admin.users.map((u) => (
                <option key={u.id} value={u.id}>{u.fullName || u.email}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Data dostawy</label>
            <input type="date" className="input" value={admin.date} onChange={(e) => admin.onDate(e.target.value)} />
          </div>
        </div>
      )}

      <div className="-mx-3 overflow-x-auto px-3 pb-0.5 sm:mx-0 sm:overflow-visible sm:px-0">
        <div className="flex min-w-max gap-2 sm:min-w-0 sm:flex-wrap">
          <StatusCell label="Wszystkie" count={statusCounts.all} active={!status} onClick={() => onStatus('')} />
          {STATUS_LIST.map((s) => (
            <StatusCell
              key={s}
              label={STATUS_LABEL[s]}
              count={statusCounts[s] ?? 0}
              color={STATUS_COLOR[s]}
              active={status === s}
              onClick={() => onStatus(status === s ? '' : s)}
            />
          ))}
        </div>
      </div>

      <div className={`flex flex-wrap items-center gap-1.5 ${Object.values(urgencyCounts).some(Boolean) || urgency || activeCount ? '' : 'hidden'}`}>
        <span className="col-head mr-1 text-slate-500">Pilność</span>
        {URGENCY_LEVELS.map((lvl) => {
          const active = urgency === lvl;
          if (!active && !urgencyCounts[lvl]) return null;
          return (
            <button
              key={lvl}
              type="button"
              aria-pressed={active}
              onClick={() => onUrgency(active ? '' : lvl)}
              className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-bold transition-colors ${
                active
                  ? 'border-ink bg-ink text-surface'
                  : 'border-slate-200 bg-surface text-slate-700 hover:border-slate-400'
              }`}
            >
              <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: urgencyColors[lvl] }} />
              {URGENCY_LABEL[lvl]}
              <span className="num num-sm opacity-80">{urgencyCounts[lvl] ?? 0}</span>
            </button>
          );
        })}
        {activeCount > 0 && (
          <button type="button" onClick={onClear} className="btn btn-ghost btn-sm ml-auto text-slate-600">
            <X size={14} /> Wyczyść filtry
          </button>
        )}
      </div>
    </div>
  );
}
