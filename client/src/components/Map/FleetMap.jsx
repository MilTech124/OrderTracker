import { useEffect, useMemo, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, ZoomControl, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Maximize2, Crosshair } from 'lucide-react';
import {
  makeVehicleIcon, makeStopIcon, ROUTE_CASING, ROUTE_CORE, TRACK_CASING, TRACK_CORE,
} from '../../lib/mapIcons.js';
import { trackSegments, GAP_STYLE } from '../../lib/trackSegments.js';
import { formatAddress } from '../../lib/googleMapsLink.js';
import { formatClock, formatDelay, relativeTime } from '../../lib/format.js';

const POLAND_CENTER = [52.0693, 19.4803];

export const entryKey = (entry) => entry.routeId || `v:${entry.vehicle?.id}`;

const FRESHNESS_LABEL = { live: 'na żywo', stale: 'nieaktualny', offline: 'brak sygnału', none: 'brak pozycji' };

function FleetController({ points, selectedPoint, follow, fitToken }) {
  const map = useMap();
  const fittedFor = useRef(null);

  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map]);

  // Dopasowanie widoku: przy pierwszych danych i na żądanie (fitToken).
  useEffect(() => {
    if (!points.length || fittedFor.current === fitToken) return;
    if (points.length === 1) map.setView(points[0], 14);
    else map.fitBounds(L.latLngBounds(points), { padding: [60, 60], maxZoom: 15 });
    fittedFor.current = fitToken;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitToken, points.length > 0]);

  // Śledzenie wybranego pojazdu: przesuwamy mapę, gdy wyjedzie poza środkowe 60% widoku.
  useEffect(() => {
    if (!follow || !selectedPoint) return;
    if (!map.getBounds().pad(-0.2).contains(selectedPoint)) map.panTo(selectedPoint);
  }, [follow, selectedPoint?.[0], selectedPoint?.[1], map]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}

function VehiclePopup({ entry, now }) {
  const pos = entry.position;
  const next = entry.next;
  return (
    <div className="min-w-[200px]">
      <p className="text-[15px] font-extrabold leading-tight">{entry.vehicle?.name || entry.title}</p>
      {entry.vehicle?.plate && <p className="mt-0.5 font-mono text-xs font-bold tracking-widest">{entry.vehicle.plate}</p>}
      {entry.driver && <p className="mt-1 text-xs text-slate-600">Kierowca: <b>{entry.driver.fullName}</b></p>}
      <div className="mt-1.5 space-y-0.5 text-xs text-slate-500">
        <p>
          Sygnał: {FRESHNESS_LABEL[entry.freshness]}
          {pos?.recordedAt ? ` · ${relativeTime(pos.recordedAt, now)}` : ''}
        </p>
        {pos?.speed != null && <p>Prędkość: {Math.round(pos.speed * 3.6)} km/h</p>}
        {pos?.source === 'device' && <p>Źródło: lokalizator w pojeździe</p>}
        {entry.progress && <p>Przystanki: {entry.progress.done}/{entry.progress.total}</p>}
        {next && (
          <p>
            Następny: <b className="text-ink">{next.title}</b>
            {next.etaAt ? ` · ok. ${formatClock(next.etaAt)}` : next.plannedAt ? ` · plan ${formatClock(next.plannedAt)}` : ''}
            {next.delayMin != null ? ` (${formatDelay(next.delayMin)})` : ''}
          </p>
        )}
        {entry.returnToBase && (entry.returning || entry.returnEtaAt) && (
          <p>
            {entry.returning ? 'Wraca do siedziby' : 'Powrót do siedziby'}
            {entry.returnEtaAt ? ` · ok. ${formatClock(entry.returnEtaAt)}` : ''}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Mapa floty: pojazdy na trasach w realizacji (oraz auta z lokalizatorem, które stoją), z kursem
 * i świeżością sygnału. Dla wybranego pojazdu rysujemy jego trasę: pozostałą drogę, przejechany
 * ślad (z przerwami w miejscach bez danych) i numerowane przystanki.
 */
export default function FleetMap({
  entries, selectedKey, onSelect, route = null, track = null, follow = true, fitToken = 0, onFit, now,
}) {
  const positioned = useMemo(() => entries.filter((e) => e.position), [entries]);
  const points = useMemo(() => positioned.map((e) => [e.position.lat, e.position.lng]), [positioned]);
  const selected = positioned.find((e) => entryKey(e) === selectedKey) || null;
  const selectedPoint = selected ? [selected.position.lat, selected.position.lng] : null;

  const trail = useMemo(() => trackSegments(track?.track || []), [track?.track]);
  const roadPath = useMemo(() => {
    const live = (track?.remainingRouteCoordinates || []);
    const planned = route?.plannedRouteCoordinates || [];
    const coords = live.length > 1 ? live : planned;
    return coords.filter((c) => Array.isArray(c) && c.length >= 2).map(([lng, lat]) => [lat, lng]);
  }, [track?.remainingRouteCoordinates, route?.plannedRouteCoordinates]);

  const stops = (route?.stops || []).filter((s) => s.lat != null && s.lng != null);
  const stopsState = track?.stopsState || [];

  return (
    <div className="relative h-full w-full">
      <MapContainer
        center={points[0] || POLAND_CENTER}
        zoom={points.length ? 12 : 6}
        scrollWheelZoom
        zoomControl={false}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ZoomControl position="bottomright" />

        {selected && roadPath.length > 1 && (
          <>
            <Polyline positions={roadPath} pathOptions={ROUTE_CASING} />
            <Polyline positions={roadPath} pathOptions={ROUTE_CORE} />
          </>
        )}
        {selected && trail.gaps.map((gap, i) => <Polyline key={`g${i}`} positions={gap} pathOptions={GAP_STYLE} />)}
        {selected && trail.segments.filter((s) => s.length > 1).map((segment, i) => (
          <span key={`t${i}`}>
            <Polyline positions={segment} pathOptions={TRACK_CASING} />
            <Polyline positions={segment} pathOptions={TRACK_CORE} />
          </span>
        ))}

        {selected && stops.map((s) => {
          const index = (route?.stops || []).indexOf(s);
          const done = !!(stopsState[index]?.completedAt ?? s.completedAt);
          return (
            <Marker key={`s${index}`} position={[s.lat, s.lng]} icon={makeStopIcon(index, { done })} zIndexOffset={400}>
              <Popup>
                <p className="text-[15px] font-extrabold leading-tight">#{index + 1} · {s.title || s.city}</p>
                <p className="mt-1 text-xs text-slate-500">{formatAddress(s)}</p>
                {s.plannedArrivalAt && <p className="mt-1 text-xs text-slate-500">Plan: {formatClock(s.plannedArrivalAt)}</p>}
              </Popup>
            </Marker>
          );
        })}

        {positioned.map((entry) => {
          const key = entryKey(entry);
          return (
            <Marker
              key={key}
              position={[entry.position.lat, entry.position.lng]}
              icon={makeVehicleIcon({
                heading: entry.position.heading,
                freshness: entry.freshness,
                label: entry.vehicle?.plate || entry.title,
                selected: key === selectedKey,
              })}
              zIndexOffset={key === selectedKey ? 1200 : 1000}
              eventHandlers={{ click: () => onSelect(key) }}
            >
              <Popup>
                <VehiclePopup entry={entry} now={now} />
              </Popup>
            </Marker>
          );
        })}

        <FleetController points={points} selectedPoint={selectedPoint} follow={follow} fitToken={fitToken} />
      </MapContainer>

      <div className="absolute left-3 top-3 z-[500] flex gap-2">
        <button type="button" onClick={onFit} className="btn btn-secondary btn-sm shadow-pop" title="Dopasuj widok do wszystkich pojazdów">
          <Maximize2 size={15} /> Wszystkie
        </button>
      </div>
      <div
        className="absolute bottom-3 left-3 z-[500] flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-slate-300 bg-surface px-2.5 py-1.5 text-[11px] font-bold text-slate-600 shadow-pop"
        aria-label="Legenda sygnału"
      >
        {[
          ['#16a34a', 'na żywo'],
          ['#d97706', 'nieaktualny'],
          ['#6b7280', 'brak sygnału'],
        ].map(([color, label]) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-full border border-[#121212]" style={{ background: color }} /> {label}
          </span>
        ))}
        {selected && (
          <span className="inline-flex items-center gap-1 text-slate-500"><Crosshair size={12} /> śledzę {selected.vehicle?.plate || selected.title}</span>
        )}
      </div>
    </div>
  );
}
