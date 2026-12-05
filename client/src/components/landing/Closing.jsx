import { Link } from 'react-router-dom';
import { ArrowRight, Check, Mail, Minus, Phone, Smartphone } from 'lucide-react';
import { Wordmark } from '../ui/Logo.jsx';
import { CONTACT, FAQ, PLAN_ROWS, PRICING, mailtoHref, telHref } from './content.js';
import { Magnetic, Reveal } from './parts.jsx';

const H2 = 'text-[clamp(2.1rem,4.4vw,3.6rem)] font-extrabold leading-[1] tracking-[-0.025em] [font-stretch:80%] [text-wrap:balance]';

function Cell({ on }) {
  return on ? (
    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#187A3F] text-white" role="img" aria-label="Tak">
      <Check size={16} strokeWidth={3} />
    </span>
  ) : (
    <span className="inline-flex h-7 w-7 items-center justify-center text-slate-400" role="img" aria-label="Nie">
      <Minus size={18} />
    </span>
  );
}

/** Oba plany uruchamiamy po kontakcie, więc karty mają te same dwa przyciski. */
function PlanContact({ primary, secondary }) {
  return (
    <div className="mt-auto flex flex-wrap gap-3 pt-6">
      <a href={mailtoHref} className={`btn min-h-[52px] grow gap-2 whitespace-nowrap text-base ${primary}`}>
        <Mail size={18} aria-hidden="true" /> Napisz do nas
      </a>
      <a href={telHref} className={`btn min-h-[52px] grow gap-2 whitespace-nowrap text-base ${secondary}`}>
        <Phone size={18} aria-hidden="true" /> {CONTACT.phone}
      </a>
    </div>
  );
}

export function Pricing() {
  return (
    <section id="cennik" className="scroll-mt-16 bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        <h2 className={`${H2} text-ink`}>Dwa sposoby płacenia za dostęp. Zaczynamy od rozmowy.</h2>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600">{PRICING.note}</p>

        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <Reveal as="article" className="flex flex-col rounded-xl border-2 border-ink bg-paper p-6">
            <h3 className="text-sm font-extrabold uppercase tracking-[0.1em] text-slate-600 [font-stretch:80%]">Jednorazowo</h3>
            <p className="mt-3 flex items-baseline gap-2">
              <span className="num text-[3.4rem] leading-none text-ink">{PRICING.oneTime}</span>
            </p>
            <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
              Jedna opłata za dostęp do aplikacji, bez miesięcznego abonamentu. Dostęp zapewniamy co najmniej przez rok,
              w przeciwnym razie zwracamy tę kwotę. Wdrożenie ustalamy razem.
            </p>
            <PlanContact primary="btn-dark" secondary="border-ink text-ink" />
          </Reveal>
          <Reveal as="article" delay={140} className="flex flex-col rounded-xl border-2 border-ink bg-[#FFD500] p-6 text-[#121212]">
            <h3 className="text-sm font-extrabold uppercase tracking-[0.1em] [font-stretch:80%]">Abonament</h3>
            <p className="mt-3 flex items-baseline gap-2">
              <span className="num text-[3.4rem] leading-none">{PRICING.monthly}</span>
              <span className="text-lg font-extrabold">/ miesiąc</span>
            </p>
            <p className="mt-3 text-[15px] font-semibold leading-relaxed">
              Płacisz miesięcznie za dostęp, możesz zacząć od jednego kierowcy i rosnąć razem z firmą.
            </p>
            <PlanContact primary="border-[#121212] bg-[#121212] text-white hover:bg-[#2a2a2a]" secondary="border-[#121212] bg-transparent text-[#121212] hover:bg-white/40" />
          </Reveal>
        </div>

        <div className="mt-5 flex flex-col gap-4 rounded-xl border-2 border-dashed border-ink bg-paper p-6 md:flex-row md:items-center md:justify-between md:gap-8">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-[0.1em] text-slate-600 [font-stretch:80%]">
              <Smartphone size={18} aria-hidden="true" /> Aplikacja kierowcy na telefon · w przygotowaniu
            </h3>
            <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-slate-600">
              Opłata dotyczy tylko tej aplikacji i obejmuje administrację oraz opłaty związane z aplikacjami. Kwota zależy
              od natężenia korzystania. Naliczamy ją, gdy aplikacja będzie gotowa i zaczniesz z niej korzystać.
            </p>
          </div>
          <p className="shrink-0 text-ink">
            <span className="num text-[2.4rem] leading-none">{PRICING.driverAppFee}</span> <span className="font-extrabold">/ rok</span>
          </p>
        </div>

        <div className="mt-12 overflow-hidden rounded-xl border border-slate-200">
          <table className="w-full text-left text-[15px]">
            <caption className="sr-only">Co obejmuje plan Podstawowy, a co Premium</caption>
            <thead className="bg-[#141414] text-white">
              <tr>
                <th scope="col" className="px-4 py-3 text-xs font-extrabold uppercase tracking-[0.1em] [font-stretch:80%]">Funkcja</th>
                <th scope="col" className="w-24 px-2 py-3 text-center text-xs font-extrabold uppercase tracking-[0.1em] [font-stretch:80%]">Podstawowy</th>
                <th scope="col" className="w-24 bg-[#FFD500] px-2 py-3 text-center text-xs font-extrabold uppercase tracking-[0.1em] text-[#121212] [font-stretch:80%]">Premium</th>
              </tr>
            </thead>
            <tbody>
              {PLAN_ROWS.map((row) => (
                <tr key={row.label} className="border-t border-slate-200 bg-surface">
                  <th scope="row" className="px-4 py-3 font-semibold text-ink">{row.label}</th>
                  <td className="px-2 py-3 text-center"><Cell on={row.basic} /></td>
                  <td className="px-2 py-3 text-center"><Cell on={row.premium} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-slate-500">
          Zakres planu w cenie ustalamy w rozmowie. Aplikacja się rozwija, więc funkcje mogą się zmieniać. Oferta dla firm,
          szczegóły w <Link to="/regulamin" className="link">regulaminie</Link>.
        </p>
      </div>
    </section>
  );
}

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-16 bg-paper">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:py-24">
        <h2 className={`${H2} text-ink`}>Pytania, które padają najczęściej.</h2>
        <div className="divide-y divide-slate-300 border-y border-slate-300">
          {FAQ.map((item) => (
            <details key={item.q} className="group py-1">
              <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-extrabold text-ink [&::-webkit-details-marker]:hidden">
                {item.q}
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded border-2 border-ink text-xl leading-none transition-transform group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="pb-4 pr-10 text-[16px] leading-relaxed text-slate-600">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CtaBand() {
  return (
    <section className="bg-[#FFD500] text-[#121212]">
      <div className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 lg:py-24">
        <h2 className="mx-auto max-w-4xl text-[clamp(2.4rem,6vw,5rem)] font-extrabold leading-[0.97] tracking-[-0.03em] [font-stretch:76%] [text-wrap:balance]">
          Następna dostawa niech będzie na tablicy.
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-lg font-semibold">
          Załóż konto i dodaj pierwsze zamówienia albo napisz lub zadzwoń, a pomożemy uruchomić firmę.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Magnetic>
            <Link to="/register" className="btn min-h-[56px] gap-2 border-[#121212] bg-[#121212] px-7 text-base text-white hover:bg-[#2a2a2a]">
              Załóż konto <ArrowRight size={19} />
            </Link>
          </Magnetic>
          <Magnetic>
            <a href={mailtoHref} className="btn min-h-[56px] gap-2 border-[#121212] bg-transparent px-7 text-base text-[#121212] hover:bg-white/40">
              <Mail size={18} /> Napisz do nas
            </a>
          </Magnetic>
          <Magnetic>
            <a href={telHref} className="btn min-h-[56px] gap-2 border-[#121212] bg-transparent px-7 text-base text-[#121212] hover:bg-white/40">
              <Phone size={18} aria-hidden="true" /> {CONTACT.phone}
            </a>
          </Magnetic>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="bg-[#141414] text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.3fr_1fr_1fr]">
        <div>
          <Wordmark size={38} />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/70">
            Zamówienia, trasy i kierowcy w jednym narzędziu. Planowanie, panel kierowcy, dowód dostawy i mapa floty.
          </p>
        </div>
        <nav aria-label="Odnośniki" className="text-sm">
          <p className="text-xs font-extrabold uppercase tracking-[0.1em] text-white/60 [font-stretch:80%]">Aplikacja</p>
          <ul className="mt-3 space-y-1">
            {[
              ['/login', 'Zaloguj się'],
              ['/register', 'Załóż konto'],
              ['/driver/login', 'Panel kierowcy'],
              ['/integracja', 'Integracja API'],
              ['/regulamin', 'Regulamin'],
              ['/polityka-prywatnosci', 'Polityka prywatności'],
            ].map(([to, label]) => (
              <li key={to}>
                <Link to={to} className="inline-flex min-h-[40px] items-center font-bold text-white/85 hover:text-[#FFD500]">{label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="text-sm">
          <p className="text-xs font-extrabold uppercase tracking-[0.1em] text-white/60 [font-stretch:80%]">Kontakt</p>
          <ul className="mt-3 space-y-1">
            <li>
              <a href={telHref} className="inline-flex min-h-[40px] items-center gap-2 font-bold text-white/85 hover:text-[#FFD500]">
                <Phone size={16} className="text-[#FFD500]" aria-hidden="true" /> {CONTACT.phone}
              </a>
            </li>
            <li>
              <a href={mailtoHref} className="inline-flex min-h-[40px] items-center gap-2 font-bold text-white/85 hover:text-[#FFD500]">
                <Mail size={16} className="text-[#FFD500]" aria-hidden="true" /> {CONTACT.email}
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-4 py-4 text-xs text-white/55 sm:px-6">
          Dane na zrzutach ekranu są demonstracyjne. Czasy przejazdu są szacunkowe, bez korków.
        </p>
      </div>
    </footer>
  );
}
