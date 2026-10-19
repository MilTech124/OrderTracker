/** Przełącznik koloru pinezek: pilność (data dostawy) albo status. */
export default function MapModeSwitch({ mode, onChange, className = '' }) {
  const opts = [
    { id: 'urgency', label: 'Pilność' },
    { id: 'status', label: 'Status' },
  ];
  return (
    <div
      role="radiogroup"
      aria-label="Kolor pinezek"
      className={`inline-flex rounded-lg border border-slate-300 bg-surface p-0.5 shadow-pop ${className}`}
    >
      {opts.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={mode === o.id}
          onClick={() => onChange(o.id)}
          className={`h-8 rounded-md px-3 text-xs font-bold transition-colors ${
            mode === o.id ? 'bg-ink text-surface' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
