import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { STATUS_COLOR, STATUS_LABEL, STATUS_LIST } from '../../lib/statusColors.js';
import { URGENCY_LABEL } from '../../lib/urgency.js';

// Legenda kolorów pinezek. W trybie 'urgency' pokazuje zakresy z aktualnych progów,
// w 'status' etykiety statusów. Na telefonie startuje zwinięta.
export default function MapLegend({ mode, urgency, className = '' }) {
  const [open, setOpen] = useState(() => typeof window === 'undefined' || window.innerWidth >= 768);
  let items;

  if (mode === 'urgency') {
    const { weeksUrgent, weeksSoon, colors } = urgency;
    items = [
      { color: colors.overdue, label: URGENCY_LABEL.overdue },
      { color: colors.urgent, label: `${URGENCY_LABEL.urgent} (< ${weeksUrgent} tyg)` },
      { color: colors.soon, label: `${URGENCY_LABEL.soon} (${weeksUrgent}–${weeksSoon} tyg)` },
      { color: colors.later, label: `${URGENCY_LABEL.later} (> ${weeksSoon} tyg)` },
      { color: colors.none, label: URGENCY_LABEL.none },
    ];
  } else {
    items = STATUS_LIST.map((s) => ({ color: STATUS_COLOR[s], label: STATUS_LABEL[s] }));
  }

  return (
    <div className={`rounded-lg border border-slate-300 bg-surface text-xs shadow-pop ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left"
        aria-expanded={open}
      >
        <span className="col-head text-slate-600">{mode === 'urgency' ? 'Pilność' : 'Status'}</span>
        {open ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
      </button>
      {open && (
        <ul className="space-y-1.5 border-t border-slate-200 px-3 pb-2.5 pt-2">
          {items.map((it) => (
            <li key={it.label} className="flex items-center gap-2">
              <span className="h-3 w-3 shrink-0 rounded-[3px] border border-ink/20" style={{ background: it.color }} />
              <span className="whitespace-nowrap text-slate-700">{it.label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
