// Klocki „tablicy odjazdów” dla kierowcy: ciemny panel z żółtą godziną, przypięty na dole pasek akcji,
// wiersz przystanku ze schematem stacji. Żółć tylko jako wypełnienie z tuszem albo jako cyfry na czarnej szynie.
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppText from './AppText.jsx';
import { StationNode } from './parts.jsx';
import { INK_FIXED, SIGNAL, radius } from './theme.js';
import { useTheme } from './ThemeContext.jsx';

/** Czarny panel (szyna). W ciemnym motywie dostaje jasny obrys, żeby oddzielić się od tła. */
export function BoardPanel({ children, style }) {
  const { colors, scheme } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.rail,
          borderRadius: radius.xl,
          borderWidth: scheme === 'dark' ? 1 : 0,
          borderColor: colors.lineStrong,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Pasek etykiety panelu: żółta pigułka z tuszem + opcjonalny element po prawej. */
export function BoardTag({ label, right }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View style={{ backgroundColor: SIGNAL, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.sm }}>
        <AppText variant="colHead" tone="fixedInk">{label}</AppText>
      </View>
      {right}
    </View>
  );
}

/**
 * Przypięty do dołu ekranu pasek akcji: jedna akcja główna (kciuk), reszta pod nią. Uwzględnia dolny margines systemowy.
 */
export function ActionDock({ children }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderTopWidth: 3,
        borderTopColor: colors.ink,
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: Math.max(insets.bottom, 12),
        gap: 8,
      }}
    >
      {children}
    </View>
  );
}

/**
 * Wiersz przystanku na liście: stacja, nazwa, adres w jednej linii, plan po prawej i opcjonalna akcja.
 * state: 'next' | 'todo' | 'done'.
 */
export function StopRow({ index, stop, first, last, state = 'todo', time, note, action, address }) {
  const { colors } = useTheme();
  const done = state === 'done';
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'stretch',
        minHeight: 72,
        backgroundColor: state === 'next' ? colors.signalSoft : 'transparent',
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: colors.line,
      }}
    >
      <StationNode label={index + 1} first={first} last={last} />
      <View style={{ flex: 1, paddingVertical: 12, paddingRight: 8, justifyContent: 'center', opacity: done ? 0.55 : 1 }}>
        <AppText variant="title" numberOfLines={2} style={{ textDecorationLine: done ? 'line-through' : 'none' }}>
          {stop.title || stop.city}
        </AppText>
        <AppText variant="small" tone="muted" numberOfLines={1} style={{ marginTop: 2 }}>{address}</AppText>
        {note ? <AppText variant="label" tone={done ? 'success' : 'muted'} style={{ marginTop: 4 }}>{note}</AppText> : null}
      </View>
      {time ? (
        <View style={{ justifyContent: 'center', paddingRight: action ? 0 : 14, opacity: done ? 0.55 : 1 }}>
          <AppText variant="numMd">{time}</AppText>
        </View>
      ) : null}
      {action}
    </View>
  );
}

export { INK_FIXED };
