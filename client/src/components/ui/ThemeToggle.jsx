import { Sun, Moon, Monitor } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext.jsx';

/** Szybki przełącznik jasny/ciemny (ikona). */
export function ThemeToggle({ className = '' }) {
  const { resolved, toggle } = useTheme();
  const toDark = resolved === 'light';
  return (
    <button
      type="button"
      onClick={toggle}
      className={className}
      aria-label={toDark ? 'Włącz ciemny motyw' : 'Włącz jasny motyw'}
      title={toDark ? 'Ciemny motyw' : 'Jasny motyw'}
    >
      {toDark ? <Moon size={18} /> : <Sun size={18} />}
    </button>
  );
}

const OPTIONS = [
  { id: 'light', label: 'Jasny', Icon: Sun },
  { id: 'dark', label: 'Ciemny', Icon: Moon },
  { id: 'system', label: 'Wg systemu', Icon: Monitor },
];

/** Wybór motywu z trzema opcjami (Ustawienia). */
export function ThemeSegmented() {
  const { pref, setPref } = useTheme();
  return (
    <div role="radiogroup" aria-label="Motyw" className="grid grid-cols-3 gap-2">
      {OPTIONS.map(({ id, label, Icon }) => {
        const active = pref === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setPref(id)}
            className={`flex flex-col items-center gap-1.5 rounded-lg border-2 px-3 py-3 text-sm font-bold transition-colors ${
              active
                ? 'border-ink bg-signal text-[#121212]'
                : 'border-slate-200 bg-surface text-slate-600 hover:border-slate-400'
            }`}
          >
            <Icon size={20} />
            {label}
          </button>
        );
      })}
    </div>
  );
}
