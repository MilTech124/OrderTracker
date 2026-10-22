import { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Home } from 'lucide-react';
import QRCode from 'qrcode';
import { buildRoutePrintModel, buildPrintStages, stageLabel } from '../../lib/routePrint.js';

// Kod QR jako SVG z macierzy modułów — synchronicznie, więc wydruk nie czeka na generowanie.
function QrCode({ text, size = 120 }) {
  const svg = useMemo(() => {
    try {
      const { modules } = QRCode.create(text, { errorCorrectionLevel: 'L' });
      const n = modules.size;
      let path = '';
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) if (modules.get(r, c)) path += `M${c} ${r}h1v1h-1z`;
      }
      return { n, path };
    } catch {
      return null; // zbyt długi adres na kod QR — etap zostaje bez obrazka
    }
  }, [text]);
  if (!svg) return <div className="grid place-items-center border border-black text-[10px]" style={{ width: size, height: size }}>brak QR</div>;
  const quiet = 2;
  const box = svg.n + quiet * 2;
  return (
    <svg width={size} height={size} viewBox={`${-quiet} ${-quiet} ${box} ${box}`} shapeRendering="crispEdges" role="img" aria-label="Kod QR nawigacji">
      <rect x={-quiet} y={-quiet} width={box} height={box} fill="#fff" />
      <path d={svg.path} fill="#000" />
    </svg>
  );
}

const WriteLine = () => <div className="h-6 border-b border-black/50" />;

/**
 * Arkusz trasy do wydruku (A4) dla kierowcy. Na ekranie jest ukryty; reguły @media print
 * w styles/index.css chowają resztę aplikacji i pokazują tylko `.print-sheet`.
 */
export default function RoutePrintSheet({ route }) {
  const model = useMemo(() => buildRoutePrintModel(route), [route]);
  const stages = useMemo(() => buildPrintStages(route), [route]);

  return createPortal(
    <div className="print-sheet text-black">
      <header className="border-b-2 border-black pb-2">
        <div className="flex items-baseline justify-between gap-4">
          <h1 className="text-2xl font-extrabold leading-tight">{model.title}</h1>
          <p className="text-sm font-bold tabular-nums">{model.date}</p>
        </div>
        <p className="mt-1 flex flex-wrap gap-x-6 gap-y-0.5 text-sm">
          {model.vehicle && <span><b>Pojazd:</b> {model.vehicle.name} {model.vehicle.plate && <span className="font-bold tabular-nums">({model.vehicle.plate})</span>}</span>}
          {model.driver && <span><b>Kierowca:</b> {model.driver.name}{model.driver.phone ? `, tel. ${model.driver.phone}` : ''}</span>}
        </p>
        <p className="mt-1 flex flex-wrap gap-x-6 gap-y-0.5 text-sm">
          {model.departure && <span><b>Wyjazd:</b> <span className="tabular-nums">{model.departure}</span></span>}
          {model.end && <span><b>{model.endLabel}</b> <span className="tabular-nums">{model.end}</span></span>}
          {model.stats.map((s) => <span key={s.label}><b>{s.label}:</b> <span className="tabular-nums">{s.value}</span></span>)}
          {model.totalAmount && <span><b>Do pobrania razem:</b> <span className="tabular-nums">{model.totalAmount}</span></span>}
        </p>
        <p className="mt-0.5 text-[11px] text-black/70">Czasy szacunkowe, bez korków.</p>
        <div className="mt-3 grid grid-cols-3 gap-4 text-xs">
          <div>Godz. wyjazdu<WriteLine /></div>
          <div>Stan licznika<WriteLine /></div>
          <div>Podpis kierowcy<WriteLine /></div>
        </div>
      </header>

      <ol className="mt-3">
        {model.stops.map((s) => (
          <li key={s.number} className="print-stop flex gap-3 border-b border-black/40 py-2.5">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-black text-lg font-extrabold">{s.number}</div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-base font-extrabold leading-tight">{s.title}{s.name ? ` — ${s.name}` : ''}</p>
                <p className="shrink-0 text-sm tabular-nums">
                  {s.arrival && <>plan ~<b>{s.arrival}</b></>}
                  {s.serviceTime && <span className="ml-2">({s.serviceTime} na miejscu)</span>}
                </p>
              </div>
              <p className="text-[15px] font-bold leading-snug">{s.address || '(brak adresu)'}</p>
              <p className="mt-0.5 flex flex-wrap gap-x-6 text-sm">
                {s.phone && <span><b>Tel.:</b> <span className="tabular-nums">{s.phone}</span></span>}
                {s.amount && <span><b>Do pobrania:</b> <span className="tabular-nums">{s.amount}</span></span>}
              </p>
              <div className="mt-1 text-sm">
                {s.notes
                  ? <p className="whitespace-pre-line"><b>Uwagi:</b> {s.notes}</p>
                  : <p className="text-black/70">Uwagi:</p>}
                {!s.notes && <><WriteLine /><WriteLine /></>}
              </div>
              <p className="mt-1.5 text-sm">☐ Dostarczono <span className="ml-3">godz. ________</span></p>
            </div>
          </li>
        ))}
        {model.returnRow && (
          <li className="print-stop flex gap-3 py-2.5">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-dashed border-black"><Home size={18} /></div>
            <div>
              <p className="text-base font-extrabold">Powrót: {model.returnRow.name}</p>
              <p className="text-[15px] font-bold">{model.returnRow.address}</p>
              {model.returnRow.arrival && <p className="text-sm">plan ~<b className="tabular-nums">{model.returnRow.arrival}</b></p>}
            </div>
          </li>
        )}
      </ol>

      {stages.length > 0 && (
        <section className="print-stop mt-3 border-t-2 border-black pt-3">
          <h2 className="text-sm font-extrabold">Nawigacja — zeskanuj telefonem (Google Maps)</h2>
          <div className="mt-2 flex flex-wrap gap-x-6 gap-y-3">
            {stages.map((stage, i) => (
              <figure key={i} className="print-stop flex w-[140px] flex-col items-center text-center">
                <QrCode text={stage.url} />
                <figcaption className="mt-1 text-[11px] font-bold leading-tight">{stageLabel(stage, i)}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <p className="mt-4 text-[10px] text-black/60">Wydrukowano {model.printedAt} · Order Tracker</p>
    </div>,
    document.body,
  );
}
