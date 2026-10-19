// Mapka mini-nawigacji (podgląd w przeglądarce): ta sama strona w iframe, bez react-native-webview.
import { createElement, useEffect, useRef, useState } from 'react';
import { NAV_MAP_HTML } from './navMapHtml.js';

export default function NavMap({ update, height = 240 }) {
  const ref = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (ready) ref.current?.contentWindow?.update?.(update);
  }, [ready, update]);

  return createElement('iframe', {
    ref,
    srcDoc: NAV_MAP_HTML,
    onLoad: () => setReady(true),
    title: 'Mapa z trasą do przystanku',
    style: { width: '100%', height, border: 0, borderRadius: 8 },
  });
}
