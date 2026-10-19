import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, TriangleAlert, Crosshair } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useFleetLive, useNow } from '../../lib/useFleetLive.js';
import { useRouteTrack } from '../../lib/useRouteTrack.js';
import { formatClock } from '../../lib/format.js';
import FleetMap, { entryKey } from '../Map/FleetMap.jsx';
import FleetList from './FleetList.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import { EmptyRoutesArt } from '../ui/Illustrations.jsx';
import FleetLocked from './FleetLocked.jsx';

/**
 * „Mapa floty” (Premium): pojazdy na trasach w realizacji z pozycją na żywo (odświeżanie co 10 s),
 * lista z postępem, następnym przystankiem i opóźnieniem oraz podgląd trasy wybranego pojazdu.
 */
export default function FleetView() {
  const fleet = useFleetLive({ enabled: true, intervalMs: 10_000 });
  const now = useNow(30_000);
  const [selectedKey, setSelectedKey] = useState(null);
  const [follow, setFollow] = useState(true);
  const [fitToken, setFitToken] = useState(0);
  const [route, setRoute] = useState(null);

  const selected = useMemo(
    () => fleet.entries.find((e) => entryKey(e) === selectedKey) || null,
    [fleet.entries, selectedKey],
  );
  const selectedRouteId = selected?.routeId || null;

  // Szczegóły wybranej trasy (przystanki, zaplanowana droga) — raz na wybór.
  useEffect(() => {
    setRoute(null);
    if (!selectedRouteId) return undefined;
    let cancelled = false;
    api.get(`/routes/${selectedRouteId}`)
      .then((r) => { if (!cancelled) setRoute(r.data); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [selectedRouteId]);
  const track = useRouteTrack(selectedRouteId, { enabled: !!selectedRouteId, intervalMs: 10_000 });

  // Wybrany pojazd zniknął z listy (np. trasa zakończona) — odznacz.
  useEffect(() => {
    if (selectedKey && !selected && !fleet.loading) setSelectedKey(null);
  }, [selectedKey, selected, fleet.loading]);

  // Lista: kolejne kliknięcie w ten sam wiersz odznacza pojazd; marker na mapie zawsze wybiera.
  function select(key) {
    setFollow(true);
    setSelectedKey((prev) => (prev === key ? null : key));
  }
  function selectFromMap(key) {
    setFollow(true);
    setSelectedKey(key);
  }

  if (fleet.locked) return <FleetLocked />;

  const routesCount = fleet.entries.filter((e) => e.kind === 'route').length;

  return (
    <section aria-label="Mapa floty" className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
        <span>
          W trasie: <b className="num num-sm text-ink">{routesCount}</b>
          {fleet.entries.length > routesCount && <> · stoją z lokalizatorem: <b className="num num-sm text-ink">{fleet.entries.length - routesCount}</b></>}
        </span>
        {fleet.updatedAt && <span>Odświeżono {formatClock(fleet.updatedAt)} · co 10 s</span>}
        {selected && (
          <button
            type="button"
            onClick={() => setFollow((f) => !f)}
            aria-pressed={follow}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-bold ${follow ? 'border-ink bg-signal text-[#121212]' : 'border-slate-300 text-slate-600'}`}
          >
            <Crosshair size={12} /> Śledź wybrany
          </button>
        )}
        {track.error && <span className="font-semibold text-red-600">{track.error}</span>}
      </div>

      {fleet.error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
          <TriangleAlert size={15} className="shrink-0" /> {fleet.error} — ponawiam próbę.
        </div>
      )}

      {fleet.loading ? (
        <div className="grid h-[420px] place-items-center rounded-xl border border-slate-200 bg-surface text-slate-400" aria-busy="true">
          <Loader2 className="animate-spin" size={28} />
        </div>
      ) : fleet.entries.length === 0 ? (
        <div className="card">
          <EmptyState
            art={EmptyRoutesArt}
            title="Żaden pojazd nie jest teraz w trasie"
            text="Gdy kierowca rozpocznie trasę w swoim panelu (albo auto z lokalizatorem wyśle pozycję), pojawi się tutaj na mapie."
            action={<Link to="/admin/vehicles" className="btn btn-secondary">Pojazdy i lokalizatory</Link>}
          />
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-[340px_1fr]">
          <div className="card max-h-[70dvh] overflow-y-auto lg:order-1 lg:max-h-[calc(100dvh-14rem)]">
            <FleetList entries={fleet.entries} selectedKey={selectedKey} onSelect={select} now={now} />
          </div>
          <div className="card h-[55dvh] min-h-[360px] overflow-hidden lg:order-2 lg:h-[calc(100dvh-14rem)]">
            <FleetMap
              entries={fleet.entries}
              selectedKey={selectedKey}
              onSelect={selectFromMap}
              route={route}
              track={track.data}
              follow={follow}
              fitToken={fitToken}
              onFit={() => { setSelectedKey(null); setFitToken((t) => t + 1); }}
              now={now}
            />
          </div>
        </div>
      )}
    </section>
  );
}
