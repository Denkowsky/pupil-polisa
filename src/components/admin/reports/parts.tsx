'use client';
import { RefreshCw, TrendingDown, TrendingUp } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useTask } from '../panel-context';

export const formatNumber = (value: number): string => new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 1 }).format(value);
export const formatPercent = (share: number): string => new Intl.NumberFormat('pl-PL', { style: 'percent', maximumFractionDigits: 1 }).format(share);

/** Dane zależne od wybranych filtrów. Poprzedni wynik zostaje na ekranie do czasu odpowiedzi, a spóźnione odpowiedzi pomijamy. */
export function useReport<T>(load: () => Promise<T>, key: string) {
  const { busy, error, run } = useTask();
  const [data, setData] = useState<T | null>(null);
  const loader = useRef(load);
  loader.current = load;
  const last = useRef(0);
  const reload = useCallback(() => {
    const request = ++last.current;
    return run(async () => {
      const result = await loader.current();
      if (request === last.current) setData(result);
    });
  }, [run]);
  useEffect(() => void reload(), [reload, key]);
  return { data, busy, error, reload };
}

export function ReportCard({ title, note, children, className }: { title: string; note?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={`min-w-0 ${className ?? ''}`}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-[20px]! leading-[26px]!">{title}</h2>
        {note && <p className="drobny">{note}</p>}
      </div>
      {children}
    </Card>
  );
}

/** Zmiana względem poprzedniego okresu. Kierunek mówi ikona i słowo, nie sam kolor. */
export function Change({ value, current }: { value: number | null; current: number }) {
  if (value === null) return <span>{current > 0 ? 'nowe' : 'brak porównania'}</span>;
  if (value === 0) return <span>bez zmian</span>;
  const Icon = value > 0 ? TrendingUp : TrendingDown;
  return <span className="whitespace-nowrap"><Icon size={16} className="mr-1 inline align-[-3px]" aria-hidden /><span className="sr-only">{value > 0 ? 'wzrost o' : 'spadek o'} </span>{value > 0 ? '+' : '−'}{formatNumber(Math.abs(value))}%</span>;
}

export function Tile({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <Card className="p-5">
      <p className="text-[14px] leading-5 text-lupek">{label}</p>
      <p className="mt-1 font-display text-[32px] leading-9 font-extrabold" style={{ fontFeatureSettings: 'normal' }}>{value}</p>
      <div className="drobny mt-1">{children}</div>
    </Card>
  );
}

export const Refresh = ({ busy, onClick }: { busy: boolean; onClick: () => void }) => <Button variant="drugi" onClick={onClick} busy={busy} busyLabel="Wczytuję…"><RefreshCw size={18} aria-hidden />Odśwież</Button>;
export const Empty = ({ children }: { children: ReactNode }) => <p className="text-[16px] leading-6 text-lupek">{children}</p>;
