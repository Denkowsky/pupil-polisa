import { Check, Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

const TONES = {
  ostrzezenie: { icon: TriangleAlert, look: 'bg-czerwien text-white' },
  informacja: { icon: Info, look: 'ciche text-atrament' },
  sukces: { icon: Check, look: 'bg-srebro text-szary' },
  porada: { icon: Info, look: 'bg-morela text-atrament' },
} as const;

/** `live`: komunikat pojawia się po działaniu użytkownika i ma zostać odczytany przez czytnik ekranu. */
export function Notice({ tone = 'informacja', title, live = false, children }: { tone?: keyof typeof TONES; title?: string; live?: boolean; children: ReactNode }) {
  const { icon: Icon, look } = TONES[tone];
  return (
    <div role={live ? (tone === 'ostrzezenie' ? 'alert' : 'status') : undefined} className={`flex gap-3 rounded-pole px-4 py-3 text-[16px] leading-6 ${look}`}>
      <Icon size={20} className="mt-0.5 shrink-0" aria-hidden />
      <div>{title && <p className="font-semibold">{title}</p>}{children}</div>
    </div>
  );
}
