// Strona mapki (Leaflet + kafelki OpenStreetMap — jak w PWA, bez klucza API) ładowana w WebView / iframe.
// Aplikacja woła window.update({ pos, route, stop }) przy każdej zmianie. Dotknięcie i przesunięcie mapy wyłącza śledzenie
// pozycji; przycisk ◎ włącza je z powrotem. Bez internetu mapa jest pusta, ale pasek manewrów działa dalej.
export const NAV_MAP_HTML = `<!doctype html>
<html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>
html,body,#m{margin:0;height:100%;background:#e5e3df}
#c{position:absolute;right:8px;top:8px;z-index:1000;width:44px;height:44px;border-radius:6px;border:2px solid #121212;background:#fff;font-size:22px;line-height:1;padding:0}
.me{width:22px;height:22px;border-radius:50%;background:#FFD500;border:3px solid #121212;box-shadow:0 0 0 3px rgba(255,255,255,.9)}
.dst{width:20px;height:20px;border-radius:50%;background:#C8261E;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.5)}
</style></head>
<body><div id="m"></div><button id="c" aria-label="Centruj na mojej pozycji">&#9678;</button>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
var map = L.map('m', { zoomControl: false }).setView([52.07, 19.48], 6);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
var follow = true, me = null, dst = null, line = null, last = null;
function dot(cls, size) { return L.divIcon({ className: '', html: '<div class="' + cls + '"></div>', iconSize: [size, size], iconAnchor: [size / 2, size / 2] }); }
function center() { if (last && last.pos) map.setView(last.pos, Math.max(map.getZoom(), 16), { animate: true }); }
map.on('dragstart', function () { follow = false; });
document.getElementById('c').addEventListener('click', function () { follow = true; center(); });
window.update = function (d) {
  last = d;
  if (d.route && d.route.length > 1) {
    if (line) line.setLatLngs(d.route);
    else line = L.polyline(d.route, { color: '#2563eb', weight: 6, opacity: 0.9 }).addTo(map);
  } else if (line) { map.removeLayer(line); line = null; }
  if (d.stop) {
    if (dst) dst.setLatLng(d.stop); else dst = L.marker(d.stop, { icon: dot('dst', 20) }).addTo(map);
  }
  if (d.pos) {
    if (me) me.setLatLng(d.pos); else me = L.marker(d.pos, { icon: dot('me', 22), zIndexOffset: 1000 }).addTo(map);
    if (follow) center();
  }
};
</script></body></html>`;
