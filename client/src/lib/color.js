// Dobór koloru tekstu (czarny/biały) o lepszym kontraście na zadanym tle.
function channel(v) {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return 0.5;
  const n = parseInt(m[1], 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export function readableOn(hex) {
  const L = luminance(hex);
  // kontrast z bielą: 1.05 / (L + 0.05), z czernią (#121212): (L + 0.05) / 0.056
  return 1.05 / (L + 0.05) >= (L + 0.05) / 0.0575 ? '#ffffff' : '#121212';
}
