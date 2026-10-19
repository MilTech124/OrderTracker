// Przyciski wg DESIGN.md: prostokąt 6 px, waga 800. Rozmiary: hero 64 px (jedna akcja główna na ekran), main 56, md 48, sm 44.
// Primary = żółć z tuszem; dark = czarny z białym; secondary = powierzchnia z obrysem; success/danger = stałe wypełnienia.
import { ActivityIndicator, Pressable, View } from 'react-native';
import AppText from './AppText.jsx';
import { DANGER, INK_FIXED, SIGNAL, SUCCESS, radius } from './theme.js';
import { useTheme } from './ThemeContext.jsx';

const HEIGHT = { hero: 64, main: 56, md: 48, sm: 44 };

/**
 * @param {{ label: string, onPress?: () => void, variant?: 'primary'|'dark'|'secondary'|'danger'|'success'|'light',
 *   size?: 'hero'|'main'|'md'|'sm', icon?: any, iconOnly?: boolean, loading?: boolean, disabled?: boolean, style?: any }} props
 */
export default function Button({
  label, onPress, variant = 'primary', size = 'md', icon: Icon, iconOnly = false, loading = false, disabled = false, style,
}) {
  const { colors } = useTheme();
  const v = {
    primary: { bg: SIGNAL, fg: INK_FIXED, border: INK_FIXED },
    dark: { bg: INK_FIXED, fg: '#FFFFFF', border: INK_FIXED },
    light: { bg: '#FFFFFF', fg: INK_FIXED, border: INK_FIXED }, // na ciemnej szynie, także w jasnym motywie
    secondary: { bg: colors.surface, fg: colors.ink, border: colors.lineStrong },
    success: { bg: SUCCESS, fg: '#FFFFFF', border: INK_FIXED },
    danger: { bg: DANGER, fg: '#FFFFFF', border: DANGER },
  }[variant];
  const minHeight = HEIGHT[size];
  const inactive = disabled || loading;
  const big = size === 'hero';

  return (
    <Pressable
      onPress={inactive ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        {
          minHeight,
          minWidth: iconOnly ? minHeight : undefined,
          backgroundColor: v.bg,
          borderColor: v.border,
          borderWidth: big ? 2 : 1.5,
          borderRadius: radius.lg,
          paddingHorizontal: iconOnly ? 0 : big ? 20 : 16,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 10,
          opacity: inactive && !loading ? 0.45 : 1,
          transform: [{ translateY: pressed ? 2 : 0 }],
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={v.fg} /> : Icon ? <Icon size={big ? 26 : 22} color={v.fg} strokeWidth={2.5} /> : null}
      {iconOnly ? null : (
        <View style={{ flexShrink: 1 }}>
          <AppText variant="title" style={{ color: v.fg, fontSize: big ? 19 : 16, textAlign: 'center' }}>{label}</AppText>
        </View>
      )}
    </Pressable>
  );
}
