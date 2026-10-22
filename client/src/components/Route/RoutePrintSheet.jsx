import { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Home } from 'lucide-react';
import QRCode from 'qrcode';
import { buildRoutePrintModel, buildPrintQr, qrCaption } from '../../lib/routePrint.js';

// Kod QR jako SVG z macierzy modułów — synchronicznie, więc wydruk nie czeka na generowanie.
function QrCode({ text, size }) {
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
      return null; // zbyt długi adres na kod QR — bez obrazka
    }
  }, [text]);
  if (!svg) return null;
  const quiet = 2;
  const box = svg.n + quiet * 2;
  return (
    <svg width={size} height={size} viewBox={`${-quiet} ${-quiet} ${box} ${box}`} shapeRendering="crispEdges" role="img" aria-label="Kod QR nawigacji">
      <rect x={-quiet} y={-quiet} width={box} height={box} fill="#fff" />
      <path d={svg.path} fill="#000" />
    </svg>
  );
}

// Pole do wpisania odręcznie: podpis nad linią.
const Fill = ({ label }) => (
  <span className="inline-flex items-end gap-1">
    {label}<span className="inline-block w-24 border-b border-black/60" />
  </span>
);

/**
 * Arkusz trasy do wydruku (A4) dla kierowcy, zagęszczony tak, by na stronie mieściło się 10+ przystanków.
 * Na ekranie jest ukryty; reguły @media print w styles/index.css chowają resztę aplikacji
 * i pokazują tylko `.print-sheet`.
 */
export default function RoutePrintSheet({ route }) {
  const model = useMemo(() => buildRoutePrintModel(route), [route]);
  const qr = useMemo(() => buildPrintQr(route), [route]);

  return createPortal(
    <div className="print-sheet text-black">
      <header className="flex items-start gap-4 border-b-2 border-black pb-1.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <h1 className="truncate text-xl font-extrabold leading-tight">{model.title}</h1>
            <p className="shrink-0 text-sm font-bold tabular-nums">{model.date}</p>
          </div>
          <p className="mt-0.5 text-[12px]">
            {model.vehicle && <span><b>Pojazd:</b> {model.vehicle.name} {model.vehicle.plate && <b className="tabular-nums">({model.vehicle.plate})</b>}</span>}
            {model.vehicle && model.driver && <span className="mx-2">·</span>}
            {model.driver && <span><b>Kierowca:</b> {model.driver.name}{model.driver.phone ? `, tel. ${model.driver.phone}` : ''}</span>}
          </p>
          <p className="mt-0.5 text-[12px]">
            {model.stats.map((s, i) => (
              <span key={s.label}>{i > 0 && <span className="mx-2">·</span>}<b>{s.label}:</b> <span className="tabular-nums">{s.value}</span></span>
            ))}
            {model.totalAmount && (
              <span>{model.stats.length > 0 && <span className="mx-2">·</span>}<b>Do pobrania:</b> <span className="tabular-nums">{model.totalAmount}</span></span>
            )}
          </p>
          <p className="mt-1.5 flex flex-wrap gap-x-5 text-[11px]">
            <Fill label="Godz. wyjazdu" />
            <Fill label="Stan licznika" />
            <Fill label="Podpis kierowcy" />
          </p>
        </div>
        {qr && (
          <figure className="print-stop flex shrink-0 flex-col items-center text-center">
            <QrCode text={qr.url} size={88} />
            <figcaption className="max-w-[100px] text-[9px] font-bold leading-tight">{qrCaption(qr)}</figcaption>
          </figure>
        )}
      </header>

      <ol>
        {model.stops.map((s) => (
          <li key={s.number} className="print-stop grid grid-cols-[30px_1.15fr_1fr] gap-x-3 border-b border-black/40 py-1.5">
            <div className="flex flex-col items-center gap-0.5">
              <div className="grid h-6 w-6 place-items-center rounded-full border-2 border-black text-[13px] font-extrabold leading-none">{s.number}</div>
              <span className="text-[15px] leading-none" aria-label="Dostarczono">☐</span>
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-extrabold leading-tight">{s.heading}</p>
              <p className="text-[12.5px] font-bold leading-snug">{s.address || '(brak adresu)'}</p>
              {(s.phone || s.amount) && (
                <p className="text-[12px] leading-snug">
                  {s.phone && <span className="tabular-nums">Tel. {s.phone}</span>}
                  {s.phone && s.amount && <span className="mx-2">·</span>}
                  {s.amount && <span><b>Do pobrania:</b> <span className="tabular-nums">{s.amount}</span></span>}
                </p>
              )}
            </div>
            <div className="min-w-0 border-l border-black/30 pl-3 text-[11.5px] leading-snug">
              {s.notes
                ? <p className="whitespace-pre-line"><b>Uwagi:</b> {s.notes}</p>
                : (
                  <>
                    <p className="text-[10px] text-black/60">Uwagi</p>
                    <div className="h-[17px] border-b border-black/40" />
                    <div className="h-[17px] border-b border-black/40" />
                  </>
                )}
            </div>
          </li>
        ))}
        {model.returnRow && (
          <li className="print-stop flex items-center gap-3 py-1.5">
            <div className="grid h-6 w-[30px] place-items-center"><Home size={18} /></div>
            <p className="text-[13px]"><b>Powrót: {model.returnRow.name}</b>{model.returnRow.address ? `, ${model.returnRow.address}` : ''}</p>
          </li>
        )}
      </ol>

      <p className="mt-2 text-[9px] text-black/60">Wydrukowano {model.printedAt} · Order Tracker</p>
    </div>,
    document.body,
  );
}
