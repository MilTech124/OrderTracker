import { Lock, Satellite, Truck, Gauge } from 'lucide-react';
import { PremiumBadge } from '../ui/Status.jsx';

/** Mapa floty w planie podstawowym: widoczna, ale wygaszona z plakietką Premium (naturalny upsell). */
export default function FleetLocked() {
  return (
    <section className="panel-2 p-4" aria-label="Mapa floty — dostępna w planie Premium">
      <div className="flex items-center gap-2">
        <Satellite size={17} className="text-slate-500" />
        <h2 className="flex-1 text-base font-extrabold text-ink">Mapa floty na żywo</h2>
        <PremiumBadge />
      </div>
      <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-slate-300 bg-signal-soft p-3.5">
        <Lock size={16} className="mt-0.5 shrink-0 text-ink" />
        <div>
          <p className="text-sm font-bold text-ink">Zobacz, gdzie są Twoje samochody — w czasie rzeczywistym</p>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
            Plan Premium pokazuje wszystkie pojazdy na jednej mapie, z postępem trasy, następnym przystankiem i
            opóźnieniem względem planu. Obsługuje telefony kierowców i lokalizatory GPS zamontowane w autach.
          </p>
        </div>
      </div>
      <div className="pointer-events-none mt-3 grid gap-2 opacity-40 sm:grid-cols-3" aria-hidden="true">
        {[
          [Truck, 'Pojazdy w trasie', '—'],
          [Gauge, 'Prędkość', '—'],
          [Satellite, 'Ostatni sygnał', '—'],
        ].map(([Icon, label, value]) => (
          <div key={label} className="rounded-lg border border-slate-200 bg-surface px-3 py-3 text-center">
            <p className="flex items-center justify-center gap-1 text-[11px] font-bold text-slate-500"><Icon size={12} /> {label}</p>
            <p className="num num-md mt-1 text-ink">{value}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
