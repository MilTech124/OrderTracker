import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import OrderRow from './OrderRow.jsx';

const PLN = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN', maximumFractionDigits: 0 });

const TONE = {
  danger: 'bg-danger text-white',
  today: 'bg-signal text-[#121212]',
  default: 'bg-rail text-white',
  muted: 'bg-slate-200 text-slate-700',
};

function GroupHeader({ group, open, onToggle }) {
  const Chevron = open ? ChevronDown : ChevronRight;
  const inner = (
    <>
      {group.collapsible && <Chevron size={16} strokeWidth={3} className="-ml-1 shrink-0" />}
      <span className="text-[13px] font-extrabold uppercase tracking-[0.06em] [font-stretch:80%]">{group.title}</span>
      {group.sub && <span className="truncate text-[13px] font-semibold opacity-80">{group.sub}</span>}
      <span className="ml-auto flex shrink-0 items-center gap-3">
        {group.total > 0 && <span className="num num-sm opacity-80">{PLN.format(group.total)}</span>}
        <span className="num num-sm grid h-5 min-w-[22px] place-items-center rounded-[4px] bg-black/20 px-1.5">
          {group.orders.length}
        </span>
      </span>
    </>
  );

  const cls = `sticky top-[var(--chrome-top)] z-[1] flex h-9 w-full items-center gap-2.5 px-4 text-left lg:top-0 ${TONE[group.tone] || TONE.default}`;
  return group.collapsible ? (
    <button type="button" onClick={onToggle} className={cls} aria-expanded={open}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

/** Tablica zamówień: grupy dniami jak tablica odjazdów, pasek „Dziś" żółty, zaległe czerwone. */
export default function OrderBoard({
  groups, urgency, selectedId, editingId, ownerNameOf,
  onSelect, onEdit, onDelete, onStatusChange,
}) {
  // „Zakończone" są zwinięte, dopóki to nie jedyna grupa (np. filtr po statusie).
  const onlyClosed = groups.length === 1 && groups[0].key === 'closed';
  const [closedOpen, setClosedOpen] = useState(null);
  const isOpen = (g) => (g.collapsible ? (closedOpen ?? onlyClosed) : true);

  return (
    <div>
      {groups.map((g) => {
        const open = isOpen(g);
        return (
          <section key={g.key} aria-label={g.title}>
            <GroupHeader group={g} open={open} onToggle={() => setClosedOpen(!open)} />
            {open && (
              <ul>
                {g.orders.map((o) => (
                  <OrderRow
                    key={o.id}
                    order={o}
                    urgency={urgency}
                    selected={selectedId === o.id}
                    editing={editingId === o.id}
                    ownerName={ownerNameOf?.(o)}
                    onSelect={onSelect}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onStatusChange={onStatusChange}
                  />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
