import { useEffect, useState } from 'react';
import { Satellite, RefreshCw, Loader2, MapPin, Route as RouteIcon, Clock, Crown, Lock } from 'lucide-react';
import { api } from '../../lib/api.js';

function formatDistance(m) {
  if (m == null) return '—';
  if (m < 1000) return `${Math.round(m)} m`;
  return `${(m / 1000).toFixed(1)} km`;
}

function formatDuration(sec) {
  if (sec == null) return '—';
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  if (h <= 0) return `${m} min`;
  return `${h} h ${m} min`;
}

function relativeTime(date) {
  if (!date) return 'nigdy';
  const diffMs = Date.now() - new Date(date).getTime();
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) return 'przed chwilą';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min temu`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} godz. temu`;
  return new Date(date).toLocaleString('pl-PL');
}

// Pokazuje status i metryki śledzenia trasy. autoRefresh (ms) — automatyczny refetch.
// Domyślnie autoRefresh wyłączony (podgląd na żądanie wg założeń MVP).
// locked=true (plan basic): panel wygaszony z badge Premium, bez fetchowania danych.
export default function RouteTrackingInfo({ routeId, autoRefreshMs = 0, locked = false }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function loadTrack() {
    if (!routeId || locked) return;
    setLoading(true);
    setError('');
    try {
      const { data: d } = await api.get(`/routes/${routeId}/track`);
      setData(d);
    } catch (err) {
      setError(err.response?.data?.error || 'Brak danych śledzenia');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (locked) return;
    loadTrack();
    if (!autoRefreshMs) return;
    const id = setInterval(loadTrack, autoRefreshMs);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeId, autoRefreshMs, locked]);

  // Wersja zablokowana (plan basic) — widoczna ale wygaszona, z badge Premium.
  if (locked) {
    return (
      <div className="relative rounded-xl border border-slate-200 bg-slate-50/60 p-3 overflow-hidden">
        <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-gradient-to-r from-amber-400 to-amber-500 text-white shadow">
          <Crown size={10} /> Premium
        </span>
        <div className="flex items-center gap-2 opacity-50">
          <Satellite size={14} className="text-slate-500" />
          <span className="text-sm font-semibold text-slate-700">Śledzenie kierowcy</span>
        </div>
        <div className="mt-3 flex items-start gap-2.5 p-2.5 bg-amber-50 border border-amber-200 rounded-lg">
          <Lock size={14} className="text-amber-600 mt-0.5 shrink-0" />
          <div>
            <p className="text-xs font-medium text-amber-800">
              Śledzenie GPS na żywo jest dostępne w planie Premium
            </p>
            <p className="text-[11px] text-amber-700 mt-0.5">
              Widz w czasie rzeczywistym pozycję kierowcy, przebyte kilometry i szacowany czas dojazdu.
            </p>
          </div>
        </div>
        {/* Wygaszona pwebView metryk (jako placeholder) */}
        <div className="grid grid-cols-3 gap-2 mt-2.5 opacity-30 pointer-events-none">
          <Metric icon={<RouteIcon size={12} />} label="Przebyte" value="—" />
          <Metric icon={<MapPin size={12} />} label="Trasa" value="—" />
          <Metric icon={<Clock size={12} />} label="Odhaczone" value="—" />
        </div>
      </div>
    );
  }

  // Czy kierowca „online" — ostatnia pozycja < 5 min temu
  const isOnline = data?.lastPositionAt
    ? Date.now() - new Date(data.lastPositionAt).getTime() < 5 * 60 * 1000
    : false;

  const hasTracking = data && (data.lastPositionAt || (data.track?.length ?? 0) > 0);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2.5">
      <div className="flex items-center gap-2">
        <Satellite size={14} className="text-slate-500" />
        <span className="text-sm font-semibold text-slate-700 flex-1">Śledzenie kierowcy</span>
        {hasTracking && (
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
            isOnline ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-slate-400'}`} />
            {isOnline ? 'online' : 'offline'}
          </span>
        )}
        <button
          onClick={loadTrack}
          disabled={loading}
          className="btn btn-ghost p-1.5 text-slate-400 hover:text-brand-600"
          title="Odśwież pozycję"
        >
          {loading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
        </button>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}

      {!hasTracking && !error && (
        <p className="text-xs text-slate-500">
          Kierowca jeszcze nie uruchomił śledzenia GPS. Pozycja pojawi się tutaj, gdy kierowca
          otworzy trasę w swoim panelu na telefonie.
        </p>
      )}

      {hasTracking && (
        <>
          <div className="grid grid-cols-3 gap-2 text-center">
            <Metric
              icon={<RouteIcon size={12} />}
              label="Przebyte"
              value={formatDistance(data.distanceTraveledMeters)}
            />
            <Metric
              icon={<MapPin size={12} />}
              label="Pozostało"
              value={formatDistance(data.remainingDistanceMeters ?? data.routeDistanceMeters)}
            />
            <Metric
              icon={<Clock size={12} />}
              label="Odhaczone"
              value={`${data.completedStopsCount ?? 0}/${data.stopsCount ?? 0}`}
            />
          </div>
          {(data.remainingDurationSec ?? data.routeDurationSec) != null && (
            <p className="text-xs text-slate-500 text-center">
              Szacowany czas od bieżącej pozycji:{' '}
              <strong>{formatDuration(data.remainingDurationSec ?? data.routeDurationSec)}</strong>
            </p>
          )}
          <p className="text-xs text-slate-400 text-center">
            Ostatnia pozycja: {relativeTime(data.lastPositionAt)}
          </p>
        </>
      )}
    </div>
  );
}

function Metric({ icon, label, value }) {
  return (
    <div className="bg-white rounded-lg border border-slate-200/70 py-2">
      <p className="text-[10px] text-slate-400 uppercase tracking-wide flex items-center justify-center gap-1">
        {icon}
        {label}
      </p>
      <p className="text-sm font-bold text-slate-900">{value}</p>
    </div>
  );
}
