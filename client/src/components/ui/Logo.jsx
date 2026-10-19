/**
 * Znak: tabliczka z linią trasy łamaną pod kątem prostym (jak schemat linii).
 * tone="yellow" — żółta tabliczka (na ciemnym tle); tone="dark" — czarna (na żółtym i jasnym tle).
 */
export function LogoMark({ size = 32, tone = 'yellow', className = '' }) {
  const plate = tone === 'dark' ? '#121212' : '#FFD500';
  const ink = tone === 'dark' ? '#FFD500' : '#121212';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      className={className}
      role="img"
      aria-label="Order Tracker"
    >
      <rect width="40" height="40" rx="9" fill={plate} />
      <path
        d="M10 29.5H19V15H27.5"
        fill="none"
        stroke={ink}
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="6" y="25.6" width="7.6" height="7.6" rx="1.6" fill={ink} />
      <circle cx="29" cy="14.5" r="5.6" fill={ink} />
      <circle cx="29" cy="14.5" r="2" fill={plate} />
    </svg>
  );
}

/** Znak + nazwa w wąskim kroju (jak nagłówek tablicy). `onYellow` — wersja na żółtym tle. */
export function Wordmark({ size = 34, onYellow = false, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} tone={onYellow ? 'dark' : 'yellow'} />
      <span
        className={`font-extrabold uppercase leading-[1.02] tracking-[0.02em] [font-stretch:78%] ${
          onYellow ? 'text-[#121212]' : 'text-white'
        }`}
        style={{ fontSize: size * 0.5 }}
      >
        Order
        <br />
        Tracker
      </span>
    </span>
  );
}
