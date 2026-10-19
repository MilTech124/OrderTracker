/** Nagłówek strony: tytuł, krótki opis, akcje i gruba linia — jak nagłówek tablicy rozkładu. */
export default function PageHeader({ title, subtitle, actions, className = '' }) {
  return (
    <header className={`mb-5 ${className}`}>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-ink [font-stretch:85%] md:text-[30px]">
            {title}
          </h1>
          {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className="mt-4 h-[3px] bg-ink" />
    </header>
  );
}
