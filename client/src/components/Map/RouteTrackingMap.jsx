import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { api } from '../../lib/api.js';
import { formatAddress } from '../../lib/googleMapsLink.js';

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

function TrackingMapController({ driverPos, points }) {
  const map = useMap();
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    setTimeout(() => map.invalidateSize(), 0);
    if (!initialized && points.length > 1) {
      map.fitBounds(L.latLngBounds(points), { padding: [35, 35] });
      setInitialized(true);
    } else if (!initialized && points.length === 1) {
      map.setView(points[0], 13);
      setInitialized(true);
    } else if (driverPos && !map.getBounds().pad(-0.2).contains(driverPos)) {
      map.panTo(driverPos);
    }
  }, [driverPos?.[0], driverPos?.[1], JSON.stringify(points), initialized, map]);

  return null;
}

// Mapa podglądu śledzenia dla admina: przystanki + ślad + bieżąca pozycja kierowcy.
// trackData opcjonalne — jeśli podane, użyje ich zamiast fetchowania.
export default function RouteTrackingMap({ route, trackData = null, refreshToken = 0, autoRefreshMs = 0 }) {
  const [data, setData] = useState(trackData);
  const [loading, setLoading] = useState(!trackData);

  useEffect(() => {
    if (trackData) {
      setData(trackData);
      setLoading(false);
      return;
    }
    if (!route?.id) return;
    let cancelled = false;
    setLoading(true);
    const load = () => api.get(`/routes/${route.id}/track`)
      .then((r) => {
        if (!cancelled) setData(r.data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    load();
    const intervalId = autoRefreshMs ? setInterval(load, autoRefreshMs) : null;
    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
    };
  }, [route?.id, trackData, refreshToken, autoRefreshMs]);

  const stops = route?.stops || [];
  const validStops = stops.filter((s) => s.lat != null && s.lng != null);
  const stopPoints = validStops.map((s) => [s.lat, s.lng]);
  const track = data?.track || [];
  const trackPath = track.map((p) => [p.lat, p.lng]);
  const driverPos = data?.currentLocation?.lat != null
    ? [data.currentLocation.lat, data.currentLocation.lng]
    : null;
  const remainingStopPoints = validStops
    .filter((s) => !s.completedAt)
    .map((s) => [s.lat, s.lng]);
  const activeRoutePath = driverPos
    ? [driverPos, ...remainingStopPoints]
    : [
        ...(route?.startPoint?.lat != null ? [[route.startPoint.lat, route.startPoint.lng]] : []),
        ...remainingStopPoints,
      ];
  const remainingRoadPath = (data?.remainingRouteCoordinates || [])
    .filter((point) => Array.isArray(point) && point.length >= 2)
    .map(([lng, lat]) => [lat, lng]);
  const displayedRoutePath = remainingRoadPath.length > 1 ? remainingRoadPath : activeRoutePath;

  const center = driverPos || stopPoints[0] || POLAND_CENTER;
  const mapPoints = [...(driverPos ? [driverPos] : []), ...stopPoints];

  return (
    <MapContainer
      center={center}
      zoom={stopPoints.length > 1 || trackPath.length > 1 ? 11 : 13}
      style={{ height: '100%', width: '100%' }}
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; OpenStreetMap'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {/* Ślad kierowcy — pogrubiona pomarańczowa linia */}
      {trackPath.length > 1 && (
        <Polyline positions={trackPath} pathOptions={{ color: '#f59e0b', weight: 4, opacity: 0.7 }} />
      )}

      {/* Planowana linia trasy — przerywana niebieska */}
      {displayedRoutePath.length > 1 && (
        <Polyline positions={displayedRoutePath} pathOptions={{ color: '#2563eb', dashArray: '6 6', weight: 4, opacity: 0.7 }} />
      )}

      {/* Przystanki */}
      {stopPoints.map((p, i) => (
        <Marker
          key={i}
          position={p}
          icon={makeStopIcon(i, stopPoints.length, !!validStops[i]?.completedAt)}
        >
          <Popup>
            <strong>#{i + 1} — {validStops[i]?.title || validStops[i]?.city}</strong>
            <br />
            {formatAddress(validStops[i])}
            {validStops[i]?.completedAt && (
              <>
                <br />
                <span style={{ color: '#16a34a' }}>
                  ✓ {new Date(validStops[i].completedAt).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </>
            )}
          </Popup>
        </Marker>
      ))}

      {/* Bieżąca pozycja kierowcy */}
      {driverPos && (
        <Marker position={driverPos} icon={makeDriverIcon()}>
          <Popup>
            <strong>Pozycja kierowcy</strong>
            {data?.currentLocation?.speed != null && (
              <>
                <br />
                prędkość: {Math.round((data.currentLocation.speed || 0) * 3.6)} km/h
              </>
            )}
            {data?.currentLocation?.accuracy != null && (
              <>
                <br />
                dokładność: ±{Math.round(data.currentLocation.accuracy)} m
              </>
            )}
            {data?.currentLocation?.receivedAt && (
              <>
                <br />
                <span style={{ color: '#64748b' }}>
                  {new Date(data.currentLocation.receivedAt).toLocaleString('pl-PL')}
                </span>
              </>
            )}
          </Popup>
        </Marker>
      )}
      <TrackingMapController driverPos={driverPos} points={mapPoints} />
    </MapContainer>
  );
}
