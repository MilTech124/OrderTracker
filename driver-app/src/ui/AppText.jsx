// Tekst według skali typograficznej z DESIGN.md (Archivo; nagłówki i cyfry w wąskim ścięciu).
import { Text } from 'react-native';
import { font, num } from './theme.js';
import { useTheme } from './ThemeContext.jsx';

const VARIANTS = {
  display: { fontFamily: font.narrow, fontSize: 30, lineHeight: 33, letterSpacing: -0.6 },
  headline: { fontFamily: font.black, fontSize: 22, lineHeight: 26, letterSpacing: -0.2 },
  title: { fontFamily: font.black, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: font.body, fontSize: 14, lineHeight: 19 },
  label: { fontFamily: font.bold, fontSize: 13, lineHeight: 17 },
  // nagłówek grupy / szyny: wielkie litery, szeroki rozstaw
  colHead: { fontFamily: font.narrow, fontSize: 13, lineHeight: 16, letterSpacing: 1.1, textTransform: 'uppercase' },
  numSm: num.sm,
  numMd: num.md,
  numLg: num.lg,
  numXl: num.xl,
  // godzina na tablicy odjazdów
  board: { fontFamily: font.narrow, fontSize: 64, lineHeight: 64, letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
};

/**
 * @param {{ variant?: keyof typeof VARIANTS, tone?: 'ink'|'muted'|'faint'|'danger'|'success'|'fixedInk'|'white', style?: any }} props
 */
export default function AppText({ variant = 'body', tone = 'ink', style, ...rest }) {
  const { colors } = useTheme();
  const color = {
    ink: colors.ink,
    muted: colors.textMuted,
    faint: colors.textFaint,
    danger: colors.dangerText,
    success: colors.successText,
    fixedInk: '#121212',
    signal: '#FFD500',
    onRail: 'rgba(255,255,255,0.78)',
    white: '#FFFFFF',
  }[tone];
  return <Text {...rest} style={[VARIANTS[variant], { color }, style]} />;
}
