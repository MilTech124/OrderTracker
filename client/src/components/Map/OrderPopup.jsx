import { Phone, CalendarDays, MapPin } from 'lucide-react';
import { OrderStatusBadge } from '../ui/Status.jsx';
import { URGENCY_LABEL, getUrgencyLevel } from '../../lib/urgency.js';

/** Treść dymku zamówienia na mapie (używana przez mapę zamówień i mapę planowania). */
export default function OrderPopup({ order: o, urgency, extra = null, children = null }) {
  const name = [o.firstName, o.lastName].filter(Boolean).join(' ');
  const address = [o.address, [o.postalCode, o.city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return (
    <div className="space-y-2">
      <div>
        <p className="text-[15px] font-extrabold leading-tight text-ink">{o.title}</p>
        {name && <p className="mt-0.5 text-slate-600">{name}</p>}
      </div>
      {address && (
        <p className="flex items-start gap-1.5 text-xs text-slate-500">
          <MapPin size={13} className="mt-px shrink-0" /> {address}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {o.status && <OrderStatusBadge status={o.status} />}
        {o.deliveryDate && (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <CalendarDays size={13} />
            <span className="tabular-nums">{new Date(o.deliveryDate).toLocaleDateString('pl-PL')}</span>
            {urgency && (
              <span className="font-normal text-slate-500">· {URGENCY_LABEL[getUrgencyLevel(o.deliveryDate, urgency)]}</span>
            )}
          </span>
        )}
      </div>
      {o.phone && (
        <a href={`tel:${o.phone.replace(/\s/g, '')}`} className="link inline-flex items-center gap-1.5 text-xs font-bold">
          <Phone size={13} /> {o.phone}
        </a>
      )}
      {o.details && <p className="text-xs leading-relaxed text-slate-600">{o.details}</p>}
      {extra}
      {children}
    </div>
  );
}
