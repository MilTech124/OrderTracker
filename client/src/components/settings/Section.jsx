/** Sekcja strony Ustawienia: karta z czarną linią pod nagłówkiem. */
export default function Section({ title, hint, children }) {
  return (
    <section className="card overflow-hidden">
      <header className="flex items-baseline justify-between gap-3 border-b-[3px] border-ink px-4 py-3 sm:px-5">
        <h2 className="text-base font-extrabold text-ink">{title}</h2>
        {hint && <p className="hidden text-xs text-slate-500 sm:block">{hint}</p>}
      </header>
      <div className="space-y-4 p-4 sm:p-5">{children}</div>
    </section>
  );
}
