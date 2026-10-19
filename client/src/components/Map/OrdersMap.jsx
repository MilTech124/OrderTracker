import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, ZoomControl, useMap } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import L from 'leaflet';
import { STATUS_COLOR } from '../../lib/statusColors.js';
import { getUrgencyColor } from '../../lib/urgency.js';
import { makeOrderIcon, clusterIcon } from '../../lib/mapIcons.js';
import { useSettings } from '../../context/SettingsContext.jsx';
import MapLegend from './MapLegend.jsx';
import MapModeSwitch from './MapModeSwitch.jsx';
import OrderPopup from './OrderPopup.jsx';

export { makeOrderIcon as makeStatusIcon } from '../../lib/mapIcons.js';

const POLAND_CENTER = [52.0693, 19.4803];

/** Dopasowanie widoku do punktów + przeliczenie rozmiaru po zmianie układu. */
function MapController({ points }) {
  const map = useMap();

  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map]);

  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 13);
    } else {
      map.fitBounds(L.latLngBounds(points), { padding: [48, 48] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(points)]);

  return null;
}

/** Przy wybraniu zamówienia na liście: przelot do pinezki i otwarcie dymka. */
function FocusController({ order, markerRefs, clusterRef }) {
  const map = useMap();

  useEffect(() => {
    if (!order || order.lat == null) return undefined;
    if (!map.getContainer().clientWidth) return undefined; // mapa ukryta (zakładka „Lista" na telefonie)
    map.flyTo([order.lat, order.lng], Math.max(map.getZoom(), 14), { duration: 0.6 });
    const t = setTimeout(() => {
      const marker = markerRefs.current[order.id];
      if (!marker) return;
      const cluster = clusterRef.current;
      if (cluster?.zoomToShowLayer) cluster.zoomToShowLayer(marker, () => marker.openPopup());
      else marker.openPopup();
    }, 720);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.id]);

  return null;
}

export default function OrdersMap({ orders, onMarkerClick, selectedId = null }) {
  const { settings } = useSettings();
  const [colorMode, setColorMode] = useState(settings.colorMode);
  const markerRefs = useRef({});
  const clusterRef = useRef(null);

  // Gdy zmieni się domyślny tryb w ustawieniach — podążaj za nim.
  useEffect(() => { setColorMode(settings.colorMode); }, [settings.colorMode]);

  const mapped = useMemo(() => orders.filter((o) => o.lat != null && o.lng != null), [orders]);
  const points = useMemo(() => mapped.map((o) => [o.lat, o.lng]), [mapped]);
  const selected = useMemo(() => mapped.find((o) => o.id === selectedId) || null, [mapped, selectedId]);

  function colorFor(o) {
    return colorMode === 'urgency'
      ? getUrgencyColor(o.deliveryDate, settings.urgency)
      : STATUS_COLOR[o.status] || '#2f6fde';
  }

  return (
    <div className="relative h-full w-full">
      <MapModeSwitch mode={colorMode} onChange={setColorMode} className="absolute left-3 top-3 z-[500]" />
      <MapLegend mode={colorMode} urgency={settings.urgency} className="absolute bottom-6 left-3 z-[500]" />

      <MapContainer
        center={POLAND_CENTER}
        zoom={6}
        scrollWheelZoom
        zoomControl={false}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ZoomControl position="bottomright" />
        <MarkerClusterGroup
          ref={clusterRef}
          chunkedLoading
          iconCreateFunction={clusterIcon}
          showCoverageOnHover={false}
          maxClusterRadius={46}
        >
          {mapped.map((o) => (
            <Marker
              key={o.id}
              position={[o.lat, o.lng]}
              icon={makeOrderIcon(colorFor(o), { active: o.id === selectedId })}
              ref={(r) => { if (r) markerRefs.current[o.id] = r; else delete markerRefs.current[o.id]; }}
              eventHandlers={onMarkerClick ? { click: () => onMarkerClick(o) } : undefined}
            >
              <Popup>
                <OrderPopup order={o} urgency={settings.urgency} />
              </Popup>
            </Marker>
          ))}
        </MarkerClusterGroup>
        <MapController points={points} />
        <FocusController order={selected} markerRefs={markerRefs} clusterRef={clusterRef} />
      </MapContainer>
    </div>
  );
}
