/** Pusty stan: ilustracja + zdanie, które uczy, co zrobić dalej. */
export default function EmptyState({ art: Art, title, text, action, className = '' }) {
  return (
    <div className={`flex flex-col items-center px-6 py-10 text-center ${className}`}>
      {Art && <Art className="mb-4 h-28 w-auto max-w-[220px]" />}
      <p className="text-base font-extrabold text-ink">{title}</p>
      {text && <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-slate-500">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
