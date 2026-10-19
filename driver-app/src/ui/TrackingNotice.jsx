// Jednorazowa informacja dla kierowcy o lokalizacji (RODO, obowiązek informacyjny pracodawcy) — treść jak w PWA
// (TrackingNoticeModal), rozszerzona o jawne uzasadnienie lokalizacji w TLE, wymagane przez Androida i iOS.
// Pojawia się przed pierwszym rozpoczęciem trasy z włączonym GPS; potwierdzenie zapisuje się na koncie kierowcy.
import { useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { ShieldCheck } from 'lucide-react-native';
import AppText from './AppText.jsx';
import Button from './Button.jsx';
import { Rule } from './parts.jsx';
import { useTheme } from './ThemeContext.jsx';

const ITEMS = [
  ['Kiedy:', 'Twoja lokalizacja jest przekazywana dyspozytorowi tylko podczas realizowanej trasy — od „Rozpocznij trasę” do „Zakończ trasę”.'],
  ['Także w tle:', 'żeby ślad trasy nie miał dziur, aplikacja odczytuje pozycję również wtedy, gdy ekran jest zablokowany albo działa nawigacja. Telefon pokaże wtedy powiadomienie „Śledzenie trasy aktywne”.'],
  ['Poza trasą', 'aplikacja niczego nie śledzi. Gdy lokalizacja jest wysyłana, u góry widzisz pasek „Śledzenie aktywne”.'],
  ['Co:', 'pozycja GPS, prędkość i kierunek jazdy, razem z godziną. Dyspozytor widzi je na mapie floty.'],
  ['Jak długo:', 'dane o położeniu są przechowywane ograniczony czas po zakończeniu trasy (domyślnie 30 dni), a potem usuwane.'],
];

/** @param {{ visible: boolean, onAccept: () => Promise<void>, onCancel: () => void }} props */
export default function TrackingNotice({ visible, onAccept, onCancel }) {
  const { colors } = useTheme();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function accept() {
    setSaving(true);
    setError('');
    try {
      await onAccept();
    } catch (err) {
      setError(err?.message || 'Nie udało się zapisać potwierdzenia. Spróbuj ponownie.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel} transparent>
      <View style={{ flex: 1, backgroundColor: 'rgba(18,18,18,0.55)', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 8, borderTopRightRadius: 8, maxHeight: '90%' }}>
          <View style={{ padding: 20, paddingBottom: 12 }}>
            <AppText variant="headline">Informacja o lokalizacji</AppText>
            <AppText variant="small" tone="muted">Przeczytaj, zanim rozpoczniesz trasę</AppText>
          </View>
          <Rule />
          <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
            {ITEMS.map(([lead, text]) => (
              <AppText key={lead} variant="body">
                <AppText variant="body" style={{ fontFamily: 'Archivo_800ExtraBold' }}>{lead} </AppText>{text}
              </AppText>
            ))}
            <AppText variant="small" tone="muted">
              Administratorem danych jest Twój pracodawca. Szczegóły (cel, podstawa prawna, Twoje prawa) znajdziesz w informacji
              o przetwarzaniu danych, którą przekazała firma.
            </AppText>
            {error ? <AppText variant="small" tone="danger">{error}</AppText> : null}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 8, padding: 16, borderTopWidth: 1, borderTopColor: colors.line }}>
            <Button label="Wróć" variant="secondary" onPress={onCancel} />
            <Button label="Rozumiem, rozpocznij trasę" icon={ShieldCheck} loading={saving} onPress={accept} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
