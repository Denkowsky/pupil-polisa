'use client';
import { MessageCircleQuestion } from 'lucide-react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { AdvisorTexts } from './advisor-dialog';

const load = () => import('./advisor-dialog').then((m) => m.AdvisorDialog);
/** Okno rozmowy pobieramy dopiero wtedy, gdy ktoś po nie sięga. */
const AdvisorDialog = dynamic(load, { ssr: false });

export function AdvisorLauncher({ button, texts }: { button: string; texts: AdvisorTexts }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false);
  // Podgląd strony w heatmapie: bez przycisku, który zasłaniałby treść.
  const [embedded, setEmbedded] = useState(false);
  useEffect(() => setEmbedded(window.self !== window.top), []);
  if (embedded) return null;
  return (
    <div data-bez-pomiaru>
      <button type="button" className="doradca-przycisk" aria-haspopup="dialog" onPointerEnter={() => void load()} onFocus={() => void load()} onClick={() => { setUsed(true); setOpen(true); }}>
        <MessageCircleQuestion size={20} aria-hidden />{button}
      </button>
      {used && <AdvisorDialog open={open} onClose={() => setOpen(false)} texts={texts} path={path} />}
    </div>
  );
}
