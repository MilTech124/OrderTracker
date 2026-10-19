// Mapka mini-nawigacji (natywnie): WebView z Leaflet. baseUrl nadaje nagłówek Referer wymagany przez kafelki OSM.
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { NAV_MAP_HTML } from './navMapHtml.js';
import { radius } from './theme.js';

export default function NavMap({ update, height = 240 }) {
  const ref = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (ready) ref.current?.injectJavaScript(`window.update(${JSON.stringify(update)});true;`);
  }, [ready, update]);

  return (
    <View style={{ height, borderRadius: radius.xl, overflow: 'hidden' }} accessibilityLabel="Mapa z trasą do przystanku">
      <WebView
        ref={ref}
        originWhitelist={['*']}
        source={{ html: NAV_MAP_HTML, baseUrl: 'https://ordertracker.eu/' }}
        onLoadEnd={() => setReady(true)}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        overScrollMode="never"
        nestedScrollEnabled
      />
    </View>
  );
}
