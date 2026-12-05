import plugin from 'tailwindcss/plugin';
import defaultColors from 'tailwindcss/colors';

/**
 * Świat wizualny: „Żółty Rozkład Odjazdów".
 * Kolory są zmiennymi CSS (trójki RGB), dzięki czemu każda klasa `bg-slate-100`,
 * `text-red-700` itd. sama przełącza się między motywem jasnym i ciemnym.
 */

const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

// Neutralna rampa „asfalt i papier" — jasna i ciemna zdefiniowane osobno.
const SLATE_LIGHT = {
  50: '#F7F7F4', 100: '#EEEFEB', 200: '#E1E2DC', 300: '#C9CBC3', 400: '#6F7268',
  500: '#5A5D54', 600: '#45483F', 700: '#2F312B', 800: '#1E201B', 900: '#121212', 950: '#0A0A0A',
};
const SLATE_DARK = {
  50: '#242520', 100: '#2C2D27', 200: '#3A3C34', 300: '#53554B', 400: '#9A9D92',
  500: '#B3B6AB', 600: '#CBCDC3', 700: '#DEE0D7', 800: '#EEEFE9', 900: '#F7F7F2', 950: '#FFFFFF',
};

// Odcienie sygnałowe (statusy, alerty): ciemny motyw = odbicie lustrzane skali.
const HUES = ['red', 'orange', 'amber', 'yellow', 'green', 'emerald', 'sky', 'blue', 'purple'];
const MIRROR = { 50: 950, 100: 900, 200: 800, 300: 700, 400: 500, 500: 400, 600: 300, 700: 200, 800: 100, 900: 50, 950: 50 };

const rgb = (hex) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
};

function scaleVars(name) {
  return Object.fromEntries(STEPS.map((s) => [s, `rgb(var(--${name}-${s}) / <alpha-value>)`]));
}

const semantic = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  // klasy statusów składane dynamicznie (`badge-${status}`) — Tailwind ich nie wykryje sam
  safelist: [
    'badge-nowe', 'badge-w_trakcie', 'badge-w_trasie', 'badge-reklamacja', 'badge-dostarczone', 'badge-anulowane',
    'badge-zaplanowana', 'badge-w_realizacji', 'badge-zakonczona', 'badge-anulowana',
  ],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Archivo Variable', 'Archivo', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      colors: {
        slate: scaleVars('slate'),
        ...Object.fromEntries(HUES.map((h) => [h, scaleVars(h)])),
        ink: semantic('ink'),
        paper: semantic('bg'),
        surface: semantic('surface'),
        rail: semantic('rail'),
        signal: { DEFAULT: semantic('signal'), soft: semantic('signal-soft') },
        danger: semantic('danger'),
        success: semantic('success'),
      },
      borderColor: { DEFAULT: semantic('slate-200') },
      borderRadius: {
        sm: '3px', DEFAULT: '4px', md: '5px', lg: '6px', xl: '8px', '2xl': '10px', '3xl': '14px',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(18, 18, 18, 0.06)',
        card: '0 1px 2px rgba(18, 18, 18, 0.06)',
        pop: '0 14px 36px -10px rgba(18, 18, 18, 0.35), 0 2px 8px rgba(18, 18, 18, 0.14)',
        none: 'none',
      },
      keyframes: {
        'fade-in': { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        'slide-in-right': { '0%': { transform: 'translateX(24px)', opacity: '0' }, '100%': { transform: 'translateX(0)', opacity: '1' } },
        'sheet-up': { '0%': { transform: 'translateY(32px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
      },
      animation: {
        'fade-in': 'fade-in 0.18s ease-out both',
        'slide-in-right': 'slide-in-right 0.24s cubic-bezier(0.16, 1, 0.3, 1) both',
        'sheet-up': 'sheet-up 0.24s cubic-bezier(0.16, 1, 0.3, 1) both',
        shimmer: 'shimmer 1.5s infinite',
      },
    },
  },
  plugins: [
    plugin(({ addBase }) => {
      const light = {};
      const dark = {};
      STEPS.forEach((s) => {
        light[`--slate-${s}`] = rgb(SLATE_LIGHT[s]);
        dark[`--slate-${s}`] = rgb(SLATE_DARK[s]);
      });
      HUES.forEach((h) => {
        STEPS.forEach((s) => {
          light[`--${h}-${s}`] = rgb(defaultColors[h][s]);
          dark[`--${h}-${s}`] = rgb(defaultColors[h][MIRROR[s]]);
        });
      });
      addBase({ ':root': light, '[data-theme="dark"]': dark });
    }),
  ],
};
