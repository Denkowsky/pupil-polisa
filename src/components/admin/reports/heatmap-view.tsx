'use client';
import { TriangleAlert } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChoicePills } from '@/components/ui/choice';
import { TextField } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { LoadingRows } from '@/components/ui/states';
import { COLORS } from '@/config/colors';
import { plural } from '@/lib/format';
import { HEATMAP_RANGES, VIEWPORT_LABEL, VIEWPORT_WIDTH, type ElementRow, type HeatmapPage, type HeatmapReport, type Viewport } from '@/lib/heatmap';
import { normalizeForSearch } from '@/lib/search';
import { api } from '../api';
import { TaskMessages } from '../panel-context';
import { Empty, Refresh, ReportCard, formatNumber, useReport } from './parts';

const MAX_HEIGHT = 16_000;
type Mode = 'clicks' | 'scroll';
const rgba = (hex: string, alpha: number) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},${alpha})`;

/** Im więcej kliknięć w jednym miejscu, tym pełniejszy rudy. Strona pod spodem jest rozjaśniona, żeby plamy było widać. */
function drawClicks(context: CanvasRenderingContext2D, report: HeatmapReport, width: number, height: number, viewport: Viewport) {
  context.fillStyle = rgba('#ffffff', 0.45);
  context.fillRect(0, 0, width, height);
  const max = Math.max(1, ...report.points.map((p) => p.count));
  const radius = viewport === 'mobile' ? 22 : 30;
  for (const p of report.points) {
    const [x, y] = [(p.x / 100) * width, (p.y / 100) * height];
    const strength = 0.45 + 0.5 * (p.count / max);
    const glow = context.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, rgba(COLORS['rudy-active'].hex, strength));
    glow.addColorStop(0.45, rgba(COLORS.rudy.hex, strength * 0.7));
    glow.addColorStop(1, rgba(COLORS.rudy.hex, 0));
    context.fillStyle = glow;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
}

function drawScroll(context: CanvasRenderingContext2D, report: HeatmapReport, width: number, height: number, viewport: Viewport) {
  const size = viewport === 'mobile' ? 14 : 20;
  for (const r of report.reached) {
    const bottom = (r.threshold / 100) * height;
    // Ciemniejszy pas: dociera tu mniej osób.
    context.fillStyle = rgba(COLORS.szary.hex, 0.55 * (1 - r.percent / 100));
    context.fillRect(0, bottom - height / 4, width, height / 4);
    const y = Math.min(height - 2, bottom);
    context.strokeStyle = COLORS.atrament.hex;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
    const text = `${r.threshold}% strony: dociera ${r.percent}% odsłon (${formatNumber(r.count)} z ${formatNumber(report.views)})`;
    context.font = `600 ${size}px 'Inter Variable', sans-serif`;
    context.fillStyle = COLORS.atrament.hex;
    context.fillRect(8, y - size - 20, context.measureText(text).width + 20, size + 14);
    context.fillStyle = '#ffffff';
    context.fillText(text, 18, y - 13);
  }
}

function Preview({ path, viewport, mode, report }: { path: string; viewport: Viewport; mode: Mode; report: HeatmapReport | null }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  const [height, setHeight] = useState(1600);
  const [blocked, setBlocked] = useState(false);
  const width = VIEWPORT_WIDTH[viewport];
  const scale = Math.min(1, room / width);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setRoom(entry!.contentRect.width));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);
  const measure = useCallback(() => {
    try {
      const root = frame.current?.contentDocument?.documentElement;
      if (!root) throw new Error();
      // Wysokość treści, nie ramki: inaczej raz powiększona ramka już by się nie zmniejszyła.
      setHeight(Math.min(MAX_HEIGHT, Math.max(600, root.getElementsByTagName('body')[0]?.scrollHeight ?? 600)));
      setBlocked(false);
    } catch {
      setBlocked(true);
    }
  }, []);
  // Obrazy i kroje pisma doczytują się po załadowaniu strony, więc wysokość sprawdzamy jeszcze dwa razy.
  const timers = useRef<number[]>([]);
  const onLoad = () => {
    measure();
    timers.current.forEach(clearTimeout);
    timers.current = [1200, 3500].map((ms) => window.setTimeout(measure, ms));
  };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    context.clearRect(0, 0, width, height);
    if (report) (mode === 'clicks' ? drawClicks : drawScroll)(context, report, width, height, viewport);
  }, [report, mode, width, height, viewport]);

  return (
    <>
      {blocked && <div className="mb-3"><Notice tone="ostrzezenie" live>Przeglądarka nie pokazuje podglądu strony. Listy poniżej działają bez niego.</Notice></div>}
      <div ref={box} className="max-h-[720px] overflow-x-hidden overflow-y-auto rounded-pole border border-linia bg-mgla" tabIndex={0} role="region" aria-label="Podgląd strony z nałożonymi kliknięciami. Dokładne liczby są na listach poniżej.">
        <div className="mx-auto overflow-hidden" style={{ width: width * scale, height: height * scale }}>
          <div className="relative origin-top-left" style={{ width, height, transform: `scale(${scale})` }} inert>
            {room > 0 && <iframe key={`${path} ${viewport}`} ref={frame} src={path} title={`Podgląd strony ${path}`} width={width} height={height} onLoad={onLoad} className="pointer-events-none block border-0" tabIndex={-1} />}
            <canvas ref={canvas} width={width} height={height} className="absolute inset-0" aria-hidden />
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[14px] leading-5 text-lupek">
        {mode === 'clicks' ? (
          <span className="flex items-center gap-2">mniej kliknięć<span className="h-3 w-24 rounded-full" style={{ background: `linear-gradient(to right, ${rgba(COLORS.rudy.hex, 0.2)}, ${COLORS['rudy-active'].hex})` }} aria-hidden />więcej</span>
        ) : (
          <span className="flex items-center gap-2">dociera więcej osób<span className="h-3 w-24 rounded-full border border-linia" style={{ background: `linear-gradient(to right, transparent, ${rgba(COLORS.szary.hex, 0.55)})` }} aria-hidden />mniej</span>
        )}
      </div>
      <p className="drobny mt-2">Położenie liczymy w procentach całej strony. Gdy treść się zmieniła albo ekran miał inną szerokość, punkty mogą być lekko przesunięte.</p>
    </>
  );
}

function Elements({ title, note, rows, empty, detail }: { title: string; note?: string; rows: ElementRow[]; empty: string; detail: (row: ElementRow) => string }) {
  return (
    <ReportCard title={title} {...(note && { note })}>
      {rows.length === 0 ? <Empty>{empty}</Empty> : (
        <ol>
          {rows.map((r) => (
            <li key={`${r.element} ${r.interactive}`} className="flex items-start justify-between gap-4 border-t border-linia py-2.5 text-[16px] leading-6 first:border-0 first:pt-0">
              <div className="min-w-0"><p className="break-words">{r.element}</p><p className="drobny flex items-center gap-1">{r.rage > 0 && <TriangleAlert size={14} className="text-czerwien" aria-hidden />}{detail(r)}</p></div>
              <p className="shrink-0 font-semibold">{formatNumber(r.clicks)}</p>
            </li>
          ))}
        </ol>
      )}
    </ReportCard>
  );
}

const clicksText = (n: number) => `${formatNumber(n)} ${plural(n, ['kliknięcie', 'kliknięcia', 'kliknięć'])}`;

export function HeatmapView() {
  const [range, setRange] = useState('30');
  const [viewport, setViewport] = useState<Viewport>('desktop');
  const [mode, setMode] = useState<Mode>('clicks');
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState<string | null>(null);
  const pages = useReport(async () => (await api<{ pages: HeatmapPage[] }>('heatmap', undefined, `?zakres=${range}&urzadzenie=${viewport}`)).pages, `${range} ${viewport}`);
  const path = chosen ?? pages.data?.[0]?.path ?? '/';
  const report = useReport(() => api<HeatmapReport>('heatmap', undefined, `?zakres=${range}&urzadzenie=${viewport}&strona=${encodeURIComponent(path)}`), `${range} ${viewport} ${path}`);
  const found = useMemo(() => {
    const words = normalizeForSearch(search).split(' ');
    return (pages.data ?? []).filter((p) => words.every((w) => normalizeForSearch(`${p.title} ${p.path}`).includes(w)));
  }, [pages.data, search]);
  const data = report.data?.path === path ? report.data : null;
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
        <ChoicePills legend="Zakres dat" name="zakres-heatmapy" value={range} onChange={setRange} options={HEATMAP_RANGES.map((r) => ({ value: String(r), label: `${r} dni` }))} />
        <ChoicePills legend="Urządzenie" name="urzadzenie" value={viewport} onChange={(v) => setViewport(v as Viewport)} options={(['desktop', 'mobile'] as const).map((v) => ({ value: v, label: VIEWPORT_LABEL[v] }))} />
        <ChoicePills legend="Widok" name="widok-heatmapy" value={mode} onChange={(v) => setMode(v as Mode)} options={[{ value: 'clicks', label: 'Mapa kliknięć' }, { value: 'scroll', label: 'Głębokość przewinięcia' }]} />
        <Refresh busy={pages.busy || report.busy} onClick={() => { void pages.reload(); void report.reload(); }} />
      </div>
      <p className="drobny">Zbieramy tylko po zgodzie osoby odwiedzającej. Bez adresu IP, bez identyfikatorów i bez treści pól. Dane kasujemy po 60 dniach.</p>
      <TaskMessages error={pages.error || report.error} />
      {!pages.data && pages.busy && <LoadingRows rows={5} label="Wczytuję listę stron" />}
      {pages.data && (
        <>
          <ReportCard title="Podstrona" note={`Znaleziono: ${found.length}`}>
            <TextField label="Szukaj po tytule albo adresie" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="np. mops albo /blog/" autoComplete="off" />
            <ul className="mt-3 max-h-64 overflow-y-auto" aria-label="Podstrony">
              {found.map((p) => (
                <li key={p.path}>
                  <button type="button" className="wybor-sekcji" aria-current={p.path === path ? 'true' : undefined} onClick={() => setChosen(p.path)}>
                    <span className="flex justify-between gap-4"><span className="min-w-0 break-words">{p.title}</span><span className="shrink-0">{formatNumber(p.clicks)}<span className="sr-only"> {plural(p.clicks, ['kliknięcie', 'kliknięcia', 'kliknięć'])}</span></span></span>
                    <span className="drobny font-normal break-all">{p.path}</span>
                  </button>
                </li>
              ))}
            </ul>
            {found.length === 0 && <Empty>Nie ma takiej podstrony. Zmień wyszukiwanie.</Empty>}
          </ReportCard>
          <ReportCard title={pages.data.find((p) => p.path === path)?.title ?? path} note={`Szerokość ${VIEWPORT_WIDTH[viewport]} px`}>
            <p role="status" className="mb-3 text-[16px] leading-6">{data ? `${clicksText(data.clicks)}, ${formatNumber(data.views)} ${plural(data.views, ['odsłona', 'odsłony', 'odsłon'])} z pomiarem.` : 'Wczytuję dane…'}</p>
            <Preview path={path} viewport={viewport} mode={mode} report={data} />
          </ReportCard>
          {data && (
            <div className="grid items-start gap-5 xl:grid-cols-2">
              <Elements title="Najczęściej klikane" note="15 pierwszych elementów" rows={data.top} empty="Brak kliknięć w tym okresie." detail={(r) => `${r.interactive ? 'klikalny' : 'nieklikalny'}${r.rage > 0 ? `, wściekłe: ${r.rage}` : ''}`} />
              <Elements title="Martwe i wściekłe kliknięcia" note="Miejsca, które nic nie robią, i szybkie serie" rows={data.problems} empty="Brak takich kliknięć w tym okresie." detail={(r) => [!r.interactive && 'martwe', r.rage > 0 && `wściekłe: ${r.rage}`].filter(Boolean).join(', ')} />
              <ReportCard title="Do którego miejsca docierają" note={`${formatNumber(data.views)} ${plural(data.views, ['odsłona', 'odsłony', 'odsłon'])}`}>
                {data.views === 0 ? <Empty>Brak pomiarów przewinięcia w tym okresie.</Empty> : (
                  <dl>{data.reached.map((r) => <div key={r.threshold} className="flex justify-between gap-4 border-t border-linia py-2.5 text-[16px] leading-6 first:border-0 first:pt-0"><dt>{r.threshold}% wysokości strony</dt><dd><span className="font-semibold">{r.percent}%</span> <span className="drobny">({formatNumber(r.count)})</span></dd></div>)}</dl>
                )}
              </ReportCard>
            </div>
          )}
        </>
      )}
    </div>
  );
}
