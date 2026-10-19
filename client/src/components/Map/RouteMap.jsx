import { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, ZoomControl, useMap } from 'react-leaflet';
import L from 'leaflet';
import MapLegend from './MapLegend.jsx';
import MapModeSwitch from './MapModeSwitch.jsx';
import OrderPopup from './OrderPopup.jsx';
import { STATUS_COLOR } from '../../lib/statusColors.js';
import { getUrgencyColor } from '../../lib/urgency.js';
import {
  makeOrderIcon, makeStopIcon, makeHeadquartersIcon, ROUTE_CASING, ROUTE_CORE,
} from '../../lib/mapIcons.js';
import { useSettings } from '../../context/SettingsContext.jsx';
import { Plus, Minus } from 'lucide-react';

const POLAND_CENTER = [52.0693, 19.4803];

function MapController({ points }) {
  const map = useMap();

  // Panele planowania wsuwają się i wysuwają — mapa musi przeliczyć rozmiar.
  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map]);

  useEffect(() => {
    if (points.length === 0) {
      map.setView(POLAND_CENTER, 6);
      return;
    }
    if (points.length === 1) {
      map.setView(points[0], 13);
    } else {
      map.fitBounds(L.latLngBounds(points), { padding: [56, 56] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(points)]);

  return null;
}

export default function RouteMap({
  stops = [], startPoint = null, routeCoordinates = [], backgroundOrders = [],
  onAddStop, onRemoveStop, interactive = true,
}) {
  const { settings } = useSettings();
  const [colorMode, setColorMode] = useState(settings.colorMode);

  useEffect(() => { setColorMode(settings.colorMode); }, [settings.colorMode]);

  const bgColorFor = (o) =>
    colorMode === 'urgency'
      ? getUrgencyColor(o.deliveryDate, settings.urgency)
      : STATUS_COLOR[o.status] || '#8a8d84';

  const validStops = useMemo(() => stops.filter((s) => s.lat != null && s.lng != null), [stops]);
  const stopPoints = useMemo(() => validStops.map((s) => [s.lat, s.lng]), [validStops]);
  const startPosition = startPoint?.lat != null && startPoint?.lng != null
    ? [startPoint.lat, startPoint.lng]
    : null;
  const roadPath = routeCoordinates
    .filter((point) => Array.isArray(point) && point.length >= 2)
    .map(([lng, lat]) => [lat, lng]);
  const plannedPath = roadPath.length > 1
    ? roadPath
    : (startPosition ? [startPosition, ...stopPoints] : stopPoints);

  const bgOrders = useMemo(
    () => backgroundOrders.filter(
      (o) => o.lat != null && o.lng != null && !stops.find((s) => s.id === o.id)
    ),
    [backgroundOrders, stops]
  );

  const allPoints = useMemo(
    () => [...(startPosition ? [startPosition] : []), ...stopPoints, ...bgOrders.map((o) => [o.lat, o.lng])],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [startPosition?.[0], startPosition?.[1], stopPoints, bgOrders]
  );

  return (
    <div className="relative h-full w-full">
      {interactive && (
        <>
          <MapModeSwitch mode={colorMode} onChange={setColorMode} className="absolute left-1/2 top-3 z-[500] -translate-x-1/2" />
          <div className="absolute bottom-[76px] left-3 z-[500] md:bottom-5 md:left-auto md:right-[60px]">
            <MapLegend mode={colorMode} urgency={settings.urgency} />
          </div>
        </>
      )}

      <MapContainer
        center={POLAND_CENTER}
        zoom={6}
        scrollWheelZoom
        zoomControl={false}
        className="route-page-map"
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ZoomControl position="bottomright" />

        {/* pozostałe zamówienia — klikalne, jeśli przekazano onAddStop */}
        {bgOrders.map((o) => (
          <Marker
            key={o.id}
            position={[o.lat, o.lng]}
            icon={makeOrderIcon(bgColorFor(o))}
            opacity={onAddStop ? 0.9 : 0.5}
          >
            <Popup>
              <OrderPopup order={o} urgency={settings.urgency}>
                {onAddStop && (
                  <button onClick={() => onAddStop(o)} className="btn btn-primary btn-sm mt-1 w-full">
                    <Plus size={15} /> Dodaj do trasy
                  </button>
                )}
              </OrderPopup>
            </Popup>
          </Marker>
        ))}

        {/* linia trasy: obrys + żółty środek */}
        {plannedPath.length > 1 && (
          <>
            <Polyline positions={plannedPath} pathOptions={ROUTE_CASING} />
            <Polyline positions={plannedPath} pathOptions={ROUTE_CORE} />
          </>
        )}

        {startPosition && (
          <Marker position={startPosition} icon={makeHeadquartersIcon()}>
            <Popup>
              <p className="text-[15px] font-extrabold leading-tight">{startPoint.name || 'Siedziba firmy'}</p>
              <p className="mt-1 text-xs text-slate-500">
                {[startPoint.address, startPoint.postalCode, startPoint.city].filter(Boolean).join(', ')}
              </p>
              <p className="mt-1.5 text-xs font-bold">Początek planowanej trasy</p>
            </Popup>
          </Marker>
        )}

        {/* numerowane stacje trasy */}
        {validStops.map((stop, idx) => (
          <Marker
            key={stop.id}
            position={[stop.lat, stop.lng]}
            icon={makeStopIcon(idx, { first: idx === 0 && !startPosition })}
            zIndexOffset={500}
          >
            <Popup>
              <OrderPopup order={{ ...stop, title: `${idx + 1}. ${stop.title}` }}>
                {onRemoveStop && (
                  <button onClick={() => onRemoveStop(stop.id)} className="btn btn-secondary btn-sm mt-1 w-full">
                    <Minus size={15} /> Usuń z trasy
                  </button>
                )}
              </OrderPopup>
            </Popup>
          </Marker>
        ))}

        <MapController points={allPoints.length ? allPoints : [POLAND_CENTER]} />
      </MapContainer>
    </div>
  );
}
