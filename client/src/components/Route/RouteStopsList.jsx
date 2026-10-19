import { DndContext, closestCenter, PointerSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, X, Home, Timer, MapPinOff } from 'lucide-react';
import { formatAddress } from '../../lib/googleMapsLink.js';
import { formatClock, formatDistance, formatDuration } from '../../lib/format.js';
import { hasCoords } from '../../lib/geo.js';

/** Kolumna „stacji": linia trasy przechodząca przez żółte okręgi z numerami (jak schemat linii). */
export function StationNode({ label, first = false, last = false, variant = 'stop' }) {
  return (
    <div className="relative grid w-10 shrink-0 place-items-center self-stretch">
      <span
        className={`absolute left-1/2 w-1 -translate-x-1/2 bg-ink ${first ? 'top-1/2' : 'top-0'} ${last ? 'bottom-1/2' : 'bottom-0'}`}
        aria-hidden="true"
      />
      {variant === 'hq' ? (
        <span className="relative z-[1] grid h-8 w-8 place-items-center rounded-md border-[3px] border-signal bg-[#121212] text-signal">
          <Home size={15} strokeWidth={2.6} />
        </span>
      ) : (
        <span className="num num-md relative z-[1] grid h-8 w-8 place-items-center rounded-full border-[3px] border-[#121212] bg-signal text-[#121212] shadow-[0_0_0_2px_rgb(var(--surface))]">
          {label}
        </span>
      )}
    </div>
  );
}

const SERVICE_OPTIONS = [0, 5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240];

// Wybór czasu pobytu na przystanku (min) — natywny <select> działa dobrze na telefonie.
function ServiceSelect({ stop, minutes, onChange }) {
  const options = SERVICE_OPTIONS.includes(minutes)
    ? SERVICE_OPTIONS
    : [...SERVICE_OPTIONS, minutes].sort((a, b) => a - b);
  return (
    <label className="inline-flex items-center gap-1">
      <Timer size={12} className="text-slate-400" aria-hidden="true" />
      <span className="sr-only">Czas na miejscu: {stop.title}</span>
      <select
        className="h-7 rounded border border-slate-300 bg-surface px-1 text-xs font-bold text-ink hover:border-slate-400"
        value={minutes}
        onChange={(e) => onChange(stop.id, Number(e.target.value))}
      >
        {options.map((m) => <option key={m} value={m}>{m === 0 ? 'bez pobytu' : formatDuration(m * 60)}</option>)}
      </select>
    </label>
  );
}

function StopInfo({ stop, info, minutes, onServiceChange }) {
  const unpinned = !hasCoords(stop);
  if (!info && !onServiceChange && !unpinned) return null;
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600">
      {unpinned || info?.skipped ? (
        <span className="inline-flex items-center gap-1 font-bold text-amber-800">
          <MapPinOff size={12} /> brak pinezki — poza wyliczeniem
        </span>
      ) : (
        <>
          {info?.arriveAt && <span className="num num-sm text-ink" title="Planowany przyjazd">~{formatClock(info.arriveAt)}</span>}
          {info?.legDurationSec > 0 && (
            <span title="Dojazd od poprzedniego punktu">
              dojazd {formatDuration(info.legDurationSec)} · {formatDistance(info.legDistanceMeters)}
            </span>
          )}
        </>
      )}
      {onServiceChange && !unpinned && <ServiceSelect stop={stop} minutes={minutes} onChange={onServiceChange} />}
    </div>
  );
}

function SortableItem({ id, index, count, hasStart, stop, onRemove, info, minutes, onServiceChange, isLast }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.65 : 1,
    zIndex: isDragging ? 10 : undefined,
  };
  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`flex items-stretch border-b border-slate-200 bg-surface ${isDragging ? 'shadow-pop' : ''}`}
    >
      <StationNode label={index + 1} first={index === 0 && !hasStart} last={isLast} />
      <div className="min-w-0 flex-1 py-2.5 pr-1">
        <p className="truncate text-sm font-bold leading-tight text-ink">{stop.title}</p>
        <p className="truncate text-xs text-slate-500">{formatAddress(stop) || '(brak adresu)'}</p>
        <StopInfo stop={stop} info={info} minutes={minutes} onServiceChange={onServiceChange} />
      </div>
      <button
        {...attributes}
        {...listeners}
        className="grid w-9 shrink-0 cursor-grab touch-none place-items-center text-slate-400 hover:text-ink active:cursor-grabbing"
        aria-label={`Przeciągnij, aby zmienić kolejność: ${stop.title}`}
      >
        <GripVertical size={18} />
      </button>
      <button
        onClick={() => onRemove(stop.id)}
        className="grid w-9 shrink-0 place-items-center text-slate-400 hover:text-danger"
        aria-label={`Usuń z trasy: ${stop.title}`}
        title="Usuń z trasy"
      >
        <X size={17} />
      </button>
    </li>
  );
}

/**
 * Lista przystanków trasy (przeciąganie zmienia kolejność).
 *  - schedule: mapa id przystanku → { arriveAt, legDurationSec, legDistanceMeters, skipped } z planu,
 *  - getServiceMinutes(stop) + onServiceChange(id, minuty): edycja czasu pobytu na przystanku,
 *  - returnToBase/endsAt/returnLeg: wiersz powrotu do siedziby na końcu listy.
 */
export default function RouteStopsList({
  stops,
  onReorder,
  onRemove,
  startPoint = null,
  departAt = null,
  schedule = null,
  getServiceMinutes = null,
  onServiceChange = null,
  returnToBase = false,
  returnLeg = null,
  endsAt = null,
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
  );

  function handleDragEnd(event) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = stops.findIndex((s) => s.id === active.id);
    const newIndex = stops.findIndex((s) => s.id === over.id);
    onReorder(arrayMove(stops, oldIndex, newIndex));
  }

  if (stops.length === 0) {
    return <p className="text-sm text-slate-500">Brak punktów. Zaznacz zamówienia z listy obok.</p>;
  }

  const hasStart = !!startPoint;
  const showReturn = hasStart && returnToBase;

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={stops.map((s) => s.id)} strategy={verticalListSortingStrategy}>
        <ul className="overflow-hidden rounded-lg border border-slate-200 bg-surface">
          {hasStart && (
            <li className="flex items-stretch border-b border-slate-200 bg-slate-50">
              <StationNode variant="hq" first />
              <div className="min-w-0 flex-1 py-2.5 pr-3">
                <p className="truncate text-sm font-bold leading-tight text-ink">{startPoint.name || 'Siedziba firmy'}</p>
                <p className="truncate text-xs text-slate-500">
                  Start trasy{departAt ? <> · wyjazd <span className="num num-sm text-ink">{formatClock(departAt)}</span></> : null}
                </p>
              </div>
            </li>
          )}
          {stops.map((stop, idx) => (
            <SortableItem
              key={stop.id}
              id={stop.id}
              index={idx}
              count={stops.length}
              hasStart={hasStart}
              stop={stop}
              onRemove={onRemove}
              info={schedule ? schedule[stop.id] : null}
              minutes={getServiceMinutes ? getServiceMinutes(stop) : null}
              onServiceChange={onServiceChange}
              isLast={idx === stops.length - 1 && !showReturn}
            />
          ))}
          {showReturn && (
            <li className="flex items-stretch bg-slate-50">
              <StationNode variant="hq" last />
              <div className="min-w-0 flex-1 py-2.5 pr-3">
                <p className="truncate text-sm font-bold leading-tight text-ink">Powrót do siedziby</p>
                <p className="truncate text-xs text-slate-500">
                  {endsAt ? <>ok. <span className="num num-sm text-ink">{formatClock(endsAt)}</span></> : null}
                  {returnLeg?.durationSec > 0
                    ? <>{endsAt ? ' · ' : ''}dojazd {formatDuration(returnLeg.durationSec)} · {formatDistance(returnLeg.distanceMeters)}</>
                    : null}
                </p>
              </div>
            </li>
          )}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
