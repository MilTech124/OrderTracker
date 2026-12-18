import { memo } from 'react';
import { Pencil, Trash2, Phone, MapPin, ChevronDown, Check, Ban, MapPinOff } from 'lucide-react';
import { STATUS_LABEL, STATUS_LIST, isClosed } from '../../lib/statusColors.js';
import { getUrgencyColor } from '../../lib/urgency.js';
import { readableOn } from '../../lib/color.js';
import { dayCellLabel } from '../../lib/orderGroups.js';
import { Stamp } from '../ui/Status.jsx';

const PLN = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN' });

/** Lewa komórka wiersza: dni do dostawy w kolorze pinezki z mapy. */
function DayCell({ order, urgency }) {
  const closed = isClosed(order.status);
  if (closed) {
    return (
      <div
        className="day-cell self-stretch text-slate-500"
        style={{ '--urg': 'rgb(var(--slate-100))', '--urg-ink': 'currentColor' }}
        aria-label={STATUS_LABEL[order.status]}
      >
        {order.status === 'dostarczone' ? <Check size={24} strokeWidth={3} className="text-[#1e9e55]" /> : <Ban size={22} strokeWidth={2.6} />}
      </div>
    );
  }
  const color = getUrgencyColor(order.deliveryDate, urgency);
  const { big, small, compact } = dayCellLabel(order);
  return (
    <div className="day-cell self-stretch" style={{ '--urg': color, '--urg-ink': readableOn(color) }}>
      <span className={`num ${compact ? 'text-[15px]' : 'num-lg'}`}>{big}</span>
      {small && <span className="text-[10px] font-bold leading-none opacity-90">{small}</span>}
    </div>
  );
}

/** Status jako „komórka uwagi": znacznik albo pieczątka, a pod spodem przezroczysty select. */
function StatusControl({ order, onChange }) {
  const closed = isClosed(order.status);
  return (
    <label className="relative inline-flex cursor-pointer items-center focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink rounded-[4px]">
      {closed ? (
        <Stamp status={order.status} />
      ) : (
        <span className={`badge badge-${order.status} pr-6`}>{STATUS_LABEL[order.status]}</span>
      )}
      <ChevronDown size={12} className="pointer-events-none absolute right-1.5 text-slate-500" />
      <select
        value={order.status}
        onChange={(e) => onChange(order, e.target.value)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        aria-label={`Status zamówienia ${order.title}`}
        onClick={(e) => e.stopPropagation()}
      >
        {STATUS_LIST.map((s) => (
          <option key={s} value={s}>{STATUS_LABEL[s]}</option>
        ))}
      </select>
    </label>
  );
}

function OrderRowBase({ order, urgency, selected, editing, ownerName, onSelect, onEdit, onDelete, onStatusChange }) {
  const closed = isClosed(order.status);
  const cancelled = order.status === 'anulowane';
  const name = [order.firstName, order.lastName].filter(Boolean).join(' ');
  const address = [order.address, [order.postalCode, order.city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const hasAmount = order.amount != null && !Number.isNaN(Number(order.amount)) && order.amount !== '';
  const noPin = order.lat == null || order.lng == null;
  const details = order.details?.trim();

  return (
    <li
      id={`order-${order.id}`}
      className={`border-b border-slate-200 transition-colors ${
        editing ? 'bg-signal-soft ring-2 ring-inset ring-ink' : selected ? 'bg-signal-soft' : 'bg-surface hover:bg-slate-50'
      }`}
    >
      <div
        className="flex cursor-pointer gap-3 px-3 py-3 sm:px-4"
        onClick={() => onSelect?.(order)}
      >
        <DayCell order={order} urgency={urgency} />

        <div className={`min-w-0 flex-1 space-y-1 ${closed ? 'opacity-80' : ''}`}>
          {/* A: tytuł + kwota */}
          <div className="flex items-baseline justify-between gap-3">
            <h3 className={`min-w-0 truncate text-[15px] font-extrabold leading-snug text-ink ${cancelled ? 'line-through decoration-2' : ''}`}>
              {order.title}
            </h3>
            {hasAmount && (
              <span className="num num-md shrink-0 text-ink">{PLN.format(Number(order.amount))}</span>
            )}
          </div>

          {/* B: klient + telefon + status */}
          <div className="flex items-center justify-between gap-3">
            <p className="flex min-w-0 items-center gap-x-3 text-[13px] text-slate-600">
              <span className="truncate">{name || <span className="text-slate-400">brak klienta</span>}</span>
              {order.phone && (
                <a
                  href={`tel:${order.phone.replace(/\s/g, '')}`}
                  onClick={(e) => e.stopPropagation()}
                  className="link hidden shrink-0 items-center gap-1 text-xs font-bold tabular-nums xl:inline-flex"
                >
                  <Phone size={12} /> {order.phone}
                </a>
              )}
            </p>
            <StatusControl order={order} onChange={onStatusChange} />
          </div>

          {/* C: adres + akcje */}
          <div className="flex items-center justify-between gap-2">
            <p className={`flex min-w-0 items-center gap-1.5 text-xs text-slate-500 ${cancelled ? 'line-through' : ''}`}>
              {noPin ? (
                <MapPinOff size={13} className="shrink-0 text-amber-600" aria-label="Brak pinezki na mapie" />
              ) : (
                <MapPin size={13} className="shrink-0" />
              )}
              <span className="truncate">{address || 'brak adresu'}</span>
              {order.submittedByName ? (
                <span className="max-w-[60%] shrink-0 truncate text-slate-400" title={order.submittedByName}>
                  · Wysłał(a): {order.submittedByName}
                </span>
              ) : ownerName && <span className="max-w-[60%] shrink-0 truncate text-slate-400">· dodał(a): {ownerName}</span>}
            </p>
            <div className="-mr-1.5 flex shrink-0 items-center" onClick={(e) => e.stopPropagation()}>
              {order.phone && (
                <a
                  href={`tel:${order.phone.replace(/\s/g, '')}`}
                  className="btn btn-ghost btn-icon btn-sm xl:hidden"
                  aria-label={`Zadzwoń: ${order.phone}`}
                  title={order.phone}
                >
                  <Phone size={15} />
                </a>
              )}
              <button
                onClick={() => onEdit?.(order)}
                className={`btn btn-ghost btn-icon btn-sm ${editing ? 'bg-ink text-surface hover:bg-ink' : ''}`}
                aria-label="Edytuj zamówienie"
                title="Edytuj"
              >
                <Pencil size={15} />
              </button>
              <button
                onClick={() => onDelete?.(order)}
                className="btn btn-ghost btn-icon btn-sm hover:text-danger"
                aria-label="Usuń zamówienie"
                title="Usuń"
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        </div>
      </div>
      {details && (
        <details className="group mx-3 mb-3 min-w-0 rounded border border-slate-200 sm:mx-4">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 px-3 text-xs font-bold text-ink hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
            <ChevronDown size={16} aria-hidden="true" className="shrink-0 motion-safe:transition-transform group-open:rotate-180" />
            Szczegóły zamówienia
          </summary>
          <p className="whitespace-pre-wrap break-words border-t border-slate-200 px-3 py-3 text-sm leading-relaxed text-ink">
            {details}
          </p>
        </details>
      )}
    </li>
  );
}

export default memo(OrderRowBase);
