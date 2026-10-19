// Podsumowanie wyliczeń trasy — odpowiednik components/Route/RouteSummaryLine.jsx z PWA:
// dystans · jazda + czas na miejscu · godziny wyjazdu i końca. Czasy liczy serwer (szacunkowe, bez korków).
import { View } from 'react-native';
import { Clock, House, Route as RouteIcon, Timer } from 'lucide-react-native';
import AppText from './AppText.jsx';
import { useTheme } from './ThemeContext.jsx';
import { formatClock, formatDistance, formatDuration } from '../lib/format.js';

export default function RouteSummary({ route, compact = false }) {
  const { colors } = useTheme();
  const distance = route.routeDistanceMeters;
  const drive = route.routeDurationSec;
  const service = route.routeServiceSec;
  if (distance == null && drive == null) return null;

  const total = drive != null && service != null ? drive + service : null;

  if (compact) {
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 4 }}>
        {distance != null && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <RouteIcon size={13} color={colors.textFaint} />
            <AppText variant="numSm">{formatDistance(distance)}</AppText>
          </View>
        )}
        {total != null ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Clock size={13} color={colors.textFaint} />
            <AppText variant="numSm">{formatDuration(total)}</AppText>
          </View>
        ) : drive != null ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Clock size={13} color={colors.textFaint} />
            <AppText variant="numSm">{formatDuration(drive)}</AppText>
            <AppText variant="small" tone="muted">jazdy</AppText>
          </View>
        ) : null}
        {route.plannedStartAt && route.plannedEndAt ? (
          <AppText variant="numSm" tone="muted">{formatClock(route.plannedStartAt)}–{formatClock(route.plannedEndAt)}</AppText>
        ) : null}
        {route.returnToBase ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <House size={13} color={colors.textFaint} />
            <AppText variant="small" tone="muted">z powrotem</AppText>
          </View>
        ) : null}
      </View>
    );
  }

  const cells = [
    distance != null && { label: 'Dystans', value: formatDistance(distance), Icon: RouteIcon },
    drive != null && { label: 'Jazda', value: formatDuration(drive), Icon: Clock },
    service != null && { label: 'Na miejscu', value: formatDuration(service), Icon: Timer },
    total != null && { label: 'Razem', value: formatDuration(total), Icon: Clock, strong: true },
  ].filter(Boolean);

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {cells.map(({ label, value, Icon, strong }) => (
          <View
            key={label}
            style={{
              flexGrow: 1, flexBasis: '45%', backgroundColor: colors.surface, borderRadius: 8, borderWidth: 1,
              borderColor: strong ? colors.ink : colors.line, paddingVertical: 8, alignItems: 'center',
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icon size={12} color={colors.textMuted} />
              <AppText variant="label" tone="muted">{label}</AppText>
            </View>
            <AppText variant="numMd" style={{ marginTop: 4 }}>{value}</AppText>
          </View>
        ))}
      </View>
      <AppText variant="small" tone="muted">
        {route.plannedStartAt ? `Wyjazd ${formatClock(route.plannedStartAt)}` : ''}
        {route.plannedEndAt ? `${route.plannedStartAt ? ' · ' : ''}${route.returnToBase ? 'powrót' : 'koniec'} ok. ${formatClock(route.plannedEndAt)}` : ''}
        {route.plannedStartAt || route.plannedEndAt ? ' · ' : ''}czasy szacunkowe, bez korków
      </AppText>
    </View>
  );
}
