// Pole podpisu klienta: palec rysuje kreski (PanResponder), obraz to SVG z obrysów. Wynik to lista kresek
// (zob. lib/signature.js), a nie obraz — dokładnie to przyjmuje serwer i rysuje panel dyspozytora.
import { useMemo, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import AppText from './AppText.jsx';
import { INK_FIXED, radius } from './theme.js';
import { useTheme } from './ThemeContext.jsx';
import { extendStroke, startStroke, strokePath } from '../lib/signature.js';

const HEIGHT = 220;

/**
 * @param {{ strokes: number[][][], onChange: (strokes: number[][][]) => void, onDrawingChange?: (drawing: boolean) => void,
 *   onSize?: (size: {width: number, height: number}) => void }} props
 */
export default function SignaturePad({ strokes, onChange, onDrawingChange, onSize }) {
  const { colors } = useTheme();
  const [size, setSize] = useState({ width: 0, height: HEIGHT });
  const state = useRef({ strokes, size });
  state.current = { strokes, size };

  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    // ScrollView nie może przejąć gestu w trakcie podpisywania
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      onDrawingChange?.(true);
      const { locationX, locationY } = e.nativeEvent;
      onChange(startStroke(state.current.strokes, locationX, locationY, state.current.size));
    },
    onPanResponderMove: (e) => {
      const { locationX, locationY } = e.nativeEvent;
      onChange(extendStroke(state.current.strokes, locationX, locationY, state.current.size));
    },
    onPanResponderRelease: () => onDrawingChange?.(false),
    onPanResponderTerminate: () => onDrawingChange?.(false),
  }), [onChange, onDrawingChange]);

  const empty = strokes.length === 0;
  return (
    <View
      accessibilityLabel="Pole podpisu klienta"
      accessibilityHint="Poproś klienta o podpisanie palcem w tym polu"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSize({ width, height });
        onSize?.({ width, height });
      }}
      {...responder.panHandlers}
      style={{
        height: HEIGHT,
        backgroundColor: '#FFFFFF',
        borderRadius: radius.xl,
        borderWidth: 2,
        borderColor: colors.ink,
        overflow: 'hidden',
      }}
    >
      {/* Podpis zawsze na białym tle i tuszem — także w ciemnym motywie (jak tablica rejestracyjna w DESIGN.md) */}
      <Svg width="100%" height="100%" pointerEvents="none">
        {strokes.map((stroke, i) => (
          stroke.length > 1
            ? <Path key={i} d={strokePath(stroke)} stroke={INK_FIXED} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            : null
        ))}
      </Svg>
      {empty ? (
        <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
          <AppText variant="body" tone="fixedInk" style={{ opacity: 0.35 }}>Podpis klienta</AppText>
        </View>
      ) : null}
      <View pointerEvents="none" style={{ position: 'absolute', left: 16, right: 16, bottom: 36, height: 1.5, backgroundColor: 'rgba(18,18,18,0.25)' }} />
    </View>
  );
}
