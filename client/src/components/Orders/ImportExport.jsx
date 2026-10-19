import { useRef, useState } from 'react';
import { Download, Upload, Loader2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { api } from '../../lib/api.js';
import { geocodeAddress } from '../../lib/geocode.js';
import { ordersToCsv, downloadCsv, parseOrdersCsv } from '../../lib/ordersCsv.js';
import { Modal } from '../ui/Modal.jsx';

// Przyciski import/eksport CSV + okno podglądu i postępu importu.
export default function ImportExport({ orders = [], onImported }) {
  const fileRef = useRef(null);
  const [parsed, setParsed] = useState(null); // { valid, invalid } | null
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(null); // { done, total, added, noPin, failed } | null

  function handleExport() {
    const csv = ordersToCsv(orders);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsv(csv, `zamowienia_${stamp}.csv`);
  }

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // pozwól wybrać ten sam plik ponownie
    if (!file) return;
    setError('');
    setParsing(true);
    try {
      const result = await parseOrdersCsv(file);
      setParsed(result);
    } catch (err) {
      setError(err.message || 'Nie udało się odczytać pliku.');
    } finally {
      setParsing(false);
    }
  }

  const importing = progress && progress.done < progress.total;
  const finished = progress && progress.done === progress.total;

  function closeModal() {
    if (importing) return; // nie przerywaj importu
    setParsed(null);
    setProgress(null);
    setError('');
  }

  async function runImport() {
    const rows = parsed.valid;
    const state = { done: 0, total: rows.length, added: 0, noPin: 0, failed: 0 };
    setProgress({ ...state });

    for (const row of rows) {
      const payload = { ...row };
      // Geokoduj tylko gdy brak współrzędnych a jest adres/miasto.
      if (payload.lat == null && (payload.address || payload.city || payload.postalCode)) {
        try {
          const geo = await geocodeAddress({
            address: payload.address,
            city: payload.city,
            postalCode: payload.postalCode,
            country: payload.country,
          });
          payload.lat = geo.lat;
          payload.lng = geo.lng;
        } catch {
          state.noPin += 1; // zapiszemy bez pinezki
        }
      }
      try {
        await api.post('/orders', payload);
        state.added += 1;
      } catch {
        state.failed += 1;
      }
      state.done += 1;
      setProgress({ ...state });
    }

    onImported?.();
  }

  return (
    <>
      <button onClick={handleExport} className="btn btn-secondary" title="Eksportuj widoczne zamówienia do CSV">
        <Download size={16} /> <span className="hidden md:inline">Eksport</span>
      </button>
      <button
        onClick={() => fileRef.current?.click()}
        disabled={parsing}
        className="btn btn-secondary"
        title="Importuj zamówienia z pliku CSV"
      >
        {parsing ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
        <span className="hidden md:inline">Import</span>
      </button>
      <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleFile} />

      {error && !parsed && (
        <Modal
          onClose={() => setError('')}
          title="Nie udało się wczytać pliku"
          size="sm"
          footer={<button onClick={() => setError('')} className="btn btn-primary">Zamknij</button>}
        >
          <div className="flex items-start gap-3 p-5 text-red-700">
            <AlertTriangle size={20} className="mt-0.5 shrink-0" />
            <p className="text-sm">{error}</p>
          </div>
        </Modal>
      )}

      {parsed && (
        <Modal
          onClose={closeModal}
          title="Import zamówień"
          subtitle="Plik CSV"
          size="sm"
          footer={
            !progress ? (
              <>
                <button onClick={closeModal} className="btn btn-secondary">Anuluj</button>
                <button onClick={runImport} disabled={parsed.valid.length === 0} className="btn btn-primary">
                  Zaimportuj {parsed.valid.length}
                </button>
              </>
            ) : finished ? (
              <button onClick={closeModal} className="btn btn-primary">Gotowe</button>
            ) : null
          }
        >
          <div className="space-y-4 p-5">
            {!progress && (
              <>
                <p className="text-sm text-slate-700">
                  Poprawnych wierszy: <b className="text-green-700">{parsed.valid.length}</b>
                  {parsed.invalid.length > 0 && (
                    <>, z błędami: <b className="text-red-600">{parsed.invalid.length}</b></>
                  )}
                </p>
                {parsed.invalid.length > 0 && (
                  <ul className="max-h-36 space-y-0.5 overflow-auto rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                    {parsed.invalid.slice(0, 20).map((iv) => (
                      <li key={iv.line}>Wiersz {iv.line}: {iv.errors.join(', ')}</li>
                    ))}
                    {parsed.invalid.length > 20 && <li>…i {parsed.invalid.length - 20} więcej</li>}
                  </ul>
                )}
                <p className="text-xs leading-relaxed text-slate-500">
                  Wiersze bez współrzędnych zostaną zgeokodowane (Nominatim, ok. 1 na sekundę), przy wielu adresach
                  może to chwilę potrwać. Nieudane geokodowanie zapisze zamówienie bez pinezki.
                </p>
              </>
            )}

            {progress && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold">
                  {finished
                    ? <CheckCircle2 size={18} className="text-green-600" />
                    : <Loader2 size={18} className="animate-spin" />}
                  <span>{finished ? 'Zakończono' : `Importuję ${progress.done}/${progress.total}…`}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full bg-signal transition-all"
                    style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
                  />
                </div>
                <p className="text-xs text-slate-600">
                  Dodane: <b className="text-green-700">{progress.added}</b> ·
                  bez pinezki: <b className="text-amber-700">{progress.noPin}</b> ·
                  błędy: <b className="text-red-600">{progress.failed}</b>
                </p>
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
