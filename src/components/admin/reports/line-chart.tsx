'use client';
import { useId, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { StackTable } from '@/components/ui/stack-table';
import type { DayValue } from '@/lib/analytics';

const HEIGHT = 220;
const PAD = { top: 12, right: 10, bottom: 28, left: 44 };
const number = new Intl.NumberFormat('pl-PL');
const short = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'numeric', timeZone: 'UTC' });
const long = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const date = (day: string) => new Date(`${day}T00:00:00Z`);

/** Górna granica osi: okrągła liczba, z której wychodzą równe podziałki. */
export function niceMax(value: number): number {
  if (value <= 4) return 4;
  const unit = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 4, 5, 8, 10].map((m) => m * unit).find((m) => m >= value && m % 4 === 0) ?? Math.ceil(value / (4 * unit)) * 4 * unit;
}

interface Props { title: string; unit: string; current: DayValue[]; previous?: DayValue[] }

export function LineChart({ title, unit, current, previous }: Props) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const max = niceMax(Math.max(...current.map((d) => d.value), ...(previous ?? []).map((d) => d.value), 0));
  const plot = { w: Math.max(0, width - PAD.left - PAD.right), h: HEIGHT - PAD.top - PAD.bottom };
  const x = (i: number) => PAD.left + (current.length === 1 ? plot.w / 2 : (i / (current.length - 1)) * plot.w);
  const y = (value: number) => PAD.top + plot.h - (value / max) * plot.h;
  const line = (points: DayValue[]) => points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join('');
  // Tyle dat, ile się zmieści bez nachodzenia: zawsze pierwsza i ostatnia.
  const labels = Math.min(current.length, Math.max(2, Math.floor(plot.w / 90)));
  const ticks = [...new Set(Array.from({ length: labels }, (_, i) => Math.round((i * (current.length - 1)) / (labels - 1))))];
  const point = (event: PointerEvent<SVGSVGElement>) => {
    const at = event.clientX - event.currentTarget.getBoundingClientRect().left - PAD.left;
    setActive(Math.min(current.length - 1, Math.max(0, Math.round((at / Math.max(1, plot.w)) * (current.length - 1)))));
  };
  const total = (points: DayValue[]) => number.format(points.reduce((n, p) => n + p.value, 0));
  const hovered = active === null ? null : current[active];
  return (
    <figure>
      <figcaption className="sr-only">{title}</figcaption>
      {previous && (
        <ul className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-[14px] leading-5" aria-hidden>
          <li className="flex items-center gap-2"><span className="h-0.5 w-5 bg-szary" />Ten okres</li>
          <li className="flex items-center gap-2"><span className="h-0 w-5 border-t-2 border-dashed border-ramka" />Poprzedni okres</li>
        </ul>
      )}
      <div ref={box} className="relative" style={{ height: HEIGHT }}>
        {width > 0 && (
          <svg width={width} height={HEIGHT} role="img" aria-label={`${title}. Razem: ${total(current)} ${unit}${previous ? `, wcześniej ${total(previous)}` : ''}. Dane z wykresu są w tabeli poniżej.`} className="block touch-pan-y" onPointerMove={point} onPointerDown={point} onPointerLeave={() => setActive(null)}>
            {[0, 1, 2, 3, 4].map((i) => {
              const value = (max / 4) * i;
              return (
                <g key={i}>
                  <line x1={PAD.left} x2={width - PAD.right} y1={y(value)} y2={y(value)} className="stroke-linia" strokeWidth={1} />
                  <text x={PAD.left - 8} y={y(value) + 4} textAnchor="end" className="fill-lupek text-[12px]">{number.format(value)}</text>
                </g>
              );
            })}
            {ticks.map((i) => <text key={i} x={x(i)} y={HEIGHT - 8} textAnchor={i === 0 ? 'start' : i === current.length - 1 ? 'end' : 'middle'} className="fill-lupek text-[12px]">{short.format(date(current[i]!.day))}</text>)}
            {hovered && <line x1={x(active!)} x2={x(active!)} y1={PAD.top} y2={PAD.top + plot.h} className="stroke-ramka" strokeWidth={1} />}
            {previous && <path d={line(previous)} fill="none" className="stroke-ramka" strokeWidth={2} strokeDasharray="5 5" strokeLinejoin="round" />}
            <path d={line(current)} fill="none" className="stroke-szary" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {hovered && <circle cx={x(active!)} cy={y(hovered.value)} r={5} className="fill-szary stroke-white" strokeWidth={2} />}
          </svg>
        )}
        {hovered && (
          <div className="pointer-events-none absolute top-0 rounded-pole border border-ramka bg-white px-3 py-2 text-[14px] leading-5 whitespace-nowrap" style={x(active!) > width / 2 ? { right: width - x(active!) + 12 } : { left: x(active!) + 12 }}>
            <p className="font-semibold">{number.format(hovered.value)} {unit}</p>
            <p className="text-lupek">{long.format(date(hovered.day))}</p>
            {previous?.[active!] && <p className="text-lupek">{long.format(date(previous[active!]!.day))}: {number.format(previous[active!]!.value)}</p>}
          </div>
        )}
      </div>
      <details className="mt-2">
        <summary className="inline-flex min-h-11 items-center text-[14px] leading-5 underline underline-offset-[3px]" id={id}>Pokaż dane w tabeli</summary>
        <div className="max-h-80 overflow-y-auto" tabIndex={0} role="region" aria-labelledby={id}>
          <StackTable
            caption={title}
            columns={['Dzień', 'Ten okres', ...(previous ? ['Poprzedni okres'] : [])]}
            rows={current.map((d, i) => ({ key: d.day, header: long.format(date(d.day)), cells: [number.format(d.value), ...(previous ? [number.format(previous[i]?.value ?? 0)] : [])] }))}
          />
        </div>
      </details>
    </figure>
  );
}
