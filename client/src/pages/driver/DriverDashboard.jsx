import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, CalendarDays, LogOut, CheckCircle2, RefreshCw, ChevronRight, Play } from 'lucide-react';
import { useDriverAuth } from '../../context/DriverAuthContext.jsx';
import { driverApi } from '../../lib/driverApi.js';
import { useDriverTracking } from '../../lib/useDriverTracking.js';
import DriverHeader from '../../components/Layout/DriverHeader.jsx';
import TrackingBanner from '../../components/driver/TrackingBanner.jsx';
import TrackingNoticeModal from '../../components/driver/TrackingNoticeModal.jsx';
import RouteSummaryLine from '../../components/Route/RouteSummaryLine.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { EmptyDriverRoutesArt, RouteLineMini } from '../../components/ui/Illustrations.jsx';
import { plural } from '../../lib/pl.js';

/** Segmentowy pasek postępu — jeden segment na przystanek. */
export function StopsProgress({ total, done, className = '' }) {
  return (
    <div
      className={`flex gap-[3px] ${className}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-label={`Ukończone przystanki: ${done} z ${total}`}
    >
      {Array.from({ length: total }).map((_, i) => (
        <span
          key={i}
          className={`h-2.5 min-w-[6px] flex-1 rounded-[2px] border ${
            i < done ? 'border-[#121212] bg-signal' : 'border-slate-300 bg-slate-100'
          }`}
        />
      ))}
    </div>
  );
}

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Dobrej nocy';
  if (h < 12) return 'Dzień dobry';
  if (h < 18) return 'Cześć';
  return 'Dobry wieczór';
}

export default function DriverDashboard() {
  const { driver, signOut } = useDriverAuth();
  const navigate = useNavigate();
  const [routes, setRoutes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadRoutes() {
    setLoading(true);
    setError('');
    try {
      const { data } = await driverApi.get('/driver/routes');
      setRoutes(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się pobrać tras. Sprawdź połączenie z internetem.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRoutes();
  }, []);

  // Trasa w realizacji: śledzenie wznawia się samo (np. po restarcie aplikacji), z informacją RODO przy pierwszym razie.
  const activeRoute = useMemo(() => routes.find((r) => r.status === 'w_realizacji') || null, [routes]);
  const tracking = useDriverTracking(activeRoute);

  const firstName = (driver?.fullName || '').split(' ')[0];

  return (
    <div className="min-h-dvh bg-paper pb-[env(safe-area-inset-bottom)]">
      <DriverHeader
        title="Panel kierowcy"
        subtitle={driver?.fullName || driver?.email}
        banner={<TrackingBanner premium={tracking.premium} routeActive={!!activeRoute} onStart={tracking.startNow} />}
        right={
          <button
            onClick={() => { signOut(); navigate('/driver/login'); }}
            className="grid h-11 w-11 place-items-center rounded-lg text-white/80 hover:bg-white/10"
            aria-label="Wyloguj"
            title="Wyloguj"
          >
            <LogOut size={19} />
          </button>
        }
      />

      <main className="mx-auto max-w-3xl px-4 pb-10 pt-6">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-ink [font-stretch:85%]">
              {greeting()}{firstName ? `, ${firstName}` : ''}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {loading
                ? 'Szukam Twoich tras…'
                : routes.length
                  ? `Masz ${routes.length} ${plural(routes.length, 'trasę', 'trasy', 'tras')} do przejechania.`
                  : 'Dziś nic nie jest przypisane.'}
            </p>
          </div>
          <button onClick={loadRoutes} className="btn btn-secondary shrink-0" aria-label="Odśwież trasy" title="Odśwież">
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">Odśwież</span>
          </button>
        </div>
        <div className="mb-5 h-[3px] bg-ink" />

        {error && (
          <div role="alert" className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-semibold text-red-700">
            <span className="min-w-0 flex-1">{error}</span>
            <button onClick={loadRoutes} className="btn btn-secondary btn-sm min-h-[44px]">Spróbuj ponownie</button>
          </div>
        )}

        {loading && routes.length === 0 ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1].map((i) => <div key={i} className="skeleton h-44" />)}
          </div>
        ) : routes.length === 0 && !error ? (
          <div className="card">
            <EmptyState
              art={EmptyDriverRoutesArt}
              title="Brak przypisanych tras"
              text="Gdy dyspozytor przypisze Ci trasę, pojawi się tutaj. Skontaktuj się z nim, jeśli powinna już być."
            />
          </div>
        ) : (
          <ul className="space-y-3">
            {routes.map((r) => {
              const total = r.stops?.length || 0;
              const completed = (r.stops || []).filter((s) => s.completedAt).length;
              const live = r.status === 'w_realizacji';
              return (
                <li key={r.id}>
                  <Link
                    to={`/driver/route/${r.id}`}
                    className="card card-hover block overflow-hidden active:translate-y-px"
                  >
                    <div
                      className={`flex items-center justify-between gap-3 px-4 py-2 ${live ? 'bg-signal text-[#121212]' : 'bg-rail text-white'}`}
                    >
                      <span className="col-head">{live ? 'W realizacji' : 'Zaplanowana'}</span>
                      {r.plannedDate && (
                        <span className="flex items-center gap-1.5 text-xs font-bold tabular-nums">
                          <CalendarDays size={13} />
                          {new Date(r.plannedDate).toLocaleDateString('pl-PL')}
                        </span>
                      )}
                    </div>

                    <div className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <h2 className="min-w-0 text-xl font-extrabold leading-snug text-ink [font-stretch:92%]">{r.title}</h2>
                        <ChevronRight size={24} className="mt-0.5 shrink-0 text-slate-400" />
                      </div>

                      <RouteLineMini count={total} className="mt-3 h-9 w-full" />

                      <div className="mt-3 flex items-center gap-4 text-sm">
                        <span className="flex items-center gap-1.5 font-bold text-slate-700">
                          <MapPin size={15} />
                          <span className="num num-md">{total}</span> {plural(total, 'przystanek', 'przystanki', 'przystanków')}
                        </span>
                        {completed > 0 && (
                          <span className="flex items-center gap-1.5 font-bold text-green-700">
                            <CheckCircle2 size={15} />
                            <span className="num num-md">{completed}</span> ukończone
                          </span>
                        )}
                      </div>

                      <RouteSummaryLine route={r} compact className="mt-2.5" />

                      {total > 0 && <StopsProgress total={total} done={completed} className="mt-3" />}

                      {!live && (
                        <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-ink">
                          <Play size={14} /> Otwórz, aby rozpocząć trasę
                        </p>
                      )}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      <TrackingNoticeModal open={tracking.noticeOpen} onAccept={tracking.acceptNotice} onCancel={tracking.cancelNotice} />
    </div>
  );
}
