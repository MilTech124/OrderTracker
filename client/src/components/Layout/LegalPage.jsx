import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { Wordmark } from '../ui/Logo.jsx';
import { LEGAL_UPDATED, PROVIDER } from '../../lib/legal.js';
import { telHref } from '../landing/content.js';

/** Wspólny układ dokumentów prawnych (regulamin, polityka prywatności). */
export default function LegalPage({ title, children }) {
  const { user } = useAuth();
  const { pathname, hash } = useLocation();
  // Router sam nie przewija do kotwicy ani na górę nowej strony.
  useEffect(() => {
    const target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  return (
    <div className="min-h-dvh bg-paper">
      {!user && (
        <header className="sticky top-0 z-50 bg-rail text-white">
          <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
            <Link to="/" aria-label="Order Tracker — strona główna"><Wordmark size={34} /></Link>
            <Link to="/login" className="btn btn-primary btn-sm">Zaloguj się</Link>
          </div>
        </header>
      )}

      <main className="mx-auto max-w-3xl px-4 py-10 text-[15px] leading-relaxed text-ink">
        <h1 className="text-3xl font-extrabold [font-stretch:80%]">{title}</h1>
        <p className="mt-2 text-sm text-slate-500">Obowiązuje od {LEGAL_UPDATED}</p>
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-surface">
        <div className="max-w-6xl mx-auto px-4 py-6 text-center text-sm text-slate-500">
          <p>
            Order Tracker · {PROVIDER.short} · <Phone /> · <Mail />
          </p>
          <p className="mt-2 space-x-4">
            <Link className="link" to="/regulamin">Regulamin</Link>
            <Link className="link" to="/polityka-prywatnosci">Polityka prywatności</Link>
          </p>
        </div>
      </footer>
    </div>
  );
}

export function H({ id, children }) {
  return <h2 id={id} className="mt-8 scroll-mt-20 text-xl font-extrabold text-ink [font-stretch:85%]">{children}</h2>;
}

export function P({ children }) {
  return <p className="mt-2">{children}</p>;
}

export function UL({ children }) {
  return <ul className="mt-2 list-disc space-y-1 pl-5">{children}</ul>;
}

/** Ustępy paragrafu: numerowana lista. */
export function OL({ children }) {
  return <ol className="mt-2 list-decimal space-y-2 pl-5">{children}</ol>;
}

export function Phone() {
  return <a className="link whitespace-nowrap" href={telHref}>{PROVIDER.phone}</a>;
}

export function Mail() {
  return <a className="link" href={`mailto:${PROVIDER.email}`}>{PROVIDER.email}</a>;
}
