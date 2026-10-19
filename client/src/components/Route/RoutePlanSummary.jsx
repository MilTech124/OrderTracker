import { Sparkles, Undo2, Loader2, TriangleAlert, Home, Info } from 'lucide-react';
import { formatDistance, formatDuration, formatClock, dayOffset } from '../../lib/format.js';
import { fromDateTimeLocal, workdayOverflowMin } from '../../lib/planning.js';

function Metric({ label, value, strong = false }) {
  return (
    <div className={`rounded-lg border bg-surface px-2 py-2 text-center ${strong ? 'border-ink' : 'border-slate-200'}`}>
      <p className="text-[11px] font-bold text-slate-500">{label}</p>
      <p className="num num-md mt-1 text-ink">{value}</p>
    </div>
  );
}

/**
 * Karta „Zaplanuj mi” w panelu nowej trasy: przycisk automatycznego ułożenia kolejności
 * (najkrótszy czas jazdy od siedziby), godzina wyjazdu, powrót do siedziby i podsumowanie
 * (dystans, jazda, czas na miejscu, razem, planowany koniec). Czasy są szacunkowe, bez korków.
 */
export default function RoutePlanSummary({
  stopCount,
  pinnedCount,
  hasStart,
  plan,
  departLocal,
  onDepartChange,
  returnToBase,
  onReturnChange,
  workdayEnd,
  onOptimize,
  optimizing,
  onUndo,
  canUndo,
  optimizeError,
}) {
  const data = plan.status === 'ok' ? plan.data : null;
  const totals = data?.totals || null;
  const loading = plan.status === 'loading' || optimizing;
  const overflow = workdayOverflowMin(fromDateTimeLocal(departLocal), totals?.endsAt, workdayEnd);

  const optimizeDisabled = optimizing || pinnedCount < 2 || !hasStart;
  let optimizeHint = '';
  if (!hasStart) optimizeHint = 'Ustaw siedzibę firmy w Ustawieniach — od niej liczymy najkrótszą trasę.';
  else if (pinnedCount < 2) optimizeHint = 'Zaznacz co najmniej dwa zamówienia z pinezką.';

  const warnings = [...(data?.warnings || [])];
  if (overflow > 0) {
    warnings.unshift(`Trasa kończy się ${formatDuration(overflow * 60)} po zakończeniu dnia pracy (${workdayEnd}).`);
  }

  return (
    <section className="panel-2 mb-3 space-y-3 p-3" aria-label="Plan trasy">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onOptimize}
          disabled={optimizeDisabled}
          title={optimizeHint || 'Ułóż przystanki w najkrótszej kolejności'}
          className="btn btn-primary min-h-[44px] flex-1"
        >
          {optimizing ? <Loader2 size={17} className="animate-spin" /> : <Sparkles size={17} />}
          Zaplanuj mi
        </button>
        {canUndo && (
          <button type="button" onClick={onUndo} className="btn btn-secondary min-h-[44px]" title="Przywróć poprzednią kolejność">
            <Undo2 size={16} /> Cofnij
          </button>
        )}
      </div>
      {optimizeHint && <p className="text-xs text-slate-500">{optimizeHint}</p>}
      {optimizeError && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-xs font-semibold text-red-700">
          {optimizeError}
        </p>
      )}

      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
        <div>
          <label className="label" htmlFor="rp-depart">Wyjazd</label>
          <input
            id="rp-depart"
            type="datetime-local"
            className="input"
            value={departLocal}
            onChange={(e) => onDepartChange(e.target.value)}
          />
        </div>
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 pb-0.5 text-sm font-bold text-ink">
          <input type="checkbox" checked={returnToBase} onChange={(e) => onReturnChange(e.target.checked)} />
          <Home size={15} className="text-slate-500" /> Powrót
        </label>
      </div>

      {stopCount > 0 && (
        <div aria-busy={loading}>
          {totals ? (
            <div className={loading ? 'opacity-50 transition-opacity' : 'transition-opacity'}>
              <div className="grid grid-cols-2 gap-2">
                <Metric label="Dystans" value={formatDistance(totals.distanceMeters)} />
                <Metric label="Jazda" value={formatDuration(totals.driveSec)} />
                <Metric label="Na miejscu" value={formatDuration(totals.serviceSec)} />
                <Metric label="Razem" value={formatDuration(totals.totalSec)} strong />
              </div>
              {totals.endsAt && (
                <p className="mt-2 text-center text-sm font-bold text-ink">
                  {returnToBase ? 'Powrót do siedziby' : 'Koniec trasy'} ok.{' '}
                  <span className="num num-md">{formatClock(totals.endsAt)}</span>
                  {dayOffset(fromDateTimeLocal(departLocal), totals.endsAt) > 0 && (
                    <span className="ml-1 text-xs font-bold text-slate-500">
                      (+{dayOffset(fromDateTimeLocal(departLocal), totals.endsAt)} dz.)
                    </span>
                  )}
                </p>
              )}
            </div>
          ) : loading ? (
            <div className="grid grid-cols-2 gap-2" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-14" />)}
            </div>
          ) : plan.status === 'error' ? (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-2 text-xs font-semibold text-red-700">
              {plan.error}
            </p>
          ) : null}
        </div>
      )}

      {warnings.map((w) => (
        <p key={w} className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-xs font-semibold text-amber-800">
          <TriangleAlert size={14} className="mt-0.5 shrink-0" /> {w}
        </p>
      ))}

      <p className="flex items-start gap-1.5 text-[11px] leading-snug text-slate-500">
        <Info size={12} className="mt-px shrink-0" />
        Czasy szacunkowe (bez korków). Czas pobytu na przystanku ustawisz poniżej lub w Ustawieniach.
      </p>
    </section>
  );
}
