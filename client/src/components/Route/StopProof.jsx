import { useEffect, useState } from 'react';
import { Camera, Loader2, PenLine, TriangleAlert, X } from 'lucide-react';
import { api } from '../../lib/api.js';
import { formatClock } from '../../lib/format.js';

// Dowód dostawy przy przystanku: zdjęcia z telefonu kierowcy i podpis klienta.
// Zdjęcia są prywatne w magazynie — <img> nie wyśle nagłówka Authorization, więc pobieramy je jako blob (axios z tokenem)
// i pokazujemy przez URL.createObjectURL. Podpis to obrysy rysowane jako inline SVG (bez obrazu, bez cudzego SVG).

function useProofImage(routeId, stopIndex, photoId) {
  const [state, setState] = useState({ url: null, error: '' });
  useEffect(() => {
    let cancelled = false;
    let objectUrl = null;
    setState({ url: null, error: '' });
    api
      .get(`/routes/${routeId}/stop/${stopIndex}/photos/${photoId}`, { responseType: 'blob' })
      .then((res) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(res.data);
        setState({ url: objectUrl, error: '' });
      })
      .catch((err) => {
        if (cancelled) return;
        const gone = err.response?.status === 404;
        setState({ url: null, error: gone ? 'Zdjęcie usunięte po okresie przechowywania' : 'Nie udało się pobrać zdjęcia' });
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [routeId, stopIndex, photoId]);
  return state;
}

function Lightbox({ url, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Zdjęcie dostawy"
      className="fixed inset-0 z-[1200] grid place-items-center bg-[#121212]/85 p-4"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-lg bg-surface text-ink"
        aria-label="Zamknij zdjęcie"
      >
        <X size={20} />
      </button>
      <img src={url} alt="Zdjęcie dostawy" className="max-h-full max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
    </div>
  );
}

function PhotoThumb({ routeId, stopIndex, photo, index }) {
  const { url, error } = useProofImage(routeId, stopIndex, photo.id);
  const [open, setOpen] = useState(false);
  const label = `Zdjęcie dostawy ${index + 1}${photo.takenAt ? `, ${formatClock(photo.takenAt)}` : ''}`;

  if (error) {
    return (
      <div className="flex h-[72px] w-[72px] flex-col items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 text-center" title={error}>
        <TriangleAlert size={16} className="text-slate-400" />
        <span className="text-[10px] leading-tight text-slate-500">brak pliku</span>
      </div>
    );
  }
  if (!url) {
    return (
      <div className="grid h-[72px] w-[72px] place-items-center rounded-lg border border-slate-200 bg-slate-50" aria-busy="true">
        <Loader2 size={18} className="animate-spin text-slate-400" />
      </div>
    );
  }
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative h-[72px] w-[72px] overflow-hidden rounded-lg border-2 border-ink"
        aria-label={`${label} — powiększ`}
        title={label}
      >
        <img src={url} alt={label} className="h-full w-full object-cover" />
      </button>
      {open && <Lightbox url={url} onClose={() => setOpen(false)} />}
    </>
  );
}

function SignatureView({ signature }) {
  const { width, height, strokes } = signature;
  return (
    <div className="inline-block">
      {/* zawsze biała tablica i tusz — jak tablica rejestracyjna w DESIGN.md, także w ciemnym motywie */}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Podpis klienta${signature.signerName ? `: ${signature.signerName}` : ''}`}
        className="h-24 w-auto max-w-full rounded-lg border-2 border-ink bg-white"
      >
        {strokes.map((stroke, i) => (
          <path
            key={i}
            d={stroke.map(([x, y], k) => `${k === 0 ? 'M' : 'L'}${x} ${y}`).join(' ')}
            fill="none"
            stroke="#121212"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </svg>
      <p className="mt-1 text-xs text-slate-600">
        {signature.signerName ? <b className="text-ink">{signature.signerName}</b> : 'Podpis klienta'}
        {signature.signedAt ? <> · <span className="num num-sm">{formatClock(signature.signedAt)}</span></> : null}
      </p>
    </div>
  );
}

/**
 * @param {{ routeId: string, stopIndex: number, stop: object }} props
 * `stop.proof` (szczegóły trasy) ma zdjęcia i obrysy podpisu; lista tras daje tylko `proofSummary` — wtedy pokazujemy licznik.
 */
export default function StopProof({ routeId, stopIndex, stop }) {
  const proof = stop.proof;
  const summary = stop.proofSummary;
  const photos = proof?.photos || [];
  const signature = proof?.signature || null;

  if (!proof) {
    if (!summary || (!summary.photos && !summary.signed)) return null;
    return (
      <p className="mt-1.5 flex items-center gap-3 text-xs text-slate-600">
        {summary.photos > 0 && <span className="inline-flex items-center gap-1"><Camera size={12} /> {summary.photos}</span>}
        {summary.signed && <span className="inline-flex items-center gap-1"><PenLine size={12} /> podpis</span>}
      </p>
    );
  }
  if (!photos.length && !signature) return null;

  return (
    <div className="mt-2 space-y-2">
      <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-slate-500">
        <Camera size={12} /> Dowód dostawy
      </p>
      {photos.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {photos.map((photo, i) => (
            <PhotoThumb key={photo.id} routeId={routeId} stopIndex={stopIndex} photo={photo} index={i} />
          ))}
        </div>
      )}
      {signature && <SignatureView signature={signature} />}
    </div>
  );
}
