import { Check, Ban, Crown } from 'lucide-react';
import { STATUS_LABEL } from '../../lib/statusColors.js';
import { ROUTE_STATUS_LABEL } from '../../lib/routeStatus.js';

export function OrderStatusBadge({ status, className = '' }) {
  return <span className={`badge badge-${status} ${className}`}>{STATUS_LABEL[status] || status}</span>;
}

export function RouteStatusBadge({ status, className = '' }) {
  return <span className={`badge badge-${status} ${className}`}>{ROUTE_STATUS_LABEL[status] || status}</span>;
}

/** Pieczątka stanu zamkniętego: dostarczone ✓, anulowane (nic nie znika, tylko się pieczętuje). */
export function Stamp({ status }) {
  if (status === 'dostarczone') {
    return (
      <span className="stamp stamp-ok">
        <Check size={12} strokeWidth={3.2} /> Dostarczone
      </span>
    );
  }
  if (status === 'anulowane') {
    return (
      <span className="stamp stamp-void">
        <Ban size={12} strokeWidth={3} /> Anulowane
      </span>
    );
  }
  return null;
}

/** Plakietka planu Premium (żółta tabliczka z koroną). */
export function PremiumBadge({ className = '' }) {
  return (
    <span
      className={`inline-flex h-[22px] items-center gap-1 rounded-[4px] border border-[#121212] bg-signal px-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-[#121212] ${className}`}
    >
      <Crown size={11} strokeWidth={2.6} /> Premium
    </span>
  );
}
