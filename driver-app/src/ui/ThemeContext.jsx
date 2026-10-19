// Motyw: domyślnie wg systemu, wybór (system / jasny / ciemny) zapamiętany w kv — jak w PWA (PRODUCT.md).
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { kv } from '../storage/index';
import { palette } from './theme.js';

const ThemeContext = createContext(null);
const KEY = 'pref.theme';

export function ThemeProvider({ children }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState('system');

  useEffect(() => {
    kv.get(KEY).then((saved) => {
      if (saved === 'light' || saved === 'dark' || saved === 'system') setModeState(saved);
    }).catch(() => {});
  }, []);

  const setMode = useCallback((next) => {
    setModeState(next);
    kv.set(KEY, next).catch(() => {});
  }, []);

  const scheme = mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : mode;
  const value = useMemo(() => ({ colors: palette[scheme], scheme, mode, setMode }), [scheme, mode, setMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme poza ThemeProvider');
  return ctx;
}
