// Ikony aplikacji kierowcy (ten sam znak co PWA, źródło: client/scripts/generate-icons.js): żółta tabliczka (#FFD500) z czarną linią trasy łamaną pod kątem prostym.
// Czysty Node: własny encoder PNG + zlib. Uruchom: node scripts/generate-icons.js
import zlib from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(__dirname, '..', 'assets');
mkdirSync(PUBLIC, { recursive: true });

// --- kolory marki ---
const BG = [255, 213, 0]; // #FFD500 — żółć sygnałowa
const INK = [18, 18, 18]; // #121212

// --- CRC32 (tablica) ---
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}
function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  // scanlines z filtrem 0
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// --- rysowanie znaku (supersampling 3x dla wygładzenia) ---
function drawIcon(size, scale = 1) {
  const SS = 3;
  const N = size * SS;
  const buf = Buffer.alloc(N * N * 4);

  // geometria w przestrzeni 0..1, skalowana wokół środka (maskable: mniejszy znak w bezpiecznej strefie)
  const k = (v) => 0.5 + (v - 0.5) * scale;
  const pts = [[0.27, 0.68], [0.50, 0.68], [0.50, 0.32], [0.71, 0.32]].map(([x, y]) => [k(x), k(y)]);
  const half = 0.052 * scale; // połowa grubości linii
  const sq = 0.085 * scale; // połowa boku kwadratu startu
  const endR = 0.125 * scale;
  const holeR = 0.045 * scale;

  const distSeg = (x, y, [ax, ay], [bx, by]) => {
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
  };

  for (let py = 0; py < N; py++) {
    for (let px = 0; px < N; px++) {
      const x = px / N;
      const y = py / N;
      let ink = false;
      for (let i = 0; i < pts.length - 1; i++) {
        if (distSeg(x, y, pts[i], pts[i + 1]) <= half) { ink = true; break; }
      }
      if (!ink && Math.abs(x - pts[0][0]) <= sq && Math.abs(y - pts[0][1]) <= sq) ink = true;
      const dEnd = Math.hypot(x - pts[3][0], y - pts[3][1]);
      if (!ink && dEnd <= endR) ink = true;
      if (ink && dEnd <= holeR) ink = false;
      const color = ink ? INK : BG;
      const i = (py * N + px) * 4;
      buf[i] = color[0];
      buf[i + 1] = color[1];
      buf[i + 2] = color[2];
      buf[i + 3] = 255;
    }
  }

  // downsample SSxSS -> 1
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r0 = 0, g0 = 0, b0 = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const i = ((y * SS + sy) * N + (x * SS + sx)) * 4;
          r0 += buf[i]; g0 += buf[i + 1]; b0 += buf[i + 2];
        }
      }
      const n = SS * SS;
      const o = (y * size + x) * 4;
      out[o] = Math.round(r0 / n);
      out[o + 1] = Math.round(g0 / n);
      out[o + 2] = Math.round(b0 / n);
      out[o + 3] = 255;
    }
  }
  return encodePNG(size, size, out);
}

const targets = [
  ['icon.png', 1024, 1],
  ['adaptive-icon.png', 1024, 0.62], // Android: znak w bezpiecznej strefie na żółtym tle
  ['splash-icon.png', 512, 1],
  ['favicon.png', 48, 1],
];
for (const [name, size, scale] of targets) {
  writeFileSync(join(PUBLIC, name), drawIcon(size, scale));
  console.log('✓', name);
}
console.log('Gotowe — ikony w driver-app/assets/');
