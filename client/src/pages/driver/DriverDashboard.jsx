import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Truck, MapPin, CalendarDays, LogOut, CheckCircle2, Loader2 } from 'lucide-react';
import { useDriverAuth } from '../../context/DriverAuthContext.jsx';
import { driverApi } from '../../lib/driverApi.js';

function statusBadge(status) {
  const map = {
    zaplanowana: 'bg-slate-100 text-slate-700',
    w_realizacji: 'bg-amber-100 text-amber-700',
    zakonczona: 'bg-emerald-100 text-emerald-700',
    anulowana: 'bg-red-100 text-red-700',
  };
  const labels = {
    zaplanowana: 'Zaplanowana',
    w_realizacji: 'W realizacji',
    zakonczona: 'Zakończona',
    anulowana: 'Anulowana',
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${map[status] || ''}`}>
      {labels[status] || status}
    </span>
  );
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
      setError(err.response?.data?.error || 'Nie udało się pobrać tras');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRoutes();
  }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Nagłówek */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-3">
          <span className="grid place-items-center w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-glow">
            <Truck size={16} />
          </span>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-slate-900 truncate">Panel kierowcy</p>
            <p className="text-xs text-slate-500 truncate">{driver?.fullName || driver?.email}</p>
          </div>
          <button
            onClick={() => {
              signOut();
              navigate('/driver/login');
            }}
            className="btn btn-ghost text-slate-500"
            title="Wyloguj"
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-900">Moje trasy</h2>
          <button onClick={loadRoutes} className="btn btn-ghost text-sm text-slate-600">
            Odśwież
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-12 text-slate-400">
            <Loader2 className="animate-spin" />
          </div>
        ) : routes.length === 0 ? (
          <div className="card p-8 text-center text-slate-500">
            <MapPin className="mx-auto mb-2 opacity-40" />
            <p>Brak przypisanych tras.</p>
            <p className="text-sm mt-1">Skontaktuj się z dyspozytorem.</p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {routes.map((r) => {
              const completed = (r.stops || []).filter((s) => s.completedAt).length;
              return (
                <li key={r.id}>
                  <Link
                    to={`/driver/route/${r.id}`}
                    className="card block p-4 hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{r.title}</p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={12} />
                            {r.stops?.length || 0} przyst.
                          </span>
                          {completed > 0 && (
                            <span className="inline-flex items-center gap-1 text-emerald-600">
                              <CheckCircle2 size={12} />
                              {completed} ukończ.
                            </span>
                          )}
                          {r.plannedDate && (
                            <span className="inline-flex items-center gap-1">
                              <CalendarDays size={12} />
                              {new Date(r.plannedDate).toLocaleDateString('pl-PL')}
                            </span>
                          )}
                        </div>
                      </div>
                      {statusBadge(r.status)}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}
