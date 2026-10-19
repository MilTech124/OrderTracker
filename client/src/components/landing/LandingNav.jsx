import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { LogoMark, Wordmark } from '../ui/Logo.jsx';
import { ThemeToggle } from '../ui/ThemeToggle.jsx';
import { NAV } from './content.js';

// Pasek u góry: czarna szyna jak w aplikacji. Na telefonie zostają znak, „Zaloguj się” i żółty przycisk.
export default function LandingNav() {
  const barRef = useRef(null);
  // pasek postępu przewijania strony (cienka żółta linia pod szyną)
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(raf); };
  }, []);

  return (
    <header className="sticky top-0 z-40 bg-[#141414] text-white">
      <a
        href="#tresc"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-[#FFD500] focus:px-3 focus:py-2 focus:font-bold focus:text-[#121212]"
      >
        Przejdź do treści
      </a>
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Link to="/" className="shrink-0" aria-label="Order Tracker — strona główna">
          <span className="sm:hidden"><LogoMark size={36} /></span>
          <span className="hidden sm:inline-flex"><Wordmark size={34} /></span>
        </Link>
        <nav aria-label="Sekcje strony" className="ml-6 hidden items-center gap-1 lg:flex">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-md px-3 py-2 text-sm font-bold text-white/80 transition-colors hover:bg-white/10 hover:text-white"
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle className="grid h-11 w-11 place-items-center rounded-lg text-white/80 hover:bg-white/10" />
          <Link
            to="/login"
            className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-lg px-2 text-sm font-bold text-white/90 hover:bg-white/10 sm:px-3"
          >
            Zaloguj się
          </Link>
          <Link to="/register" className="btn btn-primary min-h-[44px] whitespace-nowrap">
            Załóż konto
          </Link>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/10" aria-hidden="true">
        <div ref={barRef} className="h-full origin-left bg-[#FFD500]" style={{ transform: 'scaleX(0)' }} />
      </div>
    </header>
  );
}
