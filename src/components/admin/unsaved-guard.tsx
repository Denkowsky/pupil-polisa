'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';

/** Pyta przed opuszczeniem zakładki z niezapisanymi zmianami: przy linkach własnym oknem, przy zamknięciu karty oknem przeglądarki. */
export function UnsavedGuard({ dirty }: { dirty: boolean }) {
  const router = useRouter();
  const [target, setTarget] = useState<string | null>(null);
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
      if (!link || link.target === '_blank' || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || link.origin !== location.origin || link.closest('dialog')) return;
      event.preventDefault();
      event.stopPropagation();
      setTarget(link.pathname + link.search + link.hash);
    };
    window.addEventListener('beforeunload', onUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty]);
  if (target === null) return null;
  return (
    <Dialog
      open
      title="Masz niezapisane zmiany"
      onClose={() => setTarget(null)}
      footer={<><Button variant="drugi" onClick={() => { setTarget(null); router.push(target); }}>Odrzuć zmiany</Button><Button onClick={() => setTarget(null)}>Wróć do edycji</Button></>}
    >
      <p>Jeśli przejdziesz dalej, zmiany przepadną.</p>
    </Dialog>
  );
}

/** Pasek zapisu przyklejony do dołu ekranu, widoczny tylko przy niezapisanych zmianach. */
export function SaveBar({ message, busy, blocked = false, onDiscard, onSave }: { message: string; busy: boolean; blocked?: boolean; onDiscard: () => void; onSave: () => void }) {
  return (
    <div role="region" aria-label="Niezapisane zmiany" className="sticky bottom-3 z-1 flex flex-wrap items-center justify-between gap-3 rounded-karta border border-ramka bg-white p-4">
      <p role="status" className="text-[16px] leading-6 font-semibold">{message}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="drugi" onClick={() => !busy && onDiscard()}>Odrzuć</Button>
        <Button busy={busy} busyLabel="Zapisuję…" aria-disabled={busy || blocked || undefined} onClick={() => !blocked && onSave()}>Zapisz i opublikuj</Button>
      </div>
    </div>
  );
}
