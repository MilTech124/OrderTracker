// Lista tras kierowcy — odpowiednik client/src/pages/driver/DriverDashboard.jsx.
// Aktywna trasa to ciemny panel z jedną akcją „Wróć do trasy”; reszta to wiersze tablicy z komórką daty, grupowane dniami.
import { useMemo } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight, Play, RefreshCw, Settings, WifiOff } from 'lucide-react-native';
import { useAuth } from '../../src/auth/AuthContext.jsx';
import { useRoutes } from '../../src/routes/RoutesContext.jsx';
import { plural } from '../../src/lib/pl.js';
import { formatClock, formatDistance, formatDuration, relativeTime } from '../../src/lib/format.js';
import AppText from '../../src/ui/AppText.jsx';
import Button from '../../src/ui/Button.jsx';
import Header from '../../src/ui/Header.jsx';
import TrackingBanner from '../../src/ui/TrackingBanner.jsx';
import { BoardPanel, BoardTag } from '../../src/ui/board.jsx';
import { EmptyState, ErrorBox, StopsProgress } from '../../src/ui/parts.jsx';
import { INK_FIXED, SIGNAL, radius } from '../../src/ui/theme.js';
import { useTheme } from '../../src/ui/ThemeContext.jsx';

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Dobrej nocy';
  if (h < 12) return 'Dzień dobry';
  if (h < 18) return 'Cześć';
  return 'Dobry wieczór';
}

const MONTHS = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

function dayLabel(date) {
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86_400_000);
  if (dayKey(date) === dayKey(today)) return 'Dziś';
  if (dayKey(date) === dayKey(tomorrow)) return 'Jutro';
  return date.toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' });
}

export default function RoutesList() {
  const { driver } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const { routes, loading, error, staleAt, reload, activeRoute, premium } = useRoutes();
  const firstName = (driver?.fullName || '').split(' ')[0];

  const planned = useMemo(() => routes.filter((r) => r.status !== 'w_realizacji'), [routes]);
  const groups = useMemo(() => {
    const map = new Map();
    for (const r of planned) {
      const date = r.plannedDate ? new Date(r.plannedDate) : new Date();
      const key = dayKey(date);
      if (!map.has(key)) map.set(key, { date, items: [] });
      map.get(key).items.push(r);
    }
    return [...map.values()].sort((a, b) => a.date - b.date);
  }, [planned]);

  const open = (id) => router.push(`/route/${id}`);

  const activeDone = activeRoute ? (activeRoute.stops || []).filter((s) => s.completedAt).length : 0;
  const activeTotal = activeRoute?.stops?.length || 0;
  const activeNext = activeRoute ? (activeRoute.stops || []).find((s) => !s.completedAt) : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <Header
        title={`${greeting()}${firstName ? `, ${firstName}` : ''}`}
        subtitle={loading && routes.length === 0
          ? 'Szukam Twoich tras…'
          : routes.length
            ? `${routes.length} ${plural(routes.length, 'trasa', 'trasy', 'tras')} do przejechania`
            : 'Dziś nic nie jest przypisane'}
        banner={<TrackingBanner premium={premium} routeActive={!!activeRoute} onStart={() => activeRoute && open(activeRoute.id)} />}
        right={(
          <View style={{ flexDirection: 'row' }}>
            <Pressable onPress={() => reload()} accessibilityRole="button" accessibilityLabel="Odśwież trasy" style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
              <RefreshCw size={21} color="#FFFFFF" />
            </Pressable>
            <Pressable onPress={() => router.push('/settings')} accessibilityRole="button" accessibilityLabel="Ustawienia" style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
              <Settings size={22} color="#FFFFFF" />
            </Pressable>
          </View>
        )}
      />
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 20 }}
        refreshControl={<RefreshControl refreshing={loading && routes.length > 0} onRefresh={() => reload()} tintColor={colors.ink} />}
      >
        {staleAt ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <WifiOff size={16} color={colors.textMuted} />
            <AppText variant="small" tone="muted" style={{ flex: 1 }}>
              Brak połączenia — pokazuję dane sprzed {relativeTime(staleAt).replace(' temu', '')}.
            </AppText>
          </View>
        ) : null}

        <ErrorBox message={error}>
          <Button label="Spróbuj ponownie" variant="secondary" size="sm" onPress={() => reload()} />
        </ErrorBox>

        {/* Trasa w realizacji: jedna akcja główna */}
        {activeRoute ? (
          <BoardPanel>
            <View style={{ padding: 18, gap: 14 }}>
              <BoardTag label="W realizacji" right={<AppText variant="numLg" tone="signal">{activeDone}<AppText variant="numMd" tone="onRail">/{activeTotal}</AppText></AppText>} />
              <AppText variant="display" tone="white">{activeRoute.title}</AppText>
              <StopsProgress total={activeTotal} done={activeDone} onDark />
              {activeNext ? (
                <AppText variant="body" tone="onRail" numberOfLines={2}>
                  Następny: <AppText variant="body" tone="white" style={{ fontFamily: 'Archivo_700Bold' }}>{activeNext.title || activeNext.city}</AppText>
                  {activeNext.plannedArrivalAt ? `  ·  plan ${formatClock(activeNext.plannedArrivalAt)}` : ''}
                </AppText>
              ) : (
                <AppText variant="body" tone="onRail">Wszystkie przystanki odhaczone — zostało zakończyć trasę.</AppText>
              )}
              <Button label="Wróć do trasy" icon={Play} size="hero" onPress={() => open(activeRoute.id)} />
            </View>
          </BoardPanel>
        ) : null}

        {loading && routes.length === 0 ? (
          <View style={{ gap: 12 }} accessibilityState={{ busy: true }}>
            {[0, 1].map((i) => <View key={i} style={{ height: 96, borderRadius: 8, backgroundColor: colors.line }} />)}
          </View>
        ) : routes.length === 0 && !error ? (
          <View style={{ backgroundColor: colors.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line }}>
            <EmptyState
              title="Brak przypisanych tras"
              text="Gdy dyspozytor przypisze Ci trasę, pojawi się tutaj. Skontaktuj się z nim, jeśli powinna już być."
            />
          </View>
        ) : null}

        {/* Zaplanowane: wiersze grupowane dniami */}
        {groups.map((g) => {
          const today = dayLabel(g.date) === 'Dziś';
          return (
            <View key={dayKey(g.date)}>
              <View
                style={{
                  height: 36, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12,
                  backgroundColor: today ? SIGNAL : colors.rail, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl,
                }}
              >
                <AppText variant="colHead" style={{ color: today ? INK_FIXED : '#FFFFFF' }}>{dayLabel(g.date)}</AppText>
              </View>
              <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderTopWidth: 0, borderColor: colors.line, borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl, overflow: 'hidden' }}>
                {g.items.map((r, i) => {
                  const total = r.stops?.length || 0;
                  const drive = r.routeDurationSec != null ? r.routeDurationSec + (r.routeServiceSec || 0) : null;
                  return (
                    <Pressable
                      key={r.id}
                      onPress={() => open(r.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Trasa ${r.title}, ${total} przystanków`}
                      style={({ pressed }) => ({
                        flexDirection: 'row', alignItems: 'stretch', minHeight: 96,
                        borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.line,
                        backgroundColor: pressed ? colors.paper : 'transparent',
                      })}
                    >
                      <View style={{ width: 64, backgroundColor: today ? SIGNAL : colors.rail, alignItems: 'center', justifyContent: 'center' }}>
                        <AppText variant="numXl" style={{ color: today ? INK_FIXED : '#FFFFFF', fontSize: 30, lineHeight: 32 }}>
                          {r.plannedDate ? new Date(r.plannedDate).getDate() : '–'}
                        </AppText>
                        <AppText variant="colHead" style={{ color: today ? INK_FIXED : 'rgba(255,255,255,0.75)', fontSize: 12 }}>
                          {r.plannedDate ? MONTHS[new Date(r.plannedDate).getMonth()] : ''}
                        </AppText>
                      </View>
                      <View style={{ flex: 1, paddingVertical: 14, paddingHorizontal: 14, justifyContent: 'center', gap: 4 }}>
                        <AppText variant="title" numberOfLines={2}>{r.title}</AppText>
                        <AppText variant="small" tone="muted" numberOfLines={2}>
                          {total} {plural(total, 'przystanek', 'przystanki', 'przystanków')}
                          {r.routeDistanceMeters != null ? `  ·  ${formatDistance(r.routeDistanceMeters)}` : ''}
                          {drive != null ? `  ·  ${formatDuration(drive)}` : ''}
                          {r.returnToBase ? '  ·  z powrotem' : ''}
                        </AppText>
                        {r.plannedStartAt ? (
                          <AppText variant="label" tone="ink">wyjazd <AppText variant="numSm">{formatClock(r.plannedStartAt)}</AppText></AppText>
                        ) : null}
                      </View>
                      <View style={{ justifyContent: 'center', paddingRight: 10 }}>
                        <ChevronRight size={24} color={colors.textFaint} />
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}
