// Scena 3D „trasa ożywa” dla strony głównej (czyste three.js, ładowana leniwie z RouteStage).
// Opowiada produkt w pięciu aktach sterowanych postępem przewijania p ∈ [0, 1]:
//   1 przystanki „spadają” na miasto → 2 trasa rysuje się sama → 3 furgonetka rusza (kamera jedzie za nią)
//   → 4 na miejscu: karta dowodu (zdjęcie + podpis) wyskakuje nad przystankiem → 5 kamera odlatuje, pojawia się flota.
// Styl jak w aplikacji: płaskie, tonalne bryły, czerń i żółć sygnałowa, bez gradientów i szkła.

import {
  AmbientLight, BoxGeometry, CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DirectionalLight,
  DoubleSide, Fog, GridHelper, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, PerspectiveCamera, PlaneGeometry, Quaternion, RingGeometry, Scene, SRGBColorSpace,
  TubeGeometry, Vector3, WebGLRenderer,
} from 'three';

const YELLOW = 0xffd500;
const INK = 0x121212;
const STATIONS = 5;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => { const t = clamp01(v); return t * t * (3 - 2 * t); };
const easeOutBack = (v) => { const t = clamp01(v) - 1; return 1 + 2.70158 * t ** 3 + 1.70158 * t ** 2; };
const seg = (p, a, b) => clamp01((p - a) / (b - a));

// deterministyczny generator (to samo miasto przy każdym wejściu)
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function numberTexture(n) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#FFD500'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#121212'; g.font = '800 84px Archivo Variable, Archivo, Arial Narrow, Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 64, 72);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function proofTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 320;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 320);
  g.lineWidth = 8; g.strokeStyle = '#121212'; g.strokeRect(4, 4, 504, 312);
  // miejsce na zdjęcie
  g.fillStyle = '#d9dbd3'; g.fillRect(28, 28, 190, 150);
  g.fillStyle = '#121212'; g.fillRect(70, 78, 106, 70); g.fillRect(100, 64, 46, 18);
  g.fillStyle = '#d9dbd3'; g.beginPath(); g.arc(123, 113, 22, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#121212'; g.beginPath(); g.arc(123, 113, 13, 0, Math.PI * 2); g.fill();
  // podpis
  g.strokeStyle = '#121212'; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(250, 140); g.lineTo(268, 70); g.lineTo(296, 120); g.lineTo(312, 60); g.lineTo(340, 130); g.lineTo(372, 80); g.lineTo(400, 120); g.lineTo(470, 90); g.stroke();
  g.lineWidth = 3; g.globalAlpha = 0.35; g.beginPath(); g.moveTo(246, 160); g.lineTo(486, 160); g.stroke(); g.globalAlpha = 1;
  // znacznik „dostarczone”
  g.fillStyle = '#187A3F'; g.beginPath(); g.arc(70, 250, 34, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.moveTo(52, 250); g.lineTo(66, 264); g.lineTo(90, 236); g.stroke();
  g.fillStyle = '#121212'; g.font = '800 44px Archivo Variable, Archivo, Arial Narrow, Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText('Dostarczone', 124, 252);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function makeVan(scale = 1) {
  const van = new Group();
  const body = new Mesh(new BoxGeometry(1.7, 1.15, 3.3), new MeshLambertMaterial({ color: YELLOW }));
  body.position.y = 0.95;
  const cab = new Mesh(new BoxGeometry(1.62, 0.7, 1.15), new MeshLambertMaterial({ color: INK }));
  cab.position.set(0, 1.75, -0.55);
  const stripe = new Mesh(new BoxGeometry(1.74, 0.16, 3.34), new MeshLambertMaterial({ color: INK }));
  stripe.position.y = 0.75;
  const wheelGeo = new CylinderGeometry(0.42, 0.42, 0.3, 14);
  const wheelMat = new MeshLambertMaterial({ color: 0x0a0a0a });
  for (const [x, z] of [[-0.86, -1.05], [0.86, -1.05], [-0.86, 1.05], [0.86, 1.05]]) {
    const w = new Mesh(wheelGeo, wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.42, z);
    van.add(w);
  }
  const beacon = new Mesh(new RingGeometry(1.5, 1.9, 40), new MeshBasicMaterial({ color: YELLOW, transparent: true, opacity: 0.55, side: DoubleSide }));
  beacon.rotation.x = -Math.PI / 2;
  beacon.position.y = 0.06;
  van.add(body, cab, stripe, beacon);
  van.userData.beacon = beacon;
  van.scale.setScalar(scale);
  return van;
}

/**
 * @param {{ canvas: HTMLCanvasElement, mobile?: boolean }} opts
 */
export function createRouteScene({ canvas, mobile = false }) {
  const renderer = new WebGLRenderer({ canvas, antialias: !mobile, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x141414, 1);
  renderer.outputColorSpace = SRGBColorSpace;
  const maxDpr = mobile ? 1.25 : 1.75;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));

  const scene = new Scene();
  scene.fog = new Fog(0x141414, 80, 190);
  const camera = new PerspectiveCamera(mobile ? 52 : 38, 1, 0.5, 300);

  scene.add(new HemisphereLight(0xffffff, 0x3a3b35, 1.6));
  scene.add(new AmbientLight(0xffffff, 0.25));
  const sun = new DirectionalLight(0xfff4d0, 2.0);
  sun.position.set(-26, 44, 22);
  scene.add(sun);

  // ── trasa: krzywa przez miasto, przystanki w równych odstępach długości łuku ─────────────────────────
  const guide = [[-30, 13], [-19, -3], [-8, 6], [2, -9], [12, 1], [22, -12], [31, 4]].map(([x, z]) => new Vector3(x, 0.14, z));
  const curve = new CatmullRomCurve3(guide, false, 'centripetal');
  const stationAt = (i) => curve.getPointAt(i / (STATIONS - 1));

  // pętle floty (akt 5) — budynki omijają też ich obszar, żeby pojazdy były widoczne
  const loops = [
    { c: [-34, -20], r: [9, 5], s: 0.07, a: 0.4 },
    { c: [30, 22], r: [11, 6], s: -0.055, a: 2.2 },
    { c: [4, -26], r: [14, 4], s: 0.045, a: 4.1 },
  ];

  // ── miasto: bryły omijające trasę ───────────────────────────────────────────────────────────────────────
  const world = new Group();
  scene.add(world);
  const grid = new GridHelper(110, 55, 0x4a4b44, 0x30312c);
  grid.position.y = 0.01;
  world.add(grid);
  const ground = new Mesh(new PlaneGeometry(220, 220), new MeshLambertMaterial({ color: 0x20211d }));
  ground.rotation.x = -Math.PI / 2;
  world.add(ground);

  const samples = curve.getSpacedPoints(160);
  const rnd = rng(20261017);
  const cells = [];
  for (let gx = -50; gx <= 50; gx += 4.2) {
    for (let gz = -34; gz <= 34; gz += 4.2) {
      const x = gx + (rnd() - 0.5) * 1.2;
      const z = gz + (rnd() - 0.5) * 1.2;
      if (samples.some((s) => (s.x - x) ** 2 + (s.z - z) ** 2 < 3.9 ** 2)) continue;
      if (loops.some((l) => Math.hypot((x - l.c[0]) / (l.r[0] + 3.5), (z - l.c[1]) / (l.r[1] + 3.5)) < 1.08)) continue;
      if (rnd() < 0.18) continue;
      const far = Math.hypot(x / 50, z / 34);
      cells.push({ x, z, w: 2 + rnd() * 1.6, d: 2 + rnd() * 1.6, h: 0.7 + rnd() * (1.4 + far * 3.8) });
    }
  }
  const blocks = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshLambertMaterial({ color: 0xffffff }), cells.length);
  const m = new Matrix4();
  const q = new Quaternion();
  const tint = new Color();
  cells.forEach((c, i) => {
    m.compose(new Vector3(c.x, c.h / 2, c.z), q, new Vector3(c.w, c.h, c.d));
    blocks.setMatrixAt(i, m);
    blocks.setColorAt(i, tint.setHex(0x2d2e29).lerp(new Color(0x4a4b44), rnd()));
  });
  blocks.instanceMatrix.needsUpdate = true;
  if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true;
  world.add(blocks);

  // ── linia trasy: czarny obrys + żółty rdzeń, rysowane przez drawRange ───────────────────────────────────
  const casing = new Mesh(new TubeGeometry(curve, 420, 0.5, 6, false), new MeshBasicMaterial({ color: 0x000000 }));
  const core = new Mesh(new TubeGeometry(curve, 420, 0.3, 6, false), new MeshBasicMaterial({ color: YELLOW }));
  casing.position.y = -0.3; // obrys niżej niż rdzeń, żeby żółty był widoczny z góry
  const drawables = [casing, core];
  const total = core.geometry.index.count;
  const setDraw = (u) => drawables.forEach((mesh) => mesh.geometry.setDrawRange(0, Math.floor((total * clamp01(u)) / 3) * 3));
  setDraw(0);
  world.add(casing, core);

  // ── przystanki ──────────────────────────────────────────────────────────────────────────────────────────
  const stations = [];
  for (let i = 0; i < STATIONS; i += 1) {
    const g = new Group();
    const base = new Mesh(new CylinderGeometry(1.5, 1.6, 0.3, 28), new MeshLambertMaterial({ color: INK }));
    base.position.y = 0.15;
    const column = new Mesh(new CylinderGeometry(0.62, 0.78, 1.7, 22), new MeshLambertMaterial({ color: YELLOW }));
    column.position.y = 1.15;
    const disc = new Mesh(new CircleGeometry(0.98, 28), new MeshBasicMaterial({ map: numberTexture(i + 1) }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 2.02;
    const ring = new Mesh(new RingGeometry(1.1, 1.3, 32), new MeshBasicMaterial({ color: YELLOW, transparent: true, opacity: 0, side: DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.34;
    g.add(base, column, disc, ring);
    const p = stationAt(i);
    g.position.set(p.x, 0, p.z);
    g.userData = { ring, home: p.clone() };
    g.scale.setScalar(0.0001);
    world.add(g);
    stations.push(g);
  }

  // ── pojazd główny, karta dowodu, flota ──────────────────────────────────────────────────────────────────
  const van = makeVan(1.25);
  world.add(van);

  const proof = new Mesh(new PlaneGeometry(4.6, 2.875), new MeshBasicMaterial({ map: proofTexture(), transparent: true, side: DoubleSide }));
  proof.visible = false;
  world.add(proof);

  const fleet = [];
  loops.forEach((l) => {
    const v = makeVan(1.0);
    v.visible = false;
    world.add(v);
    const pts = Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return new Vector3(l.c[0] + Math.cos(a) * l.r[0], 0.14, l.c[1] + Math.sin(a) * l.r[1]);
    });
    const loop = new CatmullRomCurve3(pts, true);
    const line = new Mesh(new TubeGeometry(loop, 160, 0.16, 5, true), new MeshBasicMaterial({ color: YELLOW, transparent: true, opacity: 0 }));
    world.add(line);
    fleet.push({ van: v, loop, line, speed: Math.abs(l.s), dir: Math.sign(l.s), t: l.a / (Math.PI * 2) });
  });

  // ── stan sterowany postępem ─────────────────────────────────────────────────────────────────────────────
  let progress = 0;
  let shown = 0;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  const tmpA = new Vector3();
  const tmpB = new Vector3();
  const camPos = new Vector3(0, 50, 56);
  const camLook = new Vector3();
  const vanPos = new Vector3();
  const vanAhead = new Vector3();
  const FAR = new Vector3(2, 44, 54);
  const MID = new Vector3(-4, 31, 38);
  const U_ARRIVE = 3 / (STATIONS - 1); // przystanek 4

  function apply(p, time) {
    // akt 1: przystanki spadają
    stations.forEach((s, i) => {
      const k = easeOutBack(seg(p, 0.02 + i * 0.035, 0.12 + i * 0.035));
      s.scale.setScalar(Math.max(0.0001, k) * 1.25);
      s.position.y = (1 - clamp01(k)) * 9;
      const pulse = i === 3 ? smooth(seg(p, 0.68, 0.74)) * (1 - smooth(seg(p, 0.88, 0.94))) : 0;
      s.userData.ring.material.opacity = pulse * (0.55 + 0.45 * Math.sin(time * 5));
      s.userData.ring.scale.setScalar(1 + pulse * (0.35 + 0.25 * Math.sin(time * 5)));
    });

    // akt 2: trasa się rysuje
    setDraw(smooth(seg(p, 0.2, 0.4)));

    // akt 3 i 5: furgonetka (stoi na przystanku 4 podczas dowodu)
    let u;
    if (p < 0.42) u = 0;
    else if (p < 0.7) u = U_ARRIVE * smooth(seg(p, 0.42, 0.7));
    else if (p < 0.86) u = U_ARRIVE;
    else u = U_ARRIVE + (1 - U_ARRIVE) * smooth(seg(p, 0.86, 0.98));
    curve.getPointAt(u, vanPos);
    curve.getPointAt(Math.min(1, u + 0.012), vanAhead);
    van.position.copy(vanPos);
    van.lookAt(vanAhead.x, vanPos.y, vanAhead.z);
    van.rotateY(Math.PI); // front pojazdu wzdłuż +z w modelu
    van.visible = p > 0.3;
    van.scale.setScalar(1.25 * easeOutBack(seg(p, 0.3, 0.4)));
    van.userData.beacon.material.opacity = 0.35 + 0.25 * Math.sin(time * 4);

    // akt 4: karta dowodu
    const st4 = stations[3].userData.home;
    const pop = easeOutBack(seg(p, 0.72, 0.8)) * (1 - smooth(seg(p, 0.9, 0.95)));
    proof.visible = pop > 0.02;
    proof.scale.setScalar(Math.max(0.0001, pop));
    proof.position.set(st4.x, 6.4 + Math.sin(time * 1.6) * 0.18, st4.z);
    proof.quaternion.copy(camera.quaternion);

    // akt 5: flota
    const appear = smooth(seg(p, 0.86, 0.95));
    fleet.forEach((f, i) => {
      f.t = (f.t + f.dir * f.speed * 0.016) % 1;
      if (f.t < 0) f.t += 1;
      f.van.visible = appear > 0.01;
      f.van.scale.setScalar(Math.max(0.0001, appear));
      f.loop.getPointAt(f.t, tmpA);
      f.loop.getPointAt((f.t + 0.012 * f.dir + 1) % 1, tmpB);
      f.van.position.copy(tmpA);
      f.van.lookAt(tmpB.x, tmpA.y, tmpB.z);
      f.van.rotateY(Math.PI);
      f.line.material.opacity = appear * 0.55;
      f.van.userData.beacon.material.opacity = 0.25 + 0.2 * Math.sin(time * 3 + i);
    });

    // kamera: ujęcie ogólne → jazda za furgonetką → zbliżenie na przystanek → odlot nad flotę
    const heading = tmpA.copy(vanAhead).sub(vanPos).setY(0).normalize();
    const chasePos = tmpB.copy(vanPos).addScaledVector(heading, -13).setY(9.5);
    const chaseLook = vanAhead.clone().addScaledVector(heading, 5);
    const closePos = new Vector3(st4.x + 15, 10.5, st4.z + 17);
    const closeLook = new Vector3(st4.x, 3.4, st4.z);
    const topPos = new Vector3(0, 66, 46);
    const topLook = new Vector3(0, 0, 0);

    const overview = FAR.clone().lerp(MID, smooth(seg(p, 0.05, 0.4)));
    camPos.copy(overview);
    camLook.set(0, 0, 0);
    const chase = smooth(seg(p, 0.4, 0.5));
    camPos.lerp(chasePos, chase);
    camLook.lerp(chaseLook, chase);
    const close = smooth(seg(p, 0.66, 0.74));
    camPos.lerp(closePos, close);
    camLook.lerp(closeLook, close);
    const top = smooth(seg(p, 0.86, 0.99));
    camPos.lerp(topPos, top);
    camLook.lerp(topLook, top);

    camPos.x += pointer.sx * 2.2;
    camPos.y += pointer.sy * 1.6;
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }

  // ── pętla renderowania: tylko gdy scena jest widoczna ───────────────────────────────────────────────────
  let running = false;
  let raf = 0;
  let last = performance.now();
  let time = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    shown += (progress - shown) * (1 - Math.exp(-dt * 7)); // wygładzenie przewijania
    pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-dt * 4));
    pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-dt * 4));
    apply(shown, time);
    renderer.render(scene, camera);
  }

  return {
    setProgress(p) { progress = clamp01(p); },
    setPointer(x, y) { pointer.x = x; pointer.y = y; },
    setSize(w, h) {
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.fov = w < 700 ? 56 : 38;
      camera.updateProjectionMatrix();
    },
    start() {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    /** Jedna klatka (np. dla zrzutu ekranu / reduced motion). */
    renderOnce(p = progress) {
      shown = p;
      progress = p;
      apply(shown, time);
      renderer.render(scene, camera);
    },
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        mats.forEach((mat) => { if (mat.map) mat.map.dispose(); mat.dispose(); });
      });
      renderer.dispose();
    },
  };
}

