import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../../context/ThemeContext.jsx';

const prefersReduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Obraz zależny od motywu: `base` + `-light` / `-dark` (pliki w /landing/). */
export function ThemedImage({ base, alt, width, height, className = '', eager = false }) {
  const { resolved } = useTheme();
  return (
    <img
      src={`/landing/${base}-${resolved === 'dark' ? 'dark' : 'light'}.webp`}
      alt={alt}
      width={width}
      height={height}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={className}
    />
  );
}

/**
 * Pochylenie 3D za kursorem (perspektywa + połysk). Tylko dla myszy; na dotyku i przy `prefers-reduced-motion` nic nie robi.
 * `className` trafia na zewnętrzny element (np. pozycjonowanie absolutne).
 */
export function Tilt({ children, max = 7, scale = 1.015, glare = true, className = '' }) {
  const ref = useRef(null);
  const glareRef = useRef(null);

  const onMove = (e) => {
    if (e.pointerType !== 'mouse' || prefersReduced()) return;
    const el = ref.current;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transition = 'transform 60ms linear';
    el.style.transform = `perspective(1100px) rotateX(${(-py * max).toFixed(2)}deg) rotateY(${(px * max).toFixed(2)}deg) scale(${scale})`;
    if (glareRef.current) {
      glareRef.current.style.opacity = '1';
      glareRef.current.style.background = `radial-gradient(circle at ${(px + 0.5) * 100}% ${(py + 0.5) * 100}%, rgba(255,255,255,0.22), rgba(255,255,255,0) 55%)`;
    }
  };
  const onLeave = () => {
    const el = ref.current;
    el.style.transition = 'transform 500ms cubic-bezier(0.16, 1, 0.3, 1)';
    el.style.transform = 'perspective(1100px) rotateX(0) rotateY(0) scale(1)';
    if (glareRef.current) glareRef.current.style.opacity = '0';
  };

  return (
    <div className={className} onPointerMove={onMove} onPointerLeave={onLeave}>
      <div ref={ref} className="relative will-change-transform [transform-style:preserve-3d]">
        {children}
        {glare && (
          <span
            ref={glareRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300"
          />
        )}
      </div>
    </div>
  );
}

/** Magnetyczny przycisk: lekko ciągnie się za kursorem (tylko mysz, bez reduced-motion). */
export function Magnetic({ children, strength = 0.28, className = '' }) {
  const ref = useRef(null);
  const onMove = (e) => {
    if (e.pointerType !== 'mouse' || prefersReduced()) return;
    const r = ref.current.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    ref.current.style.transition = 'transform 80ms linear';
    ref.current.style.transform = `translate3d(${(dx * strength).toFixed(1)}px, ${(dy * strength).toFixed(1)}px, 0)`;
  };
  const onLeave = () => {
    ref.current.style.transition = 'transform 500ms cubic-bezier(0.16, 1, 0.3, 1)';
    ref.current.style.transform = 'translate3d(0,0,0)';
  };
  return (
    <span className={`inline-block p-2 -m-2 ${className}`} onPointerMove={onMove} onPointerLeave={onLeave}>
      <span ref={ref} className="inline-block will-change-transform">{children}</span>
    </span>
  );
}

/**
 * Odsłanianie przy przewijaniu. Treść jest widoczna domyślnie: ukrywamy ją dopiero po zamontowaniu i tylko
 * jeśli element jest poniżej pierwszego ekranu (brak błysku, brak pustych miejsc bez JS).
 */
export function Reveal({ children, as: Tag = 'div', delay = 0, className = '' }) {
  const ref = useRef(null);
  const [state, setState] = useState('visible'); // visible | hidden | in
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced() || typeof IntersectionObserver === 'undefined') return undefined;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return undefined;
    setState('hidden');
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setState('in'); io.disconnect(); }
    }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag
      ref={ref}
      style={{ '--d': `${delay}ms` }}
      className={`${state === 'hidden' ? 'reveal-hidden' : state === 'in' ? 'reveal-in' : ''} ${className}`}
    >
      {children}
    </Tag>
  );
}

/** Telefon: ramka w CSS (bez zdjęć urządzeń) wokół prawdziwego zrzutu aplikacji, z pochyleniem 3D. */
export function PhoneFrame({ base, alt, eager = false, className = '', tilt = true }) {
  const frame = (
    <div className="overflow-hidden rounded-[2.1rem] border-[7px] border-[#141414] bg-[#141414] shadow-[0_28px_60px_-18px_rgba(0,0,0,0.55)]">
      <ThemedImage base={base} alt={alt} width={780} height={1688} eager={eager} className="block h-auto w-full rounded-[1.5rem]" />
    </div>
  );
  return tilt ? <Tilt max={11} scale={1.03} className={`rounded-[2.1rem] ${className}`}>{frame}</Tilt> : <div className={className}>{frame}</div>;
}

/** Zrzut panelu w ramce „okna”: obrys i cień, z delikatnym pochyleniem 3D. */
export function ScreenFrame({ base, alt, width = 2160, height = 1350, eager = false, className = '', tilt = true }) {
  const frame = (
    <figure className="overflow-hidden rounded-xl border-2 border-ink bg-surface shadow-pop">
      <ThemedImage base={base} alt={alt} width={width} height={height} eager={eager} className="block h-auto w-full" />
    </figure>
  );
  return tilt ? <Tilt max={4.5} className={`rounded-xl ${className}`}>{frame}</Tilt> : <div className={className}>{frame}</div>;
}

const fmt = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const randDigit = () => String(Math.floor(Math.random() * 10));

/** Jedna klapka tablicy: przy zmianie znaku górna połówka opada, spod niej wskakuje nowa dolna (jak w prawdziwej tablicy). */
function FlapChar({ ch }) {
  const [prev, setPrev] = useState(ch);
  const [flipping, setFlipping] = useState(false);
  const last = useRef(ch);
  useEffect(() => {
    if (ch === last.current) return undefined;
    setPrev(last.current);
    last.current = ch;
    if (prefersReduced()) return undefined;
    setFlipping(true);
    const t = setTimeout(() => setFlipping(false), 440);
    return () => clearTimeout(t);
  }, [ch]);
  return (
    <span className="flap" aria-hidden="true">
      <span className="flap-half flap-top"><i>{ch}</i></span>
      <span className="flap-half flap-bottom"><i>{flipping ? prev : ch}</i></span>
      {flipping && (
        <>
          <span className="flap-half flap-top flap-fall"><i>{prev}</i></span>
          <span className="flap-half flap-bottom flap-rise"><i>{ch}</i></span>
        </>
      )}
    </span>
  );
}

function FlapTime({ value, label }) {
  return (
    <span className="inline-flex items-center" role="img" aria-label={label}>
      {value.split('').map((c, i) => (c === ':' ? <span key={i} className="px-[0.06em] text-[#FFD500]" aria-hidden="true">:</span> : <FlapChar key={i} ch={c} />))}
    </span>
  );
}

/**
 * Tablica odjazdów z prawdziwymi klapkami. Po wjechaniu w widok godziny „mielą się” i zatrzymują na wartościach,
 * a potem co kilka sekund ETA jednej z tras przeskakuje o minutę. Dane są demonstracyjne i tak podpisane.
 * `prefers-reduced-motion` wyłącza ruch.
 */
export function DepartureBoard({ rows }) {
  const rootRef = useRef(null);
  const [etas, setEtas] = useState(() => rows.map((r) => r.eta));
  const [shown, setShown] = useState(() => rows.map((r) => fmt(r.eta)));
  const rolled = useRef(false);

  // „mielenie” przy pierwszym wejściu w widok
  useEffect(() => {
    const el = rootRef.current;
    if (!el || prefersReduced() || typeof IntersectionObserver === 'undefined') return undefined;
    let timers = [];
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || rolled.current) return;
      rolled.current = true;
      const start = performance.now();
      const tick = setInterval(() => {
        const t = performance.now() - start;
        setShown(rows.map((r, ri) => fmt(r.eta).split('').map((c, ci) => {
          if (c === ':') return c;
          return t > 500 + ri * 160 + ci * 110 ? c : randDigit();
        }).join('')));
        if (t > 500 + rows.length * 160 + 5 * 110 + 80) {
          clearInterval(tick);
          setShown(rows.map((r) => fmt(r.eta)));
        }
      }, 70);
      timers.push(tick);
    }, { threshold: 0.35 });
    io.observe(el);
    return () => { io.disconnect(); timers.forEach(clearInterval); timers = []; };
  }, [rows]);

  // ETA „żyje”: co kilka sekund jedna trasa w drodze przeskakuje o minutę
  useEffect(() => {
    if (prefersReduced()) return undefined;
    const live = rows.map((r, i) => (r.status === 'W drodze' ? i : -1)).filter((i) => i >= 0);
    if (!live.length) return undefined;
    let n = 0;
    const timer = setInterval(() => {
      if (!rolled.current) return;
      const i = live[n % live.length];
      n += 1;
      const next = rows[i].eta + ((n % 3) - 1);
      setEtas((prev) => prev.map((v, k) => (k === i ? next : v)));
      setShown((prev) => prev.map((v, k) => (k === i ? fmt(next) : v)));
    }, 3600);
    return () => clearInterval(timer);
  }, [rows]);

  return (
    <div ref={rootRef} className="overflow-hidden rounded-xl border-2 border-[#FFD500] bg-[#0b0b0b]" role="table" aria-label="Przykładowa tablica odjazdów (dane demonstracyjne)">
      <div className="flex items-center justify-between bg-[#FFD500] px-4 py-2 text-[#121212]" role="row">
        <span className="text-[13px] font-extrabold uppercase tracking-[0.1em] [font-stretch:80%]">Odjazdy</span>
        <span className="text-xs font-bold">Dane demonstracyjne</span>
      </div>
      <ul>
        {rows.map((row, i) => (
          <li key={row.id} role="row" className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1 border-t border-white/10 px-4 py-3 sm:grid-cols-[auto_1fr_auto_auto] sm:gap-x-6">
            <span role="cell" className="num text-[1.9rem] leading-none text-[#FFD500] sm:text-[2.6rem]">
              <FlapTime value={shown[i]} label={fmt(etas[i])} />
            </span>
            <span role="cell" className="min-w-0">
              <span className="block text-[15px] font-extrabold leading-tight text-white sm:truncate sm:text-lg">{row.title}</span>
              <span className="block text-xs text-white/70">{row.done} z {row.stops} przystanków</span>
            </span>
            <span role="cell" className="hidden sm:block">
              <span className="flex gap-[3px]" aria-hidden="true">
                {Array.from({ length: row.stops }).map((_, k) => (
                  <span key={k} className={`h-2.5 w-3 rounded-[2px] border ${k < row.done ? 'border-[#121212] bg-[#FFD500]' : 'border-white/25 bg-white/5'}`} />
                ))}
              </span>
            </span>
            <span
              role="cell"
              className={`justify-self-end rounded border-2 px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.08em] [font-stretch:80%] ${
                row.status === 'Zakończona'
                  ? '-rotate-2 border-white/50 text-white/70'
                  : row.status === 'W drodze'
                    ? 'border-[#FFD500] bg-[#FFD500] text-[#121212]'
                    : 'border-white/40 text-white'
              }`}
            >
              {row.status}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Linia trasy ze stacjami (jak w aplikacji): do kroków „Jak to działa”. */
export function Station({ n, className = '' }) {
  return (
    <span
      className={`num grid h-11 w-11 place-items-center rounded-full border-[3px] border-[#121212] bg-[#FFD500] text-lg text-[#121212] ${className}`}
      aria-hidden="true"
    >
      {n}
    </span>
  );
}

