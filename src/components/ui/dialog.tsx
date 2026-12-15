'use client';
import { X } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react';

interface Props { open: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode;
  /** Długie formularze i historia: do 900 px. */
  wide?: boolean;
  /** Zwraca `false`, gdy okno ma zostać otwarte, np. przez niezapisane zmiany. */
  canClose?: () => boolean }

/** Natywne okno modalne: przeglądarka blokuje tło, obsługuje Esc i zwraca fokus na przycisk, który je otworzył. */
export function Dialog({ open, title, onClose, children, footer, wide = false, canClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  // Gdy okno znika razem z komponentem, zamknięcie oddaje fokus przyciskowi, który je otworzył.
  useLayoutEffect(() => {
    const dialog = ref.current;
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={ref} className={wide ? 'okno okno-szerokie' : 'okno'}
      aria-labelledby={id}
      // Zdarzenie przychodzi z opóźnieniem: jeśli okno jest już znowu otwarte, nie dotyczy bieżącego stanu.
      onClose={() => !ref.current?.open && onClose()}
      onCancel={(event) => {
        if (canClose && !canClose()) event.preventDefault();
      }}
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id={id} className="text-[20px]! leading-[26px]!">{title}</h2>
        <button type="button" className="pigulka -mt-2 -mr-2 size-11 shrink-0 px-0" onClick={() => (!canClose || canClose()) && onClose()} aria-label="Zamknij okno"><X size={20} aria-hidden /></button>
      </div>
      <div className="mt-3">{children}</div>
      {footer && <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div>}
    </dialog>
  );
}
