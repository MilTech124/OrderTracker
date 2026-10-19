import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Flag, MapPinned, Navigation, Route as RouteIcon } from 'lucide-react';
import { Station } from './parts.jsx';

// Scena 3D sterowana przewijaniem: sekcja ma kilka ekranów wysokości, a wewnątrz „przyklejony” ekran z canvasem.
// Three.js ładuje się leniwie (osobny chunk) dopiero, gdy sekcja zbliża się do widoku. Bez WebGL albo przy
// `prefers-reduced-motion` pokazujemy statyczną wersję z tą samą opowieścią.

const ACTS = [
  { Icon: MapPinned, title: 'Dodajesz zamówienia', text: 'Każde trafia na mapę jako przystanek, a pilne widać od razu.', from: 0 },
  { Icon: RouteIcon, title: 'Jedno kliknięcie układa trasę', text: 'Najkrótsza kolejność, godziny przyjazdu i powrót do siedziby.', from: 0.2 },
  { Icon: Navigation, title: 'Kierowca rusza', text: 'Jeden duży przycisk, nawigacja i GPS także przy zablokowanym ekranie.', from: 0.42 },
  { Icon: Camera, title: 'Na miejscu: zdjęcie, podpis albo dalej', text: 'Dowód ląduje przy przystanku w panelu dyspozytora.', from: 0.7 },
  { Icon: Flag, title: 'Cała flota na jednej tablicy', text: 'Mapa floty, ETA i opóźnienia w jednym widoku.', from: 0.88 },
];

const actAt = (p) => ACTS.reduce((acc, a, i) => (p >= a.from - 0.001 ? i : acc), 0);

function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function StaticStage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
      <h2 className="max-w-3xl text-[clamp(2.1rem,4.4vw,3.6rem)] font-extrabold leading-[1] tracking-[-0.025em] text-white [font-stretch:80%] [text-wrap:balance]">
        Od zamówienia do dostawy w pięciu przystankach.
      </h2>
      <ol className="mt-10 grid gap-8 md:grid-cols-5">
        {ACTS.map((a, i) => (
          <li key={a.title}>
            <Station n={i + 1} />
            <p className="mt-4 text-lg font-extrabold text-white">{a.title}</p>
            <p className="mt-1 text-sm leading-relaxed text-white/70">{a.text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function RouteStage() {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const progressRef = useRef(0);
  const [mode, setMode] = useState('pending'); // pending | scene | static
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const [act, setAct] = useState(0);
  const [progress, setProgress] = useState(0);

  // tryb: reduced motion / brak WebGL → wersja statyczna
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setMode(reduced || !supportsWebGL() ? 'static' : 'scene');
  }, []);

  // ładuj scenę dopiero w pobliżu widoku
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || mode !== 'scene') return undefined;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: '900px 0px 900px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [mode]);

  // utwórz scenę (dynamiczny import = osobny chunk z three.js)
  useEffect(() => {
    if (mode !== 'scene' || !near || sceneRef.current) return undefined;
    let cancelled = false;
    let ro;
    import('./three/routeScene.js').then(({ createRouteScene }) => {
      if (cancelled || !canvasRef.current) return;
      const mobile = window.matchMedia('(max-width: 767px)').matches || window.matchMedia('(pointer: coarse)').matches;
      const scene = createRouteScene({ canvas: canvasRef.current, mobile });
      sceneRef.current = scene;
      const parent = canvasRef.current.parentElement;
      const resize = () => scene.setSize(parent.clientWidth, parent.clientHeight);
      resize();
      ro = new ResizeObserver(resize);
      ro.observe(parent);
      scene.setProgress(progressRef.current);
      scene.renderOnce(progressRef.current);
      setReady(true);
    }).catch(() => setMode('static'));
    return () => { cancelled = true; };
  }, [mode, near]);

  // renderuj tylko, gdy ekran sceny jest widoczny
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || !ready) return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !document.hidden) sceneRef.current?.start();
      else sceneRef.current?.stop();
    }, { threshold: 0 });
    io.observe(el);
    const onVis = () => { if (document.hidden) sceneRef.current?.stop(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', onVis); };
  }, [ready]);

  // postęp przewijania sekcji → scena i napisy
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || mode !== 'scene') return undefined;
    let raf = 0;
    const update = () => {
      raf = 0;
      const rect = el.getBoundingClientRect();
      const span = Math.max(1, rect.height - window.innerHeight + 64);
      const p = Math.min(1, Math.max(0, (64 - rect.top) / span));
      progressRef.current = p;
      sceneRef.current?.setProgress(p);
      setProgress(p);
      setAct((prev) => { const a = actAt(p); return a === prev ? prev : a; });
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(raf); };
  }, [mode]);

  // lekki paralaks kamery za kursorem (tylko wskaźnik myszy)
  const onPointerMove = useCallback((e) => {
    if (e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    sceneRef.current?.setPointer(((e.clientX - r.left) / r.width - 0.5) * 2, ((e.clientY - r.top) / r.height - 0.5) * -2);
  }, []);

  useEffect(() => () => { sceneRef.current?.dispose(); sceneRef.current = null; }, []);

  const goToAct = (i) => {
    const el = wrapRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const span = el.offsetHeight - window.innerHeight + 64;
    window.scrollTo({ top: top - 64 + (ACTS[i].from + 0.03) * span, behavior: 'smooth' });
  };

  if (mode === 'static') {
    return <section id="jak" className="scroll-mt-16 bg-[#141414]"><StaticStage /></section>;
  }

  const current = ACTS[act];
  return (
    <section id="jak" ref={wrapRef} className="relative scroll-mt-16 bg-[#141414] text-white" style={{ height: '520vh' }} aria-label="Jak to działa: scena 3D">
      <div className="sticky top-16 h-[calc(100dvh-4rem)] overflow-hidden" onPointerMove={onPointerMove}>
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />

        {!ready && (
          <div className="absolute inset-0 grid place-items-center text-sm font-bold text-white/60" role="status">Ładuję scenę 3D…</div>
        )}

        {/* napis aktu: lewy dolny róg, jeden naraz */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 sm:p-8 lg:p-12">
          <div className="max-w-xl rounded-xl border-2 border-[#FFD500] bg-[#141414]/90 p-5 sm:p-6" key={act}>
            <div className="flex items-center gap-3">
              <Station n={act + 1} />
              <current.Icon size={22} className="text-[#FFD500]" aria-hidden="true" />
            </div>
            <h2 className="mt-3 text-[clamp(1.7rem,3.4vw,2.7rem)] font-extrabold leading-[1.02] tracking-[-0.02em] [font-stretch:80%] [text-wrap:balance] stage-in">
              {current.title}
            </h2>
            <p className="mt-2 text-base leading-relaxed text-white/80 stage-in">{current.text}</p>
          </div>
        </div>

        {/* szyna z pięcioma stacjami: klikalna */}
        <nav aria-label="Akty sceny" className="absolute right-3 top-1/2 hidden -translate-y-1/2 sm:block lg:right-8">
          <ol className="relative flex flex-col items-center gap-6">
            <span className="absolute left-1/2 top-3 h-[calc(100%-1.5rem)] w-1 -translate-x-1/2 bg-white/20" aria-hidden="true" />
            <span className="absolute left-1/2 top-3 w-1 -translate-x-1/2 bg-[#FFD500]" style={{ height: `calc((100% - 1.5rem) * ${progress})` }} aria-hidden="true" />
            {ACTS.map((a, i) => (
              <li key={a.title} className="relative">
                <button
                  type="button"
                  onClick={() => goToAct(i)}
                  aria-label={`${i + 1}. ${a.title}`}
                  aria-current={i === act ? 'step' : undefined}
                  className={`num grid h-8 w-8 place-items-center rounded-full border-[3px] text-sm transition-transform ${
                    i <= act ? 'border-[#121212] bg-[#FFD500] text-[#121212]' : 'border-white/40 bg-[#141414] text-white/70'
                  } ${i === act ? 'scale-125' : ''}`}
                >
                  {i + 1}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <p className="pointer-events-none absolute right-4 top-4 hidden text-xs font-bold text-white/50 sm:block">Przewijaj, aby prowadzić trasę</p>
      </div>
    </section>
  );
}
