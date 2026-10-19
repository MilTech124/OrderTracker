import { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, ZoomControl, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Check } from 'lucide-react';
import { formatAddress } from '../../lib/googleMapsLink.js';
import {
  makeStopIcon, makeVehicleIcon, ROUTE_CASING, ROUTE_CORE, TRACK_CASING, TRACK_CORE,
} from '../../lib/mapIcons.js';
import { trackSegments, GAP_STYLE } from '../../lib/trackSegments.js';
import { freshnessOf } from '../../lib/fleetStatus.js';
import { formatClock } from '../../lib/format.js';

const POLAND_CENTER = [52.0693, 19.4803];

function TrackingMapController({ driverPos, points }) {
  const map = useMap();
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map]);

  useEffect(() => {
    if (!initialized && points.length > 1) {
      map.fitBounds(L.latLngBounds(points), { padding: [40, 40] });
      setInitialized(true);
    } else if (!initialized && points.length === 1) {
      map.setView(points[0], 13);
      setInitialized(true);
    } else if (driverPos && !map.getBounds().pad(-0.2).contains(driverPos)) {
      map.panTo(driverPos);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driverPos?.[0], driverPos?.[1], JSON.stringify(points), initialized, map]);

  return null;
}

// Mapa podglądu śledzenia dla admina: przystanki + ślad + bieżąca pozycja kierowcy.
// `trackData` pochodzi ze wspólnego hooka useRouteTrack (jedno źródło dla mapy i panelu).
export default function RouteTrackingMap({ route, trackData = null }) {
  const data = trackData;
  const stops = route?.stops || [];
  const stopsState = data?.stopsState || [];
  // aktualne odhaczenia z /track mają pierwszeństwo przed listą wczytaną wcześniej
  const doneAt = (stop, index) => stopsState[index]?.completedAt ?? stop.completedAt;

  const validStops = stops
    .map((stop, index) => ({ stop, index }))
    .filter(({ stop }) => stop.lat != null && stop.lng != null);
  const stopPoints = validStops.map(({ stop }) => [stop.lat, stop.lng]);

  const trail = useMemo(() => trackSegments(data?.track || []), [data?.track]);
  const driverPos = data?.currentLocation?.lat != null
    ? [data.currentLocation.lat, data.currentLocation.lng]
    : null;
  const remainingStopPoints = validStops
    .filter(({ stop, index }) => !doneAt(stop, index))
    .map(({ stop }) => [stop.lat, stop.lng]);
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
  const freshness = freshnessOf(data?.currentLocation?.recordedAt || data?.lastPositionAt);

  return (
    <MapContainer
      center={center}
      zoom={stopPoints.length > 1 || (data?.track?.length ?? 0) > 1 ? 11 : 13}
      style={{ height: '100%', width: '100%' }}
      scrollWheelZoom
      zoomControl={false}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ZoomControl position="bottomright" />

      {/* Pozostała droga: obrys + żółty środek */}
      {displayedRoutePath.length > 1 && (
        <>
          <Polyline positions={displayedRoutePath} pathOptions={ROUTE_CASING} />
          <Polyline positions={displayedRoutePath} pathOptions={ROUTE_CORE} />
        </>
      )}

      {/* Ślad kierowcy — niebieska linia z białym obrysem; przerwy w danych bez linii „na skróty” */}
      {trail.gaps.map((gap, i) => <Polyline key={`g${i}`} positions={gap} pathOptions={GAP_STYLE} />)}
      {trail.segments.filter((segment) => segment.length > 1).map((segment, i) => (
        <span key={`t${i}`}>
          <Polyline positions={segment} pathOptions={TRACK_CASING} />
          <Polyline positions={segment} pathOptions={TRACK_CORE} />
        </span>
      ))}

      {/* Przystanki */}
      {validStops.map(({ stop, index }) => {
        const completedAt = doneAt(stop, index);
        return (
          <Marker
            key={index}
            position={[stop.lat, stop.lng]}
            icon={makeStopIcon(index, { done: !!completedAt, first: index === 0 })}
            zIndexOffset={500}
          >
            <Popup>
              <p className="text-[15px] font-extrabold leading-tight">#{index + 1} · {stop.title || stop.city}</p>
              <p className="mt-1 text-xs text-slate-500">{formatAddress(stop)}</p>
              {stop.plannedArrivalAt && <p className="mt-1 text-xs text-slate-500">Plan: {formatClock(stop.plannedArrivalAt)}</p>}
              {completedAt && (
                <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                  <Check size={13} strokeWidth={3} />
                  {formatClock(completedAt)}
                </p>
              )}
            </Popup>
          </Marker>
        );
      })}

      {/* Bieżąca pozycja kierowcy (kurs, świeżość sygnału) */}
      {driverPos && (
        <Marker
          position={driverPos}
          icon={makeVehicleIcon({ heading: data.currentLocation.heading, freshness })}
          zIndexOffset={1000}
        >
          <Popup>
            <p className="text-[15px] font-extrabold leading-tight">Pozycja kierowcy</p>
            <div className="mt-1 space-y-0.5 text-xs text-slate-500">
              {data?.currentLocation?.speed != null && (
                <p>prędkość: {Math.round((data.currentLocation.speed || 0) * 3.6)} km/h</p>
              )}
              {data?.currentLocation?.accuracy != null && (
                <p>dokładność: ±{Math.round(data.currentLocation.accuracy)} m</p>
              )}
              {data?.currentLocation?.receivedAt && (
                <p>{new Date(data.currentLocation.receivedAt).toLocaleString('pl-PL')}</p>
              )}
              {data?.currentLocation?.source === 'device' && <p>źródło: lokalizator w pojeździe</p>}
            </div>
          </Popup>
        </Marker>
      )}
      <TrackingMapController driverPos={driverPos} points={mapPoints} />
    </MapContainer>
  );
}
