// Tokeny „Żółty Rozkład Odjazdów” z DESIGN.md. Żółć sygnałowa występuje WYŁĄCZNIE jako wypełnienie z tekstem tuszu
// (nigdy jako tekst ani cienka linia na białym). Pełne wypełnienia z białym tekstem: tylko danger / success.
// Wartości ciemnego motywu, których DESIGN.md nie podaje (linie, tekst wyciszony), dobrano pod kontrast ≥ 4,5:1.

export const SIGNAL = '#FFD500';
export const INK_FIXED = '#121212'; // tusz stały (tekst na żółci, także w ciemnym motywie)
export const DANGER = '#C8261E';
export const SUCCESS = '#187A3F';

export const palette = {
  light: {
    paper: '#EEEFEB',
    surface: '#FFFFFF',
    ink: '#121212',
    rail: '#141414',
    line: '#E1E2DC',
    lineStrong: '#C9CBC3',
    textMuted: '#5A5D54',
    textFaint: '#6F7268',
    signalSoft: '#FFF6C2',
    dangerSoft: '#FDECEA',
    dangerText: '#C8261E',
    successText: '#187A3F',
    amberText: '#8A5300',
    inverse: '#FFFFFF',
  },
  dark: {
    paper: '#121310',
    surface: '#1C1D1A',
    ink: '#F7F7F2',
    rail: '#090908',
    line: '#2E302A',
    lineStrong: '#464940',
    textMuted: '#B5B8AE',
    textFaint: '#9A9D93',
    signalSoft: '#3A3306',
    dangerSoft: '#3A1512',
    dangerText: '#FF8A80',
    successText: '#5BD58A',
    amberText: '#FFC15A',
    inverse: '#121212',
  },
};

export const statusColor = {
  nowe: '#2F6FDE',
  w_trakcie: '#E58A00',
  w_trasie: '#0B8A7B',
  dostarczone: '#1E9E55',
  anulowane: '#8A8D84',
};

// Promienie: przyciski i pola 6, karty 8, znaczniki 4–5.
export const radius = { sm: 3, md: 5, lg: 6, xl: 8 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

// Rodziny czcionek (RN nie obsługuje osi szerokości wdth — wąskie ścięcie z DESIGN.md daje Archivo Narrow).
export const font = {
  body: 'Archivo_400Regular',
  bold: 'Archivo_700Bold',
  black: 'Archivo_800ExtraBold',
  narrow: 'ArchivoNarrow_700Bold', // nagłówki, cyfry, napisy na szynie
};

// Skala cyfr (.num): jeden krój, cyfry tabelaryczne.
export const num = {
  sm: { fontFamily: font.narrow, fontSize: 14, fontVariant: ['tabular-nums'] },
  md: { fontFamily: font.narrow, fontSize: 19, fontVariant: ['tabular-nums'] },
  lg: { fontFamily: font.narrow, fontSize: 24, fontVariant: ['tabular-nums'] },
  xl: { fontFamily: font.narrow, fontSize: 36, fontVariant: ['tabular-nums'] },
};

export const TOUCH = { min: 48, main: 56 }; // cele dotykowe kierowcy
