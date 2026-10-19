// Pasek mini-nawigacji: najbliższy manewr (strzałka + odległość + tekst), ETA do przystanku. Ciemna szyna z żółtą strzałką
// (żółć tylko jako element graficzny na czerni — zgodnie z DESIGN.md).
import { View } from 'react-native';
import { ArrowLeft, ArrowRight, ArrowUp, ArrowUpLeft, ArrowUpRight, Flag, Loader, RotateCw, Undo2 } from 'lucide-react-native';
import AppText from './AppText.jsx';
import { BoardPanel } from './board.jsx';
import { SIGNAL } from './theme.js';
import { formatDuration } from '../lib/format.js';
import { formatNavDistance, stepIcon, stepText } from '../lib/navSteps.js';

const ICONS = {
  up: ArrowUp, upLeft: ArrowUpLeft, upRight: ArrowUpRight, left: ArrowLeft, right: ArrowRight, uturn: Undo2, roundabout: RotateCw, arrive: Flag,
};

export default function NavBanner({ nav, upcoming, distance, arrived, hasPos, error }) {
  const waiting = !hasPos || !nav;
  const Icon = waiting ? Loader : arrived ? Flag : ICONS[stepIcon(upcoming)] || ArrowUp;
  const title = waiting ? null : arrived ? 'Jesteś na miejscu' : formatNavDistance(distance);
  const text = waiting
    ? (!hasPos ? 'Czekam na sygnał GPS…' : error || 'Wyznaczam trasę…')
    : arrived ? 'Dojechałeś do celu' : stepText(upcoming);

  return (
    <BoardPanel>
      <View
        accessible
        accessibilityRole="summary"
        accessibilityLabel={[title, text].filter(Boolean).join('. ')}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 }}
      >
        <Icon size={46} color={SIGNAL} strokeWidth={2.5} />
        <View style={{ flex: 1 }}>
          {title ? <AppText variant="display" tone="white" style={{ fontSize: 30, lineHeight: 32 }}>{title}</AppText> : null}
          <AppText variant="body" tone="onRail" numberOfLines={2}>{text}</AppText>
        </View>
        {nav ? (
          <View style={{ alignItems: 'flex-end' }}>
            <AppText variant="numMd" tone="white">{formatNavDistance(nav.distanceMeters)}</AppText>
            <AppText variant="label" tone="onRail">{formatDuration(nav.durationSec)}</AppText>
          </View>
        ) : null}
      </View>
    </BoardPanel>
  );
}
