import type { ReactNode } from 'react';

export function EmptyState({ title, children, action, heading: Heading = 'h3' }: { title: string; children: ReactNode; action?: ReactNode; heading?: 'h2' | 'h3' }) {
  return (
    <div className="ciche rounded-karta px-6 py-10 text-center">
      <Heading className="text-[20px]! leading-[26px]!">{title}</Heading>
      <p className="mx-auto mt-2 max-w-[480px] text-lupek">{children}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LoadingRows({ rows = 3, label }: { rows?: number; label: string }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <div className="grid gap-3" aria-hidden>{Array.from({ length: rows }, (_, i) => <div key={i} className="szkielet h-14" />)}</div>
    </div>
  );
}
