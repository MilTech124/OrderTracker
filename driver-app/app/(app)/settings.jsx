// Ustawienia: aplikacja nawigacyjna, motyw, oszczędzanie baterii, diagnostyka śledzenia, wersja, wylogowanie.
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { ArrowLeft, BatteryCharging, ChevronRight, LogOut } from 'lucide-react-native';
import { useAuth } from '../../src/auth/AuthContext.jsx';
import { confirmAction } from '../../src/lib/confirm';
import { useNavApp } from '../../src/lib/useNavApp.js';
import { formatClock } from '../../src/lib/format.js';
import { useTrackingState } from '../../src/tracking/useTrackingState.js';
import AppText from '../../src/ui/AppText.jsx';
import Button from '../../src/ui/Button.jsx';
import Header from '../../src/ui/Header.jsx';
import { Card, Rule } from '../../src/ui/parts.jsx';
import { INK_FIXED, SIGNAL } from '../../src/ui/theme.js';
import { useTheme } from '../../src/ui/ThemeContext.jsx';

const THEMES = [
  { id: 'system', label: 'Jak w telefonie' },
  { id: 'light', label: 'Jasny' },
  { id: 'dark', label: 'Ciemny' },
];

function Segment({ options, value, onChange, label }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => {
        const selected = value === o.id;
        return (
          <Pressable
            key={o.id}
            onPress={() => onChange(o.id)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={{
              minHeight: 48, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 6, borderWidth: 2,
              borderColor: selected ? INK_FIXED : colors.lineStrong, backgroundColor: selected ? SIGNAL : colors.surface,
            }}
          >
            <AppText variant="label" style={{ color: selected ? INK_FIXED : colors.ink, fontSize: 14 }}>{o.label}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

function Row({ k, v }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <AppText variant="small" tone="muted">{k}</AppText>
      <AppText variant="numSm" style={{ flexShrink: 1, textAlign: 'right' }}>{v}</AppText>
    </View>
  );
}

export default function Settings() {
  const router = useRouter();
  const { colors, mode, setMode } = useTheme();
  const { driver, signOut } = useAuth();
  const { navApp, setNavApp, apps } = useNavApp();
  const { state, session } = useTrackingState();
  const [leaving, setLeaving] = useState(false);

  async function confirmSignOut() {
    const tracking = !!session && !session.paused;
    const ok = await confirmAction({
      title: 'Wylogować?',
      message: tracking
        ? 'Wylogowanie zatrzyma śledzenie trasy. Niewysłane pozycje zostaną wysłane po ponownym zalogowaniu.'
        : 'Zalogujesz się ponownie e-mailem i hasłem.',
      confirmLabel: 'Wyloguj',
      destructive: true,
    });
    if (!ok) return;
    setLeaving(true);
    await signOut();
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <Header
        title="Ustawienia"
        subtitle={driver?.fullName || driver?.email}
        left={(
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Wróć" style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
            <ArrowLeft size={22} color="#FFFFFF" />
          </Pressable>
        )}
      />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 20 }}>
        <View style={{ gap: 8 }}>
          <AppText variant="title">Aplikacja nawigacyjna</AppText>
          <Segment label="Aplikacja nawigacyjna" options={apps} value={navApp} onChange={setNavApp} />
        </View>
        <View style={{ gap: 8 }}>
          <AppText variant="title">Motyw</AppText>
          <Segment label="Motyw" options={THEMES} value={mode} onChange={setMode} />
        </View>

        <Pressable onPress={() => router.push('/battery')} accessibilityRole="button">
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, minHeight: 56 }}>
              <BatteryCharging size={22} color={colors.ink} />
              <View style={{ flex: 1 }}>
                <AppText variant="title">Oszczędzanie baterii</AppText>
                <AppText variant="small" tone="muted">Co ustawić, żeby śledzenie nie gasło w tle</AppText>
              </View>
              <ChevronRight size={22} color={colors.textFaint} />
            </View>
          </Card>
        </Pressable>

        <View style={{ gap: 8 }}>
          <AppText variant="title">Diagnostyka śledzenia</AppText>
          <Card>
            <View style={{ padding: 16, gap: 6 }}>
              <Row k="Usługa lokalizacji" v={state.active ? 'działa' : 'zatrzymana'} />
              <Row k="Trasa" v={session?.routeId ? session.routeId.slice(-6) : '—'} />
              <Row k="Uprawnienie" v={{ granted: 'Zawsze', 'foreground-only': 'Tylko przy użyciu', denied: 'Brak', unknown: 'Nieznane' }[state.permission] || '—'} />
              <Row k="Sygnał GPS" v={{ ok: 'dobry', weak: 'słaby', lost: 'brak', acquiring: 'szukam', idle: '—' }[state.gps] || '—'} />
              <Row k="Ostatnia pozycja" v={state.lastFixAt ? formatClock(state.lastFixAt) : '—'} />
              <Row k="Dokładność" v={state.lastFix?.accuracy ? `±${Math.round(state.lastFix.accuracy)} m` : '—'} />
              <Row k="Ostatnia wysyłka" v={state.lastSentAt ? formatClock(state.lastSentAt) : '—'} />
              <Row k="W kolejce" v={String(state.queued)} />
              <Row k="Pauza" v={state.paused || '—'} />
              <Row k="Błąd wysyłki" v={session?.lastError || '—'} />
            </View>
          </Card>
        </View>

        <Rule />
        <Button label="Wyloguj" icon={LogOut} variant="secondary" size="main" loading={leaving} onPress={confirmSignOut} />
        <AppText variant="small" tone="faint" style={{ textAlign: 'center' }}>
          Order Tracker Kierowca · wersja {Constants.expoConfig?.version || '—'}
        </AppText>
      </ScrollView>
    </View>
  );
}
