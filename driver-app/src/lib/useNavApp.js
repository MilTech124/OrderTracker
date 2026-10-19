// Wybrana aplikacja nawigacyjna (Google Maps / Waze / Apple Maps) — zapamiętana w kv, jak w PWA (localStorage 'navApp').
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { kv } from '../storage/index';
import { DEFAULT_NAV_APP, isNavApp, navAppsFor } from './navigation.js';

const KEY = 'pref.navApp';

export function useNavApp() {
  const [navApp, setNavAppState] = useState(DEFAULT_NAV_APP);

  useEffect(() => {
    kv.get(KEY).then((saved) => {
      if (saved && isNavApp(saved, Platform.OS)) setNavAppState(saved);
    }).catch(() => {});
  }, []);

  const setNavApp = useCallback((id) => {
    setNavAppState(id);
    kv.set(KEY, id).catch(() => {});
  }, []);

  return { navApp, setNavApp, apps: navAppsFor(Platform.OS) };
}
