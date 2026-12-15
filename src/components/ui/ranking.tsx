import type { ReactNode } from 'react';

export function RankNumber({ children }: { children: number }) {
  return (
    <span className="grid size-9 shrink-0 place-content-center rounded-numer bg-srebro font-display text-[16px] leading-none font-bold text-szary">
      <span className="sr-only">Miejsce </span>{children}
    </span>
  );
}

/** Pasek jest ozdobą: wartość stoi obok w tekście. */
export function ScoreBar({ value, max = 100 }: { value: number; max?: number }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-linia" aria-hidden>
      <div className="h-full rounded-full bg-szary" style={{ width: `${Math.min(100, Math.max(0, (value / max) * 100))}%` }} />
    </div>
  );
}

const pln = new Intl.NumberFormat('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Brak ceny mówimy wprost, zamiast pokazywać zero. */
export function Price({ value, period = 'miesięcznie', from = false, note, className = 'text-right' }: { value?: number | undefined; period?: string; from?: boolean; note?: string | undefined; className?: string }) {
  if (value === undefined) return <p className={`drobny ${className}`}>Cena po wycenie<br />u ubezpieczyciela</p>;
  return (
    <p className={className}>
      <span className="cena block">{from && <span className="font-sans text-[14px] font-normal">od </span>}{pln.format(value)}&nbsp;zł</span>
      <span className="drobny">{period}{note && <><br />{note}</>}</span>
    </p>
  );
}

interface Row { position: number; name: ReactNode; score?: number; price?: number | undefined; action?: ReactNode }

export function RankingRow({ position, name, score, price, action }: Row) {
  return (
    <li className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3.5 gap-y-3 border-b border-linia py-4 last:border-0">
      <RankNumber>{position}</RankNumber>
      <div className="min-w-0">
        <p className="text-[16px] leading-6 font-semibold">{name}</p>
        {score !== undefined && (
          <>
            <p className="drobny mb-1.5">Ocena zakresu {score}/100</p>
            <ScoreBar value={score} />
          </>
        )}
      </div>
      <Price value={price} />
      {action && <div className="col-span-3 sm:col-start-2">{action}</div>}
    </li>
  );
}
