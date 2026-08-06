import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  ArrowLeft, MapPin, Phone, Navigation, Satellite, Send, CheckCircle2, Circle,
  Loader2, AlertTriangle, ExternalLink, Crown, Lock,
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';
import { driverApi } from '../../lib/driverApi.js';
import { useDriverTracking } from '../../lib/useDriverTracking.js';
import { useDriverAuth } from '../../context/DriverAuthContext.jsx';
import { isPremium } from '../../lib/plan.js';
import { formatAddress, buildRouteUrls } from '../../lib/googleMapsLink.js';

const POLAND_CENTER = [52.0693, 19.4803];

function makeStopIcon(index, total, completed) {
  const isLast = index === total - 1;
  const bg = completed ? '#9ca3af' : index === 0 ? '#16a34a' : isLast ? '#dc2626' : '#2563eb';
  return L.divIcon({
    className: '',
    html: `<div style="
      background:${bg};color:white;
      width:28px;height:28px;
      border-radius:50% 50% 50% 0;
      transform:rotate(-45deg);
      border:2px solid white;
      box-shadow:0 2px 6px rgba(0,0,0,.4);
      display:flex;align-items:center;justify-content:center;
    ">
      <span style="transform:rotate(45deg);font-size:11px;font-weight:700;">${index + 1}</span>
    </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -30],
  });
}

function makeDriverIcon() {
  return L.divIcon({
    className: '',
    html: `<div style="
      background:#f59e0b;color:white;
      width:34px;height:34px;border-radius:50%;
      border:3px solid white;
      box-shadow:0 2px 8px rgba(0,0,0,.5);
      display:flex;align-items:center;justify-content:center;
    ">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 17h4V5H10z"/><circle cx="12" cy="19" r="2"/></svg>
    </div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -22],
  });
}

function formatDistance(m) {
  if (m == null) return '—';
  if (m < 1000) return `${Math.round(m)} m`;
  return `${(m / 1000).toFixed(1)} km`;
}

export default function DriverActiveRoute() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { driver } = useDriverAuth();
  const [route, setRoute] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadRoute() {
    try {
      const { data } = await driverApi.get(`/driver/routes/${id}`);
      setRoute(data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się pobrać trasy');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRoute();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Hook uruchamia GPS — tylko gdy trasa aktywna (nie zakończona/anulowana)
  // i firma ma plan premium. W basic hook jest wyłączony, by nie zbierać danych.
  const isActive = route && route.status !== 'zakonczona' && route.status !== 'anulowana';
  const premium = isPremium(driver?.companyPlan);
  const track = useDriverTracking(id, { enabled: isActive && premium });

  async function toggleStop(idx) {
    if (!route) return;
    try {
      const { data } = await driverApi.patch(`/driver/routes/${id}/stop/${idx}/complete`);
      setRoute((prev) => {
        if (!prev) return prev;
        const stops = prev.stops.map((s, i) =>
          i === idx ? { ...s, completedAt: data.completedAt } : s
        );
        return { ...prev, stops };
      });
    } catch (err) {
      setError(err.response?.data?.error || 'Nie udało się odhaczyć przystanku');
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center text-slate-400">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  if (error && !route) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4 text-center">
        <AlertTriangle className="text-red-400 mb-3" />
        <p className="text-slate-700 mb-4">{error}</p>
        <Link to="/driver" className="btn btn-primary">Wróć do listy</Link>
      </div>
    );
  }

  if (!route) return null;

  const stops = route.stops || [];
  const completedCount = stops.filter((s) => s.completedAt).length;
  const validStops = stops.filter((s) => s.lat != null && s.lng != null);
  const stopPoints = validStops.map((s) => [s.lat, s.lng]);
  const driverPos = track.currentPos
    ? [track.currentPos.lat, track.currentPos.lng]
    : route.currentLocation?.lat != null
    ? [route.currentLocation.lat, route.currentLocation.lng]
    : null;
  const trackPath = (route.track || []).map((p) => [p.lat, p.lng]);
  const remainingStops = stops.filter((s) => !s.completedAt);
  const remainingPoints = remainingStops
    .filter((s) => s.lat != null && s.lng != null)
    .map((s) => [s.lat, s.lng]);
  const activeRoutePath = driverPos ? [driverPos, ...remainingPoints] : remainingPoints;
  const remainingRoadPath = (
    track.serverData?.remainingRouteCoordinates || route.remainingRouteCoordinates || []
  )
    .filter((point) => Array.isArray(point) && point.length >= 2)
    .map(([lng, lat]) => [lat, lng]);
  const displayedRoutePath = remainingRoadPath.length > 1 ? remainingRoadPath : activeRoutePath;

  // Pierwszy etap zawsze startuje z GPS kierowcy. Gdy przeglądarka nie zdążyła
  // jeszcze podać współrzędnych, Google Maps użyje bieżącej pozycji urządzenia.
  const navigationOrigin = driverPos ? { lat: driverPos[0], lng: driverPos[1] } : null;
  const mapsUrls = buildRouteUrls(remainingStops, {
    origin: navigationOrigin,
    useCurrentLocation: !navigationOrigin,
  });

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Nagłówek */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-2">
          <button onClick={() => navigate('/driver')} className="btn btn-ghost p-2 text-slate-500">
            <ArrowLeft size={18} />
          </button>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-slate-900 truncate">{route.title}</p>
            <p className="text-xs text-slate-500">
              {completedCount}/{stops.length} ukończonych przystanków
            </p>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-4 space-y-4">
        {/* Panel GPS */}
        {isActive && (premium ? <GpsPanel track={track} /> : <GpsLockedPanel />)}

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Mapka */}
        <div className="card overflow-hidden">
          <div className="h-72">
            <MapContainer
              center={driverPos || stopPoints[0] || POLAND_CENTER}
              zoom={stopPoints.length > 1 ? 11 : 13}
              style={{ height: '100%', width: '100%' }}
              scrollWheelZoom
            >
              <TileLayer
                attribution='&copy; OpenStreetMap'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {stopPoints.map((p, i) => (
                <Marker
                  key={i}
                  position={p}
                  icon={makeStopIcon(i, stopPoints.length, !!validStops[i]?.completedAt)}
                >
                  <Popup>
                    <strong>{i + 1}. {validStops[i]?.title || validStops[i]?.city}</strong>
                    <br />
                    {formatAddress(validStops[i])}
                  </Popup>
                </Marker>
              ))}
              {displayedRoutePath.length > 1 && (
                <Polyline positions={displayedRoutePath} pathOptions={{ color: '#2563eb', dashArray: '6 6', weight: 4 }} />
              )}
              {trackPath.length > 1 && (
                <Polyline positions={trackPath} pathOptions={{ color: '#f59e0b', weight: 4, opacity: 0.6 }} />
              )}
              {driverPos && (
                <Marker position={driverPos} icon={makeDriverIcon()}>
                  <Popup>
                    Twoja pozycja
                    {track.currentPos?.accuracy ? (
                      <><br />dokładność: ±{Math.round(track.currentPos.accuracy)} m</>
                    ) : null}
                  </Popup>
                </Marker>
              )}
            </MapContainer>
          </div>
        </div>

        {/* Dystans + nawigacja */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="card p-3 text-center">
            <p className="text-xs text-slate-500">Przebyte</p>
            <p className="text-lg font-bold text-slate-900">
              {formatDistance(track.serverData?.distanceTraveledMeters ?? route.distanceTraveledMeters ?? 0)}
            </p>
          </div>
          <div className="card p-3 text-center">
            <p className="text-xs text-slate-500">Całkowita trasa (OSRM)</p>
            <p className="text-lg font-bold text-slate-900">
              {formatDistance(track.serverData?.routeDistanceMeters ?? route.routeDistanceMeters)}
            </p>
          </div>
          <div className="card p-3 text-center">
            <p className="text-xs text-slate-500">Pozostało od Ciebie</p>
            <p className="text-lg font-bold text-brand-700">
              {formatDistance(track.serverData?.remainingDistanceMeters ?? route.remainingDistanceMeters)}
            </p>
          </div>
        </div>

        {mapsUrls.length > 0 && (
          <a
            href={mapsUrls[0]}
            target="_blank"
            rel="noreferrer"
            className="btn btn-primary w-full justify-center gap-2"
          >
            <Navigation size={16} />
            Nawiguj w Google Maps
            <ExternalLink size={14} className="opacity-70" />
          </a>
        )}

        {/* Lista przystanków */}
        <div>
          <h3 className="text-sm font-semibold text-slate-700 mb-2 px-1">Przystanki</h3>
          <ul className="space-y-2">
            {stops.map((stop, idx) => {
              const done = !!stop.completedAt;
              return (
                <li key={idx} className={`card p-3 ${done ? 'opacity-60' : ''}`}>
                  <div className="flex items-start gap-3">
                    <button
                      onClick={() => toggleStop(idx)}
                      className={`mt-0.5 shrink-0 ${done ? 'text-emerald-500' : 'text-slate-300 hover:text-brand-500'}`}
                      title={done ? 'Cofnij odhaczenie' : 'Odhacz jako dostarczone'}
                    >
                      {done ? <CheckCircle2 size={22} /> : <Circle size={22} />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-brand-600 text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                          {idx + 1}
                        </span>
                        <p className={`font-medium truncate ${done ? 'line-through' : ''}`}>
                          {stop.title || stop.city}
                        </p>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{formatAddress(stop) || '(brak adresu)'}</p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs">
                        {stop.phone && (
                          <a href={`tel:${stop.phone}`} className="inline-flex items-center gap-1 text-brand-600">
                            <Phone size={12} />
                            {stop.phone}
                          </a>
                        )}
                        {stop.amount != null && (
                          <span className="text-slate-600">{stop.amount} zł</span>
                        )}
                        {done && (
                          <span className="text-emerald-600">
                            {new Date(stop.completedAt).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </main>
    </div>
  );
}

function GpsPanel({ track }) {
  const { permission, watching, lastSentAt, error, sendNow } = track;
  const online = watching && permission === 'granted';

  let color = 'slate';
  let label = 'GPS wyłączony';
  let Icon = Satellite;
  if (permission === 'denied') {
    color = 'red'; label = 'Brak zgody na GPS';
  } else if (permission === 'unsupported') {
    color = 'red'; label = 'GPS niedostępny';
  } else if (online) {
    color = 'emerald'; label = 'Śledzenie aktywne';
  } else if (permission === 'prompt') {
    color = 'amber'; label = 'Oczekuje na zgodę GPS';
  }

  const colorMap = {
    emerald: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    amber: 'bg-amber-50 border-amber-200 text-amber-700',
    red: 'bg-red-50 border-red-200 text-red-700',
    slate: 'bg-slate-50 border-slate-200 text-slate-700',
  };

  return (
    <div className={`card p-3 border ${colorMap[color]}`}>
      <div className="flex items-center gap-2">
        <Icon size={16} />
        <span className="text-sm font-medium flex-1">{label}</span>
        {online && lastSentAt && (
          <span className="text-xs opacity-70">
            wysłano: {lastSentAt.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
        <button onClick={sendNow} className="btn btn-ghost text-xs px-2 py-1" title="Wyślij pozycję teraz">
          <Send size={12} />
        </button>
      </div>
      {error && <p className="text-xs mt-1 opacity-80">{error}</p>}
      {permission === 'denied' && (
        <p className="text-xs mt-1 opacity-80">
          Zmień zgodę w ustawieniach przeglądarki (ikona kłódki → uprawnienia → lokalizacja).
        </p>
      )}
    </div>
  );
}

// Wersja panelu GPS dla planu basic — wygaszona z badge Premium.
// Mapa i odhaczanie przystanków działają nadal (nie są premium-only).
function GpsLockedPanel() {
  return (
    <div className="relative card p-3 border border-amber-200 bg-amber-50/40 overflow-hidden">
      <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-gradient-to-r from-amber-400 to-amber-500 text-white shadow">
        <Crown size={10} /> Premium
      </span>
      <div className="flex items-center gap-2 opacity-60">
        <Satellite size={16} />
        <span className="text-sm font-medium flex-1">Śledzenie GPS</span>
      </div>
      <div className="mt-2 flex items-start gap-2.5">
        <Lock size={14} className="text-amber-600 mt-0.5 shrink-0" />
        <div>
          <p className="text-sm font-medium text-amber-800">
            Wysyłanie lokalizacji jest dostępne w planie Premium
          </p>
          <p className="text-xs text-amber-700 mt-0.5">
            Twoja firma korzysta z planu podstawowego. Mapa i odhaczanie przystanków działają,
            ale wysyłanie pozycji GPS do dyspozytora jest wyłączone.
          </p>
        </div>
      </div>
    </div>
  );
}
