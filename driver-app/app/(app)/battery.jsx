// Instrukcja wyłączenia ograniczeń baterii (WYTYCZNE rozdz. 6): Xiaomi, Samsung, Huawei i inni zabijają usługi w tle,
// co przerywa ślad trasy. Treść statyczna; przycisk otwiera ustawienia aplikacji.
import { Platform, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, BatteryCharging } from 'lucide-react-native';
import { Pressable } from 'react-native';
import AppText from '../../src/ui/AppText.jsx';
import Button from '../../src/ui/Button.jsx';
import Header from '../../src/ui/Header.jsx';
import { Card, Rule } from '../../src/ui/parts.jsx';
import { useTheme } from '../../src/ui/ThemeContext.jsx';
import { openAppSettings } from '../../src/tracking/trackingService.js';

const ANDROID = [
  {
    title: 'Każdy telefon z Androidem',
    steps: ['Ustawienia → Aplikacje → Order Tracker Kierowca → Bateria.', 'Wybierz „Bez ograniczeń” (czasem „Nieograniczone”).', 'Lokalizacja: ustaw dostęp „Zawsze”.'],
  },
  {
    title: 'Samsung',
    steps: ['Ustawienia → Bateria → Limity użycia w tle.', 'Wyłącz „Usypiaj nieużywane aplikacje”.', 'Dodaj aplikację do „Aplikacje, które nigdy nie są usypiane”.'],
  },
  {
    title: 'Xiaomi / Redmi / POCO',
    steps: ['Ustawienia → Aplikacje → Zarządzaj aplikacjami → Order Tracker Kierowca.', 'Włącz „Autostart”, a w „Oszczędzanie baterii” wybierz „Bez ograniczeń”.', 'W widoku ostatnich aplikacji przytrzymaj kartę aplikacji i zablokuj ją (kłódka).'],
  },
  {
    title: 'Huawei / Honor',
    steps: ['Ustawienia → Aplikacje → Uruchamianie aplikacji → Order Tracker Kierowca.', 'Wyłącz „Zarządzaj automatycznie” i włącz wszystkie trzy przełączniki (autostart, uruchamianie pośrednie, działanie w tle).'],
  },
];

const IOS = [
  {
    title: 'iPhone',
    steps: [
      'Ustawienia → Order Tracker Kierowca → Lokalizacja → „Zawsze”.',
      'Nie zamykaj aplikacji przesunięciem w górę podczas trasy — system przerwie śledzenie.',
      'Tryb niskiego zużycia energii może ograniczać pracę w tle; na czas trasy najlepiej go wyłączyć.',
    ],
  },
];

export default function Battery() {
  const router = useRouter();
  const { colors } = useTheme();
  const groups = Platform.OS === 'ios' ? IOS : ANDROID;
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <Header
        title="Oszczędzanie baterii"
        left={(
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Wróć" style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
            <ArrowLeft size={22} color="#FFFFFF" />
          </Pressable>
        )}
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 16 }}>
        <AppText variant="display">Żeby śledzenie nie gasło</AppText>
        <Rule />
        <AppText variant="body" tone="muted">
          Niektóre telefony wyłączają aplikacje działające w tle, żeby oszczędzać baterię. Wtedy dyspozytor przestaje
          widzieć Twoją pozycję. Ustaw to raz — zajmie minutę.
        </AppText>
        {groups.map((g) => (
          <Card key={g.title}>
            <View style={{ padding: 16, gap: 8 }}>
              <AppText variant="headline">{g.title}</AppText>
              {g.steps.map((s, i) => (
                <View key={s} style={{ flexDirection: 'row', gap: 10 }}>
                  <AppText variant="numMd" style={{ width: 22 }}>{i + 1}.</AppText>
                  <AppText variant="body" style={{ flex: 1 }}>{s}</AppText>
                </View>
              ))}
            </View>
          </Card>
        ))}
        <Button label="Otwórz ustawienia aplikacji" icon={BatteryCharging} size="main" onPress={openAppSettings} />
      </ScrollView>
    </View>
  );
}
