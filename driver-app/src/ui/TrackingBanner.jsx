// Pasek stanu śledzenia GPS: zawsze widoczny podczas trasy, ale tani w miejscu. Gdy wszystko gra — jedna wąska linia
// (kropka + tytuł + godzina wysyłki). Gdy coś wymaga reakcji — rozwija się o opis i przycisk. Model liczy deriveBanner.
import { useEffect, useRef } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Satellite } from 'lucide-react-native';
import AppText from './AppText.jsx';
import { DANGER, INK_FIXED, SIGNAL, SUCCESS } from './theme.js';
import { useTheme } from './ThemeContext.jsx';
import { deriveBanner } from '../tracking/bannerModel.js';
import { openAppSettings, retryTracking } from '../tracking/trackingService.js';
import { useTrackingState } from '../tracking/useTrackingState.js';

const TONES = {
  ok: { bg: SUCCESS, fg: '#FFFFFF' },
  wait: { bg: SIGNAL, fg: INK_FIXED },
  warn: { bg: SIGNAL, fg: INK_FIXED },
  bad: { bg: DANGER, fg: '#FFFFFF' },
};

function Pulse({ color }) {
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 0.25, duration: 800, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 1, duration: 800, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color, opacity }} />;
}

/** @param {{ premium: boolean, routeActive: boolean, onStart?: () => void }} props */
export default function TrackingBanner({ premium, routeActive, onStart }) {
  const { colors } = useTheme();
  const router = useRouter();
  const { state } = useTrackingState();
  const model = deriveBanner(state, { premium, routeActive });
  if (!model) return null;

  const tone = TONES[model.tone] || { bg: colors.surface, fg: colors.ink };
  const compact = model.tone === 'ok';
  const act = (type) => {
    if (type === 'start') onStart?.();
    else if (type === 'retry') retryTracking();
    else if (type === 'settings') openAppSettings();
    else if (type === 'battery') router.push('/battery');
    else if (type === 'login') router.replace('/login');
  };

  return (
    <View
      accessibilityRole="summary"
      accessibilityLiveRegion="polite"
      style={{ backgroundColor: tone.bg, paddingHorizontal: 16, paddingVertical: compact ? 6 : 10, gap: 4 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {model.pulse ? <Pulse color={tone.fg} /> : <Satellite size={16} color={tone.fg} />}
        {compact ? (
          <AppText variant="label" style={{ color: tone.fg, flex: 1 }} numberOfLines={1}>
            {model.title}<AppText variant="label" style={{ color: tone.fg, opacity: 0.85 }}> · {model.detail}</AppText>
          </AppText>
        ) : (
          <View style={{ flex: 1 }}>
            <AppText variant="label" style={{ color: tone.fg, fontSize: 15 }}>{model.title}</AppText>
            <AppText variant="small" style={{ color: tone.fg }}>{model.detail}</AppText>
          </View>
        )}
        {model.action ? (
          <Pressable
            onPress={() => act(model.action.type)}
            accessibilityRole="button"
            style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', borderWidth: 2, borderColor: tone.fg, borderRadius: 6 }}
          >
            <AppText variant="label" style={{ color: tone.fg }}>{model.action.label}</AppText>
          </Pressable>
        ) : null}
      </View>
      {model.hint ? (
        <Pressable onPress={() => act(model.hint.action.type)} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
          <AppText variant="small" style={{ color: tone.fg }}>
            {model.hint.text} <AppText variant="small" style={{ color: tone.fg, textDecorationLine: 'underline' }}>{model.hint.action.label}</AppText>
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}
