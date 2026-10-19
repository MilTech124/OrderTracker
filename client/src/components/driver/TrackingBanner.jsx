import { Satellite, TriangleAlert, WifiOff, Loader2, Check, OctagonX, Info } from 'lucide-react';
import { useTracking } from '../../context/TrackingContext.jsx';
import { deriveBanner } from '../../lib/tracking/bannerModel.js';

const TONE = {
  ok: 'bg-success text-white',
  wait: 'bg-signal text-[#121212]',
  warn: 'bg-amber-100 text-amber-900',
  bad: 'bg-danger text-white',
  neutral: 'bg-slate-200 text-slate-800',
};
const ICON = { ok: Check, wait: Loader2, warn: TriangleAlert, bad: OctagonX, neutral: Info };

/**
 * Pasek stanu śledzenia GPS w nagłówku panelu kierowcy. Pokazuje jeden, najważniejszy
 * komunikat (aktywne / szukam sygnału / brak internetu / brak zgody / brak sygnału ...).
 *  - premium: plan firmy (basic = brak paska, panel „Premium” jest osobno),
 *  - routeActive: trasa jest w realizacji (wtedy brak śledzenia to problem),
 *  - onStart: wznowienie śledzenia (np. po restarcie aplikacji).
 */
export default function TrackingBanner({ premium, routeActive, onStart }) {
  const { state, start, retry } = useTracking();
  const model = deriveBanner(state, { premium, routeActive });
  if (!model) return null;

  const Icon = model.tone === 'ok' && !model.pulse ? Check : (state.online === false && model.tone === 'warn' ? WifiOff : ICON[model.tone]);
  const run = (type) => {
    if (type === 'retry') retry();
    else if (type === 'start') onStart?.();
    else if (type === 'wake' && state.routeId) start(state.routeId); // z gestu użytkownika — Safari wymaga
  };

  return (
    <div role="status" aria-live="polite" className={`${TONE[model.tone]} transition-colors`}>
      <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-2.5">
        <span className="relative grid h-7 w-7 shrink-0 place-items-center">
          {model.pulse && <span className="absolute inset-0 animate-ping rounded-full bg-current opacity-25" />}
          {model.tone === 'wait' ? <Loader2 size={20} className="relative animate-spin" /> : <Icon size={20} className="relative" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-sm font-extrabold leading-tight">
            <Satellite size={14} className="shrink-0 opacity-80" aria-hidden="true" /> {model.title}
          </p>
          <p className="mt-0.5 text-xs leading-snug opacity-90">{model.detail}</p>
        </div>
        {model.action && (
          <button
            type="button"
            onClick={() => run(model.action.type)}
            className="min-h-[44px] shrink-0 rounded-md border-2 border-current px-3 text-sm font-extrabold hover:bg-black/10"
          >
            {model.action.label}
          </button>
        )}
      </div>
      {model.hint && (
        <div className="mx-auto flex max-w-3xl items-center gap-3 border-t border-current/20 px-4 py-1.5 text-xs">
          <p className="min-w-0 flex-1 opacity-90">{model.hint.text}</p>
          {model.hint.action && (
            <button
              type="button"
              onClick={() => run(model.hint.action.type)}
              className="min-h-[36px] shrink-0 rounded-md border border-current px-2.5 font-bold hover:bg-black/10"
            >
              {model.hint.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
