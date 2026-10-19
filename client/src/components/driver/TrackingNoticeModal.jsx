import { useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { Modal } from '../ui/Modal.jsx';

/**
 * Jednorazowa informacja dla kierowcy o śledzeniu lokalizacji (obowiązek informacyjny pracodawcy).
 * Pojawia się przed pierwszym rozpoczęciem trasy z włączonym GPS; potwierdzenie zapisuje się na koncie.
 */
export default function TrackingNoticeModal({ open, onAccept, onCancel }) {
  const [saving, setSaving] = useState(false);
  if (!open) return null;

  async function accept() {
    setSaving(true);
    try {
      await onAccept();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      onClose={onCancel}
      title="Informacja o lokalizacji"
      subtitle="Przeczytaj, zanim rozpoczniesz trasę"
      size="sm"
      footer={
        <>
          <button onClick={onCancel} className="btn btn-secondary min-h-[48px]">Wróć</button>
          <button onClick={accept} disabled={saving} className="btn btn-primary min-h-[48px] flex-1">
            {saving ? <Loader2 size={18} className="animate-spin" /> : <ShieldCheck size={18} />}
            Rozumiem, rozpocznij trasę
          </button>
        </>
      }
    >
      <ul className="space-y-3 p-5 text-[15px] leading-snug text-ink">
        <li>
          <b>Kiedy:</b> Twoja lokalizacja jest przekazywana dyspozytorowi tylko podczas realizowanej trasy —
          od „Rozpocznij trasę” do „Zakończ trasę”.
        </li>
        <li>
          <b>Poza trasą</b> aplikacja niczego nie śledzi. Gdy lokalizacja jest wysyłana, u góry widzisz pasek
          „Śledzenie aktywne”.
        </li>
        <li>
          <b>Co:</b> pozycja GPS, prędkość i kierunek jazdy, razem z godziną. Dyspozytor widzi je na mapie floty.
        </li>
        <li>
          <b>Jak długo:</b> dane o położeniu są przechowywane ograniczony czas po zakończeniu trasy (domyślnie 30 dni),
          a potem usuwane.
        </li>
        <li className="text-sm text-slate-600">
          Administratorem danych jest Twój pracodawca. Szczegóły (cel, podstawa prawna, Twoje prawa) znajdziesz w informacji
          o przetwarzaniu danych, którą przekazała firma.
        </li>
      </ul>
    </Modal>
  );
}
