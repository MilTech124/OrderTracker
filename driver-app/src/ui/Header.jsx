// Czarna szyna u góry (jak pasek na telefonie w PWA): tytuł w wąskim ścięciu, miejsce na przyciski i pasek śledzenia.
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppText from './AppText.jsx';
import { useTheme } from './ThemeContext.jsx';

export default function Header({ title, subtitle, left, right, banner, children }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: colors.rail, paddingTop: insets.top }}>
      <View style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8 }}>
        {left}
        <View style={{ flex: 1, paddingVertical: 8 }}>
          <AppText variant="title" tone="white" numberOfLines={1} style={{ fontFamily: 'ArchivoNarrow_700Bold', fontSize: 22, lineHeight: 26, letterSpacing: -0.3 }}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="small" numberOfLines={1} style={{ color: 'rgba(255,255,255,0.7)' }}>{subtitle}</AppText>
          ) : null}
        </View>
        {right}
      </View>
      {banner}
      {children}
    </View>
  );
}
