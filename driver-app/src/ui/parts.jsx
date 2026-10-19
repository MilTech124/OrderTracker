// Drobne elementy wspólne: karta, gruba linia, komunikat błędu, stacje trasy, pasek postępu, pusty stan.
import { View } from 'react-native';
import { House, TriangleAlert } from 'lucide-react-native';
import AppText from './AppText.jsx';
import { DANGER, INK_FIXED, SIGNAL, radius } from './theme.js';
import { useTheme } from './ThemeContext.jsx';

export function Card({ children, style, accent = false }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: radius.xl,
          borderWidth: accent ? 2 : 1,
          borderColor: accent ? colors.ink : colors.line,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Gruba linia (3 px) — sygnatura: zawsze nazywa początek treści. */
export function Rule({ style }) {
  const { colors } = useTheme();
  return <View style={[{ height: 3, backgroundColor: colors.ink }, style]} />;
}

export function ErrorBox({ message, children }) {
  const { colors } = useTheme();
  if (!message) return null;
  return (
    <View
      accessibilityRole="alert"
      style={{
        backgroundColor: colors.dangerSoft,
        borderColor: DANGER,
        borderWidth: 1,
        borderRadius: radius.lg,
        padding: 12,
        gap: 8,
      }}
    >
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
        <TriangleAlert size={18} color={colors.dangerText} style={{ marginTop: 2 }} />
        <AppText variant="body" tone="danger" style={{ flex: 1, fontFamily: 'Archivo_700Bold' }}>{message}</AppText>
      </View>
      {children}
    </View>
  );
}

/**
 * Stacja trasy: pionowa czarna linia 4 px przez żółte koło z numerem (obwódka 3 px); siedziba to czarny kwadrat
 * z żółtą obwódką. Ta sama forma co w PWA (RouteStopsList.StationNode).
 */
export function StationNode({ label, first = false, last = false, variant = 'stop' }) {
  const { colors } = useTheme();
  return (
    <View style={{ width: 44, alignItems: 'center', alignSelf: 'stretch', justifyContent: 'center' }}>
      <View
        style={{
          position: 'absolute', width: 4, backgroundColor: colors.ink,
          left: 20, top: first ? '50%' : 0, bottom: last ? '50%' : 0,
        }}
      />
      {variant === 'hq' ? (
        <View
          style={{
            width: 36, height: 36, borderRadius: radius.md, borderWidth: 3, borderColor: SIGNAL,
            backgroundColor: INK_FIXED, alignItems: 'center', justifyContent: 'center',
          }}
        >
          <House size={16} color={SIGNAL} strokeWidth={2.6} />
        </View>
      ) : (
        <View
          style={{
            width: 36, height: 36, borderRadius: 18, borderWidth: 3, borderColor: INK_FIXED,
            backgroundColor: SIGNAL, alignItems: 'center', justifyContent: 'center',
          }}
        >
          <AppText variant="numMd" tone="fixedInk" style={{ fontSize: 16 }}>{label}</AppText>
        </View>
      )}
    </View>
  );
}

/** Segmentowy pasek postępu — jeden segment na przystanek. */
export function StopsProgress({ total, done, onDark = false }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`Ukończone przystanki: ${done} z ${total}`}
      accessibilityValue={{ min: 0, max: total, now: done }}
      style={{ flexDirection: 'row', gap: 3 }}
    >
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          style={{
            flex: 1, minWidth: 6, height: 10, borderRadius: 2, borderWidth: 1,
            borderColor: i < done ? INK_FIXED : onDark ? '#3a3a3a' : colors.lineStrong,
            backgroundColor: i < done ? SIGNAL : onDark ? '#262626' : colors.paper,
          }}
        />
      ))}
    </View>
  );
}

export function EmptyState({ title, text, children }) {
  return (
    <View style={{ alignItems: 'center', padding: 28, gap: 8 }}>
      <AppText variant="headline" style={{ textAlign: 'center' }}>{title}</AppText>
      {text ? <AppText variant="body" tone="muted" style={{ textAlign: 'center', maxWidth: 320 }}>{text}</AppText> : null}
      {children}
    </View>
  );
}
