import { LogoMark } from '../ui/Logo.jsx';
import { ThemeToggle } from '../ui/ThemeToggle.jsx';

/**
 * Czarny nagłówek panelu kierowcy (przyklejony do góry, uwzględnia wcięcie telefonu).
 * `banner` (opcjonalny) to pasek stanu śledzenia GPS — przylega do nagłówka i też jest przyklejony,
 * więc kierowca zawsze widzi, czy lokalizacja jest wysyłana.
 */
export default function DriverHeader({ title, subtitle, left, right, mark = true, banner = null }) {
  return (
    <header className="sticky top-0 z-20 bg-rail pt-[env(safe-area-inset-top)] text-white">
      <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-4">
        {left || (mark && <LogoMark size={34} />)}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-extrabold leading-tight [font-stretch:88%]">{title}</p>
          {subtitle && <p className="truncate text-xs text-white/65">{subtitle}</p>}
        </div>
        {right}
        <ThemeToggle className="grid h-11 w-11 place-items-center rounded-lg text-white/80 hover:bg-white/10" />
      </div>
      {banner}
    </header>
  );
}
