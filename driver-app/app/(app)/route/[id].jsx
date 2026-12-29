// Ekran trasy kierowcy — odpowiednik client/src/pages/driver/DriverActiveRoute.jsx, bez mapy i ETA na żywo
// (zakres minimalny, WYTYCZNE rozdz. 6). Układ „tablicy odjazdów”: na górze ciemny panel z bieżącym przystankiem
// i żółtą godziną, pod nim lista, a na dole przypięty pasek z JEDNĄ akcją główną pod kciuk.
import { useMemo, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft, Ban, Camera, Check, ChevronDown, ChevronUp, Flag, Lock, MapPin, Navigation, PartyPopper, Phone, Play, Satellite, Timer, Undo2, WifiOff,
} from 'lucide-react-native';
import { useRoutes } from '../../../src/routes/RoutesContext.jsx';
import { useRouteDetail } from '../../../src/routes/useRouteDetail.js';
import { useStartFlow } from '../../../src/routes/useStartFlow.js';
import { formatAddress, hasAddress } from '../../../src/lib/address.js';
import { confirmAction } from '../../../src/lib/confirm';
import { formatClock, formatDistance, formatDuration, formatMinutes, relativeTime } from '../../../src/lib/format.js';
import { hasCoords } from '../../../src/lib/geo.js';
import { followingTarget, stopNavUrl } from '../../../src/lib/navigation.js';
import { useNavApp } from '../../../src/lib/useNavApp.js';
import { useStopNavigation } from '../../../src/nav/useStopNavigation.js';
import NavBanner from '../../../src/ui/NavBanner.jsx';
import NavMap from '../../../src/ui/NavMap';
import { buildMapUpdate } from '../../../src/lib/navMap.js';
import AppText from '../../../src/ui/AppText.jsx';
import Button from '../../../src/ui/Button.jsx';
import Header from '../../../src/ui/Header.jsx';
import TrackingBanner from '../../../src/ui/TrackingBanner.jsx';
import TrackingNotice from '../../../src/ui/TrackingNotice.jsx';
import { ActionDock, BoardPanel, BoardTag, StopRow } from '../../../src/ui/board.jsx';
import { ErrorBox, StationNode, StopsProgress } from '../../../src/ui/parts.jsx';
import { INK_FIXED, SIGNAL, radius } from '../../../src/ui/theme.js';
import { useTheme } from '../../../src/ui/ThemeContext.jsx';

// Otwarcie nawigacji w obsłudze dotyku, ZANIM czekamy na serwer (WYTYCZNE rozdz. 3 i 6).
function openNavigation(url) {
  if (!url) return;
  Linking.openURL(url).catch(() => {
    Alert.alert('Nawigacja', 'Nie udało się otworzyć aplikacji nawigacyjnej. Zainstaluj ją albo wybierz inną w panelu przystanku.');
  });
}

const callPhone = (phone) => Linking.openURL(`tel:${String(phone).replace(/\s/g, '')}`).catch(() => {});

function Metric({ label, value }) {
  return (
    <View style={{ flex: 1 }}>
      <AppText variant="numLg" tone="white">{value}</AppText>
      <AppText variant="colHead" tone="onRail" style={{ marginTop: 2 }}>{label}</AppText>
    </View>
  );
}

export default function DriverRoute() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { colors } = useTheme();
  const { premium } = useRoutes();
  const { navApp, setNavApp, apps } = useNavApp();
  const d = useRouteDetail(id);
  const flow = useStartFlow({ start: d.start, routeId: id, premium });
  const [showDone, setShowDone] = useState(false);
  // Mini-nawigacja w aplikacji (Premium): do następnego przystanku z współrzędnymi; Google Maps/Waze zostają jako zapas.
  const navIdx = d.done ? d.done.findIndex((x) => !x) : -1;
  const navStop = navIdx >= 0 ? d.stops[navIdx] : null;
  const inAppNav = premium && d.route?.status === 'w_realizacji' && hasCoords(navStop);
  const stopNav = useStopNavigation({ routeId: id, stopIndex: navIdx, stop: navStop, enabled: inAppNav });
  const mapUpdate = useMemo(
    () => buildMapUpdate({ pos: stopNav.pos, nav: stopNav.nav, stop: navStop }),
    [stopNav.pos, stopNav.nav, navStop],
  );

  const { route, stops, done, allDone, pendingIdx } = d;
  const isPlanned = route?.status === 'zaplanowana';
  const isActive = route?.status === 'w_realizacji';
  const isClosed = route?.status === 'zakonczona' || route?.status === 'anulowana';

  // ── widoki zastępcze ────────────────────────────────────────────────────────

  if (d.loading && !route) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.paper }}>
        <Header title="Trasa" left={<BackButton onPress={() => router.back()} />} />
        <View style={{ padding: 16, gap: 12 }} accessibilityState={{ busy: true }}>
          <View style={{ height: 260, borderRadius: 8, backgroundColor: colors.line }} />
          <View style={{ height: 160, borderRadius: 8, backgroundColor: colors.line }} />
        </View>
      </View>
    );
  }

  if (!route) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.paper }}>
        <Header title="Trasa" left={<BackButton onPress={() => router.back()} />} />
        <View style={{ padding: 16, gap: 12 }}>
          <ErrorBox message={d.error || 'Nie udało się pobrać trasy. Sprawdź połączenie z internetem.'} />
          <Button label="Spróbuj ponownie" size="main" onPress={() => d.reload()} />
          <Button label="Wróć do listy" variant="secondary" size="main" onPress={() => router.back()} />
        </View>
      </View>
    );
  }

  // ── dane do wyświetlenia ────────────────────────────────────────────────────

  const completedCount = done.filter(Boolean).length;
  const nextIdx = done.findIndex((x) => !x);
  const nextStop = nextIdx >= 0 ? stops[nextIdx] : null;
  const base = route.returnToBase && route.startPoint && (hasCoords(route.startPoint) || hasAddress(route.startPoint))
    ? route.startPoint
    : null;
  const stopsView = stops.map((s, i) => ({ ...s, completedAt: done[i] ? s.completedAt || 'pending' : null }));
  const following = nextIdx >= 0 ? followingTarget(stopsView, nextIdx, base, navApp) : null;
  const followingUrl = following && !inAppNav ? stopNavUrl(following.target, navApp) : null;
  const showNext = isActive && !allDone && nextStop;
  const arrivedAt = nextStop?.arrivedAt || null;
  const nextUrl = nextStop ? stopNavUrl(nextStop, navApp) : null;
  const proofOf = (stop) => (stop?.proof?.photos?.length || 0) + (stop?.proof?.signed ? 1 : 0);
  const proofCount = proofOf(nextStop) + (d.proofPending || 0);
  const openProof = (idx) => router.push({ pathname: '/proof/[id]', params: { id, stop: String(idx) } });

  async function confirmFinish() {
    const ok = await confirmAction({
      title: 'Zakończyć trasę?',
      message: 'Zamówienia z trasy dostaną status „Dostarczone”.',
      confirmLabel: 'Zakończ trasę',
    });
    if (ok) d.finish().catch(() => {});
  }

  function deliverAndNavigate(idx, url) {
    openNavigation(url); // najpierw nawigacja, potem odhaczenie (outbox wyśle, nawet bez zasięgu)
    d.toggleStop(idx);
  }

  const undoButton = (idx, stop) => (
    <View style={{ flexDirection: 'row' }}>
      <RowButton
        label={`Dowód dostawy: ${stop.title || stop.city}`}
        onPress={() => openProof(idx)}
        icon={<Camera size={22} color={colors.textMuted} />}
        muted
      />
      <RowButton
      label={`Cofnij odhaczenie: ${stop.title || stop.city}`}
      onPress={() => d.toggleStop(idx)}
      icon={<Undo2 size={22} color={colors.textMuted} />}
      muted
    />
    </View>
  );
  const tickButton = (idx, stop) => (
    <RowButton
      label={`Odhacz jako dostarczone: ${stop.title || stop.city}`}
      onPress={() => d.toggleStop(idx)}
      icon={<Check size={24} color={colors.ink} strokeWidth={3} />}
    />
  );

  const rowOf = (idx, state, { first, last, action }) => {
    const stop = stops[idx];
    const waiting = pendingIdx.has(idx);
    return (
      <StopRow
        key={idx}
        index={idx}
        stop={stop}
        first={first}
        last={last}
        state={state}
        address={formatAddress(stop) || '(brak adresu)'}
        time={state === 'done' ? null : stop.plannedArrivalAt ? formatClock(stop.plannedArrivalAt) : null}
        note={state === 'done'
          ? (waiting ? 'czeka na wysłanie' : stop.completedAt && stop.completedAt !== 'pending' ? `odhaczono ${formatClock(stop.completedAt)}` : 'odhaczono')
          : stop.amount != null ? `do pobrania ${stop.amount} zł` : null}
        action={action}
      />
    );
  };

  // Lista: przy aktywnej trasie „Dalej” (bez bieżącego) + zwijane „Zrobione”; przy zaplanowanej/zamkniętej — wszystko.
  const activeList = isActive;
  const remaining = stops.map((_, i) => i).filter((i) => !done[i] && i !== nextIdx);
  const doneIdx = stops.map((_, i) => i).filter((i) => done[i]);
  const allIdx = stops.map((_, i) => i);

  const sectionTitle = (text, extra) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, marginBottom: 8 }}>
      <AppText variant="colHead" tone="muted">{text}</AppText>
      {extra}
    </View>
  );

  const listCard = (children) => (
    <View style={{ backgroundColor: colors.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
      {children}
    </View>
  );

  const baseRow = base ? (
    <View style={{ flexDirection: 'row', alignItems: 'stretch', minHeight: 72, borderTopWidth: 1, borderTopColor: colors.line }}>
      <StationNode variant="hq" last />
      <View style={{ flex: 1, paddingVertical: 12, paddingRight: 12, justifyContent: 'center' }}>
        <AppText variant="title">Powrót do siedziby</AppText>
        <AppText variant="small" tone="muted" numberOfLines={1} style={{ marginTop: 2 }}>{formatAddress(base)}</AppText>
        {route.returnLegDurationSec > 0 ? (
          <AppText variant="label" tone="muted" style={{ marginTop: 4 }}>dojazd ok. {formatDuration(route.returnLegDurationSec)}</AppText>
        ) : null}
      </View>
      {route.plannedEndAt ? (
        <View style={{ justifyContent: 'center', paddingRight: 14 }}>
          <AppText variant="numMd">{formatClock(route.plannedEndAt)}</AppText>
        </View>
      ) : null}
    </View>
  ) : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <Header
        title={route.title}
        subtitle={isActive ? 'W realizacji' : isPlanned ? 'Zaplanowana' : route.status === 'zakonczona' ? 'Zakończona' : 'Anulowana'}
        banner={<TrackingBanner premium={premium} routeActive={isActive} onStart={flow.begin} />}
        left={<BackButton onPress={() => router.back()} />}
        right={stops.length ? (
          <View style={{ paddingRight: 12, alignItems: 'flex-end' }}>
            <AppText variant="numLg" tone="signal">{completedCount}<AppText variant="numMd" tone="onRail">/{stops.length}</AppText></AppText>
          </View>
        ) : null}
      >
        <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10 }}>
          <StopsProgress total={stops.length} done={completedCount} onDark />
        </View>
      </Header>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28, gap: 20 }}>
        {d.staleAt ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <WifiOff size={16} color={colors.textMuted} />
            <AppText variant="small" tone="muted" style={{ flex: 1 }}>
              Brak połączenia — dane sprzed {relativeTime(d.staleAt).replace(' temu', '')}.
            </AppText>
          </View>
        ) : null}
        {d.pendingCount > 0 ? (
          <View style={{ backgroundColor: colors.signalSoft, borderRadius: 6, padding: 12 }}>
            <AppText variant="small" style={{ fontFamily: 'Archivo_700Bold' }}>
              {d.pendingCount} {d.pendingCount === 1 ? 'odhaczenie czeka' : 'odhaczeń czeka'} na wysłanie — pójdą, gdy wróci internet.
            </AppText>
          </View>
        ) : null}
        {!premium && !isClosed ? <GpsLockedPanel /> : null}
        <ErrorBox message={d.actionError || (route && d.error)} />

        {/* ── Panel główny ─────────────────────────────────────────────── */}
        {isPlanned ? (
          <BoardPanel>
            <View style={{ padding: 18, gap: 16 }}>
              <BoardTag label="Gotowa do startu" />
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
                <AppText variant="board" tone="signal">{route.plannedStartAt ? formatClock(route.plannedStartAt) : '—'}</AppText>
                <AppText variant="colHead" tone="onRail" style={{ paddingBottom: 8 }}>wyjazd</AppText>
              </View>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <Metric label="Przystanki" value={String(stops.length)} />
                {route.routeDistanceMeters != null ? <Metric label="Dystans" value={formatDistance(route.routeDistanceMeters)} /> : null}
                {route.routeDurationSec != null ? (
                  <Metric label="Razem" value={formatDuration(route.routeDurationSec + (route.routeServiceSec || 0))} />
                ) : null}
              </View>
              <AppText variant="small" tone="onRail">
                {premium
                  ? 'Po starcie Twoja lokalizacja trafia do dyspozytora do końca trasy, także przy zablokowanym ekranie i w nawigacji.'
                  : 'Po starcie odhaczasz przystanki, a dyspozytor widzi postęp trasy.'}
                {route.plannedEndAt ? ` ${base ? 'Powrót' : 'Koniec'} ok. ${formatClock(route.plannedEndAt)}, czasy szacunkowe, bez korków.` : ''}
              </AppText>
            </View>
          </BoardPanel>
        ) : null}

        {showNext && inAppNav ? (
          <NavBanner
            nav={stopNav.nav}
            upcoming={stopNav.upcoming}
            distance={stopNav.distanceToManeuver}
            arrived={stopNav.arrived}
            hasPos={!!stopNav.pos}
            error={stopNav.error}
          />
        ) : null}

        {showNext && inAppNav ? <NavMap update={mapUpdate} /> : null}

        {showNext ? (
          <BoardPanel>
            <View style={{ padding: 18, gap: 14 }}>
              <BoardTag
                label="Następny przystanek"
                right={<AppText variant="numMd" tone="onRail">{nextIdx + 1} z {stops.length}</AppText>}
              />
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
                <AppText variant="board" tone="signal">{nextStop.plannedArrivalAt ? formatClock(nextStop.plannedArrivalAt) : '—'}</AppText>
                <AppText variant="colHead" tone="onRail" style={{ paddingBottom: 8 }}>plan</AppText>
              </View>
              <View style={{ gap: 6 }}>
                <AppText variant="display" tone="white" style={{ fontSize: 32, lineHeight: 35 }}>{nextStop.title || nextStop.city}</AppText>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                  <MapPin size={18} color={SIGNAL} style={{ marginTop: 3 }} />
                  <AppText variant="body" tone="onRail" style={{ flex: 1, fontSize: 17 }}>{formatAddress(nextStop) || '(brak adresu)'}</AppText>
                </View>
              </View>
              {nextStop.amount != null || nextStop.serviceMinutes != null ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {nextStop.amount != null ? (
                    <View style={{ backgroundColor: SIGNAL, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 6 }}>
                      <AppText variant="numMd" tone="fixedInk">Do pobrania {nextStop.amount} zł</AppText>
                    </View>
                  ) : null}
                  {nextStop.serviceMinutes != null ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 6 }}>
                      <Timer size={16} color="#FFFFFF" />
                      <AppText variant="label" tone="white">pobyt {formatMinutes(nextStop.serviceMinutes)}</AppText>
                    </View>
                  ) : null}
                </View>
              ) : null}
              {arrivedAt ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: SIGNAL, borderRadius: radius.lg, padding: 12 }}>
                  <MapPin size={18} color={INK_FIXED} />
                  <AppText variant="label" tone="fixedInk" style={{ flex: 1, fontSize: 15 }}>
                    Jesteś na miejscu od {formatClock(arrivedAt)} ({formatDuration(Math.max(0, Date.now() - new Date(arrivedAt).getTime()) / 1000)})
                  </AppText>
                </View>
              ) : null}
              <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
                <AppText variant="label" tone="onRail">Nawigacja:</AppText>
                {apps.map((app) => {
                  const selected = navApp === app.id;
                  return (
                    <Pressable
                      key={app.id}
                      onPress={() => setNavApp(app.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      style={{
                        minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 6, borderWidth: 1.5,
                        borderColor: selected ? SIGNAL : 'rgba(255,255,255,0.3)', backgroundColor: selected ? SIGNAL : 'transparent',
                      }}
                    >
                      <AppText variant="label" style={{ color: selected ? INK_FIXED : '#FFFFFF' }}>{app.label}</AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </BoardPanel>
        ) : null}

        {isActive && allDone ? (
          <BoardPanel>
            <View style={{ padding: 18, gap: 12 }}>
              <BoardTag label="Wszystko odhaczone" />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <PartyPopper size={30} color={SIGNAL} />
                <AppText variant="display" tone="white" style={{ flex: 1 }}>Zostało zakończyć trasę</AppText>
              </View>
              <AppText variant="body" tone="onRail">
                {base
                  ? `Wróć do siedziby: ${base.name || 'siedziba firmy'}, ${formatAddress(base)}.${route.plannedEndAt ? ` Planowany powrót ${formatClock(route.plannedEndAt)}.` : ''} Trasę możesz zakończyć po powrocie albo wcześniej, jeśli dyspozytor tego nie wymaga.`
                  : 'Zakończ trasę, żeby dyspozytor widział, że jesteś po wszystkim.'}
              </AppText>
            </View>
          </BoardPanel>
        ) : null}

        {isClosed ? (
          <BoardPanel>
            <View style={{ padding: 18, gap: 10 }}>
              <BoardTag label={route.status === 'zakonczona' ? 'Zakończona' : 'Anulowana'} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                {route.status === 'zakonczona' ? <PartyPopper size={30} color={SIGNAL} /> : <Ban size={30} color={SIGNAL} />}
                <AppText variant="display" tone="white" style={{ flex: 1 }}>
                  {route.status === 'zakonczona' ? 'Trasa zakończona' : 'Trasa anulowana'}
                </AppText>
              </View>
              <AppText variant="body" tone="onRail">
                {route.status === 'zakonczona'
                  ? `Odhaczono ${completedCount} z ${stops.length} przystanków. Dziękujemy!`
                  : 'Dyspozytor anulował tę trasę. Śledzenie lokalizacji zostało wyłączone.'}
              </AppText>
            </View>
          </BoardPanel>
        ) : null}

        {/* ── Lista przystanków ────────────────────────────────────────── */}
        {activeList ? (
          <>
            {remaining.length > 0 || base ? (
              <View>
                {sectionTitle(`Dalej · ${remaining.length}`)}
                {listCard(
                  <>
                    {remaining.map((i, k) => rowOf(i, 'todo', {
                      first: false,
                      last: k === remaining.length - 1 && !base,
                      action: tickButton(i, stops[i]),
                    }))}
                    {baseRow}
                  </>,
                )}
              </View>
            ) : null}
            {doneIdx.length > 0 ? (
              <View>
                <Pressable
                  onPress={() => setShowDone((v) => !v)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showDone }}
                  style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 }}
                >
                  <AppText variant="colHead" tone="muted">Zrobione · {doneIdx.length}</AppText>
                  {showDone ? <ChevronUp size={20} color={colors.textMuted} /> : <ChevronDown size={20} color={colors.textMuted} />}
                </Pressable>
                {showDone ? listCard(
                  doneIdx.map((i, k) => rowOf(i, 'done', { first: false, last: k === doneIdx.length - 1, action: undoButton(i, stops[i]) })),
                ) : null}
              </View>
            ) : null}
          </>
        ) : (
          <View>
            {sectionTitle(`Przystanki · ${stops.length}`)}
            {listCard(
              <>
                {allIdx.map((i) => rowOf(i, done[i] ? 'done' : 'todo', { first: i === 0, last: i === stops.length - 1 && !base, action: undefined }))}
                {baseRow}
              </>,
            )}
          </View>
        )}
      </ScrollView>

      {/* ── Pasek akcji: jedna akcja główna pod kciuk ─────────────────── */}
      <ActionDock>
        {isPlanned ? (
          <Button label="Rozpocznij trasę" icon={Play} size="hero" loading={flow.running || d.busy === 'start'} onPress={flow.begin} />
        ) : null}

        {showNext ? (
          <>
            <Button
              label={followingUrl ? (following.isBase ? 'Dostarczone i nawiguj do siedziby' : 'Dostarczone i nawiguj dalej') : 'Dostarczone'}
              icon={Check}
              size="hero"
              onPress={() => (followingUrl ? deliverAndNavigate(nextIdx, followingUrl) : d.toggleStop(nextIdx))}
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label={inAppNav ? apps.find((a) => a.id === navApp)?.label ?? 'Nawiguj' : 'Nawiguj'} icon={Navigation} variant="dark" size="main" disabled={!nextUrl} onPress={() => openNavigation(nextUrl)} style={{ flex: 1 }} />
              <Button
                label={proofCount ? `Dowód (${proofCount})` : 'Dowód'}
                icon={Camera}
                variant="secondary"
                size="main"
                onPress={() => openProof(nextIdx)}
                style={{ flex: 1 }}
              />
              <Button
                label={nextStop.phone ? `Zadzwoń: ${nextStop.phone}` : 'Brak telefonu'}
                icon={Phone}
                variant="secondary"
                size="main"
                iconOnly
                disabled={!nextStop.phone}
                onPress={() => callPhone(nextStop.phone)}
              />
            </View>
            {followingUrl ? (
              <Button label="Tylko dostarczone, bez nawigacji" icon={Check} variant="secondary" size="sm" onPress={() => d.toggleStop(nextIdx)} />
            ) : null}
          </>
        ) : null}

        {isActive && allDone ? (
          <>
            <Button label="Zakończ trasę" icon={Flag} variant="success" size="hero" loading={d.busy === 'finish'} onPress={confirmFinish} />
            {base && stopNavUrl(base, navApp) ? (
              <Button label="Nawiguj do siedziby" icon={Navigation} variant="dark" size="main" onPress={() => openNavigation(stopNavUrl(base, navApp))} />
            ) : null}
          </>
        ) : null}

        {isClosed ? <Button label="Wróć do listy tras" size="hero" onPress={() => router.replace('/')} /> : null}
      </ActionDock>

      <TrackingNotice visible={flow.noticeOpen} onAccept={flow.accept} onCancel={flow.cancel} />
    </View>
  );
}

function RowButton({ label, onPress, icon, muted = false }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        width: 52, height: 52, margin: 10, alignSelf: 'center', alignItems: 'center', justifyContent: 'center',
        borderRadius: radius.lg, borderWidth: 2,
        borderColor: muted ? colors.lineStrong : colors.ink,
        backgroundColor: muted ? colors.paper : colors.surface,
      }}
    >
      {icon}
    </Pressable>
  );
}

function BackButton({ onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Wróć do listy tras"
      style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginLeft: -4 }}
    >
      <ArrowLeft size={24} color="#FFFFFF" />
    </Pressable>
  );
}

// Wersja panelu GPS dla planu basic — wygaszona z plakietką Premium.
// Start/koniec trasy i odhaczanie przystanków działają nadal (nie są premium-only).
function GpsLockedPanel() {
  const { colors } = useTheme();
  return (
    <View style={{ backgroundColor: colors.signalSoft, borderRadius: 8, borderWidth: 1, borderColor: colors.lineStrong, padding: 14, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Satellite size={18} color={colors.textMuted} />
        <AppText variant="title" style={{ flex: 1 }}>Śledzenie GPS</AppText>
        <View style={{ backgroundColor: INK_FIXED, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 3 }}>
          <AppText variant="label" tone="signal">Premium</AppText>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <Lock size={16} color={colors.ink} style={{ marginTop: 2 }} />
        <AppText variant="small" tone="muted" style={{ flex: 1 }}>
          Wysyłanie lokalizacji jest dostępne w planie Premium. Start i koniec trasy oraz odhaczanie przystanków działają normalnie.
        </AppText>
      </View>
    </View>
  );
}
