import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

function useOverlay(onClose) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // Uruchamiane raz: kolejne re-rendery rodzica (nowe onClose) nie mogą zabierać fokusu z pól formularza.
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const prevFocus = document.activeElement;
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus({ preventScroll: true });

    function onKey(e) {
      if (e.key === 'Escape') closeRef.current?.();
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, []);

  return ref;
}

const SIZES = { sm: 'sm:max-w-sm', md: 'sm:max-w-md', lg: 'sm:max-w-2xl', xl: 'sm:max-w-3xl' };

/** Okno dialogowe: na telefonie dolna szuflada, na desktopie wyśrodkowane. */
export function Modal({ onClose, title, subtitle, children, footer, size = 'md' }) {
  const ref = useOverlay(onClose);
  const titleId = useId();

  return createPortal(
    <div
      className="fixed inset-0 z-[1200] flex items-end justify-center bg-black/55 animate-fade-in sm:items-center sm:p-4"
      onMouseDown={onClose}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(e) => e.stopPropagation()}
        className={`card flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-b-none shadow-pop outline-none animate-sheet-up sm:rounded-b-xl ${SIZES[size]}`}
      >
        <div className="flex shrink-0 items-start gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="truncate text-lg font-extrabold leading-tight text-ink">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="btn btn-ghost btn-icon btn-sm -mr-2 -mt-1" aria-label="Zamknij">
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer && (
          <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Wysuwany panel z prawej (na telefonie pełny ekran) — formularze bez przeładowania listy. */
export function Drawer({ onClose, title, subtitle, children, footer }) {
  const ref = useOverlay(onClose);
  const titleId = useId();

  return createPortal(
    <div className="fixed inset-0 z-[1150] flex justify-end bg-black/45 animate-fade-in" onMouseDown={onClose}>
      <aside
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(e) => e.stopPropagation()}
        className="flex h-full w-full flex-col border-l border-slate-300 bg-surface shadow-pop outline-none animate-slide-in-right sm:w-[520px]"
      >
        <div className="flex shrink-0 items-start gap-3 bg-ink px-5 py-4 text-surface">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="truncate text-lg font-extrabold leading-tight">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-xs opacity-70">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="-mr-2 -mt-1 grid h-9 w-9 place-items-center rounded-md transition-colors hover:bg-surface/15"
            aria-label="Zamknij"
          >
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        {footer && (
          <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </aside>
    </div>,
    document.body,
  );
}
