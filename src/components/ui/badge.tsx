import { Archive, Check, Clock, PenLine } from 'lucide-react';
import type { ReactNode } from 'react';

/** Etykieta nad nagłówkiem (rudy) albo neutralna odznaka (srebro). */
export function Badge({ tone = 'srebro', children }: { tone?: 'srebro' | 'rudy' | 'morela' | 'jasna'; children: ReactNode }) {
  const look = { srebro: 'bg-srebro text-szary', rudy: 'bg-rudy text-atrament', morela: 'bg-morela text-atrament', jasna: 'ciche text-szary' }[tone];
  return <span className={`inline-flex max-w-full shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[14px] leading-[22px] font-semibold ${look}`}>{children}</span>;
}

const STATUSES = {
  opublikowane: { icon: Check, label: 'Opublikowane', tone: 'srebro' },
  szkic: { icon: PenLine, label: 'Szkic', tone: 'jasna' },
  zaplanowane: { icon: Clock, label: 'Zaplanowane', tone: 'jasna' },
  wycofane: { icon: Archive, label: 'Wycofane', tone: 'jasna' },
  archiwum: { icon: Archive, label: 'Archiwum', tone: 'jasna' },
} as const;

/** Status rozróżnia ikona i słowo, nie sam kolor. */
export function StatusBadge({ status }: { status: keyof typeof STATUSES }) {
  const { icon: Icon, label, tone } = STATUSES[status];
  return <Badge tone={tone}><Icon size={16} aria-hidden />{label}</Badge>;
}
