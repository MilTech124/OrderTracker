import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { HeroRouteArt } from '../ui/Illustrations.jsx';
import { Wordmark } from '../ui/Logo.jsx';
import { ThemeToggle } from '../ui/ThemeToggle.jsx';
import { Link } from 'react-router-dom';

/** Układ ekranów logowania/rejestracji: po lewej ilustracja trasy na żółci, po prawej formularz. */
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-dvh bg-surface lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Panel z ilustracją (desktop) */}
      <aside className="relative hidden overflow-hidden bg-signal lg:block" aria-hidden="true">
        <HeroRouteArt className="absolute inset-0 h-full w-full" />
        <div className="absolute left-10 top-9">
          <Wordmark size={42} onYellow />
        </div>
      </aside>

      <div className="flex flex-col">
        {/* Pasek z ilustracją (telefon/tablet) */}
        <div className="lg:hidden">
          <div className="flex h-14 items-center bg-rail px-4">
            <Wordmark size={32} />
          </div>
          <div className="relative h-36 overflow-hidden bg-signal sm:h-52" aria-hidden="true">
            <HeroRouteArt align="xMidYMax" className="absolute inset-0 h-full w-full" />
          </div>
        </div>

        <div className="relative flex flex-1 items-start justify-center px-5 pb-10 pt-12 sm:items-center sm:px-8 sm:py-10">
          <ThemeToggle className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-md text-slate-600 hover:bg-slate-100" />
          <div className="w-full max-w-sm">
            <h1 className="text-[32px] font-extrabold leading-none tracking-tight text-ink [font-stretch:85%]">
              {title}
            </h1>
            {subtitle && <p className="mt-2 text-sm text-slate-500">{subtitle}</p>}
            <div className="mt-3 h-[3px] w-14 bg-signal ring-1 ring-ink" />
            <div className="mt-7">{children}</div>
            {footer && <div className="mt-6 space-y-2 text-sm text-slate-600">{footer}</div>}
            <p className="mt-6 space-x-4 text-xs text-slate-500">
              <Link to="/regulamin" className="link">Regulamin</Link>
              <Link to="/polityka-prywatnosci" className="link">Polityka prywatności</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Pole hasła z przyciskiem pokaż/ukryj. */
export function PasswordField({ id, value, onChange, autoComplete, minLength, required = true }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={shown ? 'text' : 'password'}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
        value={value}
        onChange={onChange}
        className="input pr-11"
      />
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-ink"
        aria-label={shown ? 'Ukryj hasło' : 'Pokaż hasło'}
        title={shown ? 'Ukryj hasło' : 'Pokaż hasło'}
      >
        {shown ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
