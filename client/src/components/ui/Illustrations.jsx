/**
 * Ilustracje wektorowe w stylu „rozkładu": gruba czarna kreska, płaska żółć, kąty 45°/90°.
 * Kolory z tokenów (klasy fill-/stroke-), więc działają w jasnym i ciemnym motywie.
 * Dane w HeroRouteArt są wyłącznie poglądowe (to ilustracja, nie prawdziwe zamówienia).
 */

/** Furgonetka dostawcza (widok z boku) — wspólny kształt dla kilku ilustracji. */
function Van() {
  return (
    <g>
      <ellipse cx="108" cy="104" rx="96" ry="5" fill="#121212" opacity="0.16" />
      <path
        d="M12 24 Q12 12 24 12 H128 V88 H12 Z"
        fill="#fff"
        stroke="#121212"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M128 28 H162 Q172 28 180 40 L198 62 Q206 70 206 80 V88 H128 Z"
        fill="#fff"
        stroke="#121212"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="M138 38 H160 Q166 38 171 45 L182 62 H138 Z" fill="#121212" />
      <rect x="14" y="62" width="112" height="12" fill="#FFD500" />
      <path
        d="M70 20c-9 0-15 6-15 14 0 9 15 21 15 21s15-12 15-21c0-8-6-14-15-14z"
        fill="#121212"
      />
      <circle cx="70" cy="34" r="5" fill="#FFD500" />
      <rect x="199" y="70" width="8" height="8" fill="#FFD500" stroke="#121212" strokeWidth="2.5" />
      <circle cx="52" cy="90" r="16" fill="#121212" />
      <circle cx="52" cy="90" r="6" fill="#FFD500" />
      <circle cx="166" cy="90" r="16" fill="#121212" />
      <circle cx="166" cy="90" r="6" fill="#FFD500" />
    </g>
  );
}

// Deterministyczne „kwartały" miasta w tle ilustracji.
const BLOCKS = (() => {
  const out = [];
  for (let r = 0; r < 11; r += 1) {
    for (let c = 0; c < 9; c += 1) {
      const w = 60 + ((c * 7 + r * 3) % 3) * 8;
      const h = 60 + ((c * 5 + r * 11) % 3) * 8;
      out.push({ x: c * 82 - 24 + (r % 2 ? 7 : 0), y: r * 82 - 14, w, h, k: `${r}-${c}` });
    }
  }
  return out;
})();

const HERO_ROWS = [
  { bg: '#7F1D1D', fg: '#fff', label: '−2' },
  { bg: '#EF4444', fg: '#fff', label: '3' },
  { bg: '#EAB308', fg: '#121212', label: '12' },
  { bg: '#22C55E', fg: '#121212', label: '30' },
];

/** Duża ilustracja ekranów logowania: plan miasta, trasa z przystankami, tablica dostaw i furgonetka. */
export function HeroRouteArt({ className = '', align = 'xMidYMid' }) {
  return (
    <svg
      viewBox="0 0 640 760"
      preserveAspectRatio={`${align} slice`}
      className={className}
      role="img"
      aria-label="Ilustracja: trasa dostaw z przystankami, tablica zamówień i furgonetka"
      fontFamily="Archivo Variable, Archivo, ui-sans-serif, system-ui, sans-serif"
    >
      <rect width="640" height="760" fill="#FFD500" />
      {BLOCKS.map((b) => (
        <rect key={b.k} x={b.x} y={b.y} width={b.w} height={b.h} rx="6" fill="#F3C700" />
      ))}
      <rect x="470" y="470" width="150" height="120" rx="8" fill="#FFE766" />
      <path
        d="M-30 340 C 110 296 190 372 322 340 S 540 248 690 300"
        fill="none"
        stroke="#FFF0A0"
        strokeWidth="52"
        strokeLinecap="round"
      />

      {/* Trasa */}
      <path
        d="M96 640 V600 H200 V470 L270 400 H390 V300 L450 240 H540 V130"
        fill="none"
        stroke="#fff"
        strokeWidth="22"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.9"
      />
      <path
        d="M96 640 V600 H200 V470 L270 400 H390 V300 L450 240 H540 V130"
        fill="none"
        stroke="#121212"
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Przystanki */}
      {[
        [200, 540, '1'],
        [330, 400, '2'],
        [390, 340, '3'],
        [495, 240, '4'],
      ].map(([x, y, n]) => (
        <g key={n}>
          <circle cx={x} cy={y} r="19" fill="#fff" stroke="#121212" strokeWidth="6" />
          <text x={x} y={y + 7} textAnchor="middle" fontSize="20" fontWeight="800" fill="#121212" style={{ fontStretch: '75%' }}>
            {n}
          </text>
        </g>
      ))}
      <g>
        <circle cx="540" cy="150" r="24" fill="#121212" stroke="#fff" strokeWidth="5" />
        <text x="540" y="158" textAnchor="middle" fontSize="23" fontWeight="800" fill="#FFD500" style={{ fontStretch: '75%' }}>
          5
        </text>
      </g>

      {/* Siedziba */}
      <g>
        <rect x="62" y="640" width="68" height="68" rx="13" fill="#121212" stroke="#fff" strokeWidth="5" />
        <path d="M77 678 L96 660 L115 678 V696 H77 Z" fill="#FFD500" />
        <rect x="90" y="682" width="12" height="14" fill="#121212" />
      </g>

      {/* Tablica dostaw */}
      <g transform="translate(34 118)">
        <rect x="0" y="0" width="296" height="240" rx="8" fill="#fff" stroke="#121212" strokeWidth="4" />
        <path d="M0 8 Q0 0 8 0 H288 Q296 0 296 8 V40 H0 Z" fill="#121212" />
        <text x="16" y="27" fontSize="17" fontWeight="800" fill="#fff" letterSpacing="1.5" style={{ fontStretch: '78%' }}>
          DOSTAWY
        </text>
        <rect x="236" y="10" width="46" height="22" rx="4" fill="#FFD500" />
        <text x="259" y="27" textAnchor="middle" fontSize="16" fontWeight="800" fill="#121212" style={{ fontStretch: '75%' }}>
          4
        </text>
        {HERO_ROWS.map((row, i) => {
          const y = 40 + i * 48;
          return (
            <g key={row.label}>
              {i > 0 && <line x1="0" x2="296" y1={y} y2={y} stroke="#E1E2DC" strokeWidth="2" />}
              <rect x="12" y={y + 7} width="46" height="34" rx="6" fill={row.bg} />
              <text x="35" y={y + 31} textAnchor="middle" fontSize="20" fontWeight="800" fill={row.fg} style={{ fontStretch: '75%' }}>
                {row.label}
              </text>
              <rect x="70" y={y + 11} width={150 - i * 12} height="10" rx="3" fill="#121212" />
              <rect x="70" y={y + 28} width={112 + (i % 2) * 24} height="8" rx="3" fill="#C9CBC3" />
              <rect x="236" y={y + 14} width="48" height="20" rx="4" fill="#F7F7F4" stroke="#E1E2DC" />
              <rect x="243" y={y + 20} width="8" height="8" rx="2" fill={['#2F6FDE', '#E58A00', '#0B8A7B', '#2F6FDE'][i]} />
              <rect x="256" y={y + 22} width="20" height="4" rx="2" fill="#6F7268" />
            </g>
          );
        })}
      </g>

      {/* Furgonetka */}
      <g transform="translate(372 600)">
        <path d="M-52 40 H-12 M-64 60 H-12 M-40 80 H-12" stroke="#121212" strokeWidth="5" strokeLinecap="round" />
        <Van />
      </g>
    </svg>
  );
}

/* ── Ilustracje pustych stanów (viewBox 160×120) ───────────────────────────── */

const ART_PROPS = {
  viewBox: '0 0 160 120',
  fill: 'none',
  role: 'img',
  'aria-hidden': true,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
};

export function EmptyOrdersArt({ className = '' }) {
  return (
    <svg {...ART_PROPS} className={className}>
      <path d="M18 104H142" className="stroke-slate-300" strokeWidth="3" />
      <path d="M46 62 36 48H82V62Z" className="fill-slate-100 stroke-ink" strokeWidth="3" />
      <path d="M114 62 124 48H78V62Z" className="fill-slate-100 stroke-ink" strokeWidth="3" />
      <rect x="44" y="62" width="72" height="42" rx="3" className="fill-signal stroke-ink" strokeWidth="3" />
      <rect x="73" y="62" width="14" height="16" className="fill-ink" />
      <rect x="92" y="82" width="16" height="12" rx="1.5" className="fill-surface stroke-ink" strokeWidth="2.5" />
      <path
        d="M80 40C80 40 66 28 66 19a14 14 0 0 1 28 0C94 28 80 40 80 40Z"
        className="fill-ink"
      />
      <circle cx="80" cy="19" r="5" className="fill-signal" />
      <path d="M80 46V51" className="stroke-ink" strokeWidth="3" strokeDasharray="1 5" />
    </svg>
  );
}

export function EmptyRoutesArt({ className = '' }) {
  return (
    <svg {...ART_PROPS} className={className}>
      <path d="M26 92H58V54L86 26H132" className="stroke-ink" strokeWidth="4" strokeDasharray="2 9" />
      <rect x="14" y="80" width="24" height="24" rx="5" className="fill-ink" />
      <path d="M20 94 26 88 32 94V100H20Z" className="fill-signal" />
      <circle cx="58" cy="68" r="10" className="fill-surface stroke-ink" strokeWidth="4" />
      <circle cx="100" cy="26" r="10" className="fill-surface stroke-ink" strokeWidth="4" />
      <circle cx="136" cy="26" r="13" className="fill-signal stroke-ink" strokeWidth="4" />
      <circle cx="136" cy="26" r="4" className="fill-ink" />
    </svg>
  );
}

export function EmptyDriversArt({ className = '' }) {
  return (
    <svg {...ART_PROPS} className={className}>
      <path d="M14 106H146" className="stroke-slate-300" strokeWidth="3" />
      <rect x="28" y="22" width="104" height="72" rx="7" className="fill-surface stroke-ink" strokeWidth="3.5" />
      <path d="M28 40H132" className="stroke-ink" strokeWidth="3.5" />
      <rect x="28" y="22" width="104" height="18" rx="7" className="fill-signal" />
      <path d="M28 40H132" className="stroke-ink" strokeWidth="3.5" />
      <circle cx="60" cy="63" r="10" className="fill-ink" />
      <path d="M42 86c2-10 9-14 18-14s16 4 18 14" className="fill-ink" />
      <rect x="86" y="54" width="34" height="6" rx="3" className="fill-ink" />
      <rect x="86" y="68" width="24" height="6" rx="3" className="fill-slate-300" />
      <rect x="86" y="80" width="30" height="6" rx="3" className="fill-slate-300" />
    </svg>
  );
}

export function EmptyVehiclesArt({ className = '' }) {
  return (
    <svg viewBox="0 0 220 120" role="img" aria-hidden="true" className={className}>
      <path d="M0 106H220" className="stroke-slate-300" strokeWidth="3" fill="none" />
      <g transform="translate(6 6)">
        <Van />
      </g>
    </svg>
  );
}

export function EmptySearchArt({ className = '' }) {
  return (
    <svg {...ART_PROPS} className={className}>
      <rect x="18" y="20" width="108" height="78" rx="6" className="fill-slate-100 stroke-slate-300" strokeWidth="3" />
      <path d="M18 46H126M18 72H126M54 20V98M90 20V98" className="stroke-slate-300" strokeWidth="3" />
      <path d="M36 98 70 62 104 34" className="stroke-ink" strokeWidth="4" strokeDasharray="2 8" />
      <circle cx="98" cy="62" r="26" className="fill-surface stroke-ink" strokeWidth="5" fillOpacity="0.85" />
      <path d="M118 82 138 102" className="stroke-ink" strokeWidth="9" />
      <circle cx="98" cy="62" r="7" className="fill-signal stroke-ink" strokeWidth="3" />
    </svg>
  );
}

export function EmptyDriverRoutesArt({ className = '' }) {
  return (
    <svg viewBox="0 0 220 130" role="img" aria-hidden="true" className={className}>
      <path d="M0 112H220" className="stroke-slate-300" strokeWidth="3" fill="none" />
      <g transform="translate(6 12) scale(0.92)">
        <Van />
      </g>
      <g className="fill-ink" fontFamily="Archivo Variable, Archivo, sans-serif" fontWeight="800">
        <text x="178" y="40" fontSize="22">z</text>
        <text x="194" y="26" fontSize="16">z</text>
        <text x="206" y="14" fontSize="12">z</text>
      </g>
    </svg>
  );
}

/**
 * Miniatura trasy: siedziba → przystanki → koniec. Rozciąga się na szerokość kontenera;
 * przy dużej liczbie przystanków skraca środek do znacznika „+N".
 */
export function RouteLineMini({ count = 0, className = '' }) {
  const MAX = 7;
  const shown = Math.min(count, MAX);
  const extra = count - shown;
  const node = 'relative z-[1] shrink-0 rounded-full border-[3.5px] border-ink';

  return (
    <div
      className={`flex items-center ${className}`}
      role="img"
      aria-label={`Trasa: ${count} przystanków`}
    >
      <span className="h-4 w-4 shrink-0 rounded-[3px] bg-ink" />
      {Array.from({ length: shown }).map((_, i) => {
        const last = i === shown - 1 && extra === 0;
        return (
          <span key={i} className="contents">
            <span className="h-1 min-w-[6px] flex-1 bg-ink" />
            <span className={`${node} ${last ? 'h-6 w-6 bg-signal' : 'h-[18px] w-[18px] bg-surface'}`} />
          </span>
        );
      })}
      {extra > 0 && (
        <span className="contents">
          <span className="h-1 min-w-[6px] flex-1 bg-ink" />
          <span className={`${node} grid h-7 min-w-[28px] place-items-center bg-signal px-1 text-[11px] font-extrabold text-[#121212]`}>
            +{extra}
          </span>
        </span>
      )}
      {count === 0 && <span className="h-1 flex-1 bg-ink/30" />}
    </div>
  );
}
