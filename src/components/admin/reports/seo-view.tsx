'use client';
import { Check, DownloadCloud, RefreshCw, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChoicePills } from '@/components/ui/choice';
import { StackTable } from '@/components/ui/stack-table';
import { EmptyState, LoadingRows } from '@/components/ui/states';
import { formatDate } from '@/lib/format';
import { formatMoment } from '@/lib/offer-review';
import { SEO_RANGES, SOURCE_LABEL, type Mover, type QuickWin, type SearchRow, type SeoConfig, type SeoReport } from '@/lib/seo-report';
import type { SyncResult } from '@/server/search-sync';
import { api } from '../api';
import { TaskMessages, usePanel, useTask } from '../panel-context';
import { LineChart } from './line-chart';
import { Change, Empty, Refresh, ReportCard, Tile, formatNumber, formatPercent, useReport } from './parts';

const RUN = { running: 'w toku', ok: 'zakończona', error: 'błąd' };

function ConfigCard({ config }: { config: SeoConfig }) {
  const run = config.lastRun;
  return (
    <Card className="p-5 text-[16px] leading-6">
      <h2 className="flex items-center gap-2 text-[18px]! leading-6!">{config.configured ? <Check size={20} className="shrink-0" aria-hidden /> : <TriangleAlert size={20} className="shrink-0 text-czerwien" aria-hidden />}{SOURCE_LABEL[config.source]}</h2>
      {config.configured ? <p className="mt-2 break-words">Skonfigurowane: {config.site}</p> : <p className="mt-2">Brak konfiguracji. Dodaj w Vercelu zmienne: {config.missing.map((m, i) => <span key={m}>{i > 0 && ', '}<code className="text-[14px] break-all">{m}</code></span>)}.</p>}
      <p className="drobny mt-1">{run ? `Ostatnia synchronizacja: ${formatMoment(run.startedAt)}, ${RUN[run.status]}${run.status === 'ok' ? `, wierszy: ${formatNumber(run.rows)}` : ''}.` : 'Nie było jeszcze synchronizacji.'}</p>
      {run?.status === 'error' && run.error && <p className="mt-1 text-[14px] leading-5 font-semibold text-czerwien">{run.error}</p>}
    </Card>
  );
}

function pageName(key: string) {
  return <a className="link break-all" href={key} target="_blank" rel="noopener">{URL.canParse(key) ? decodeURI(new URL(key).pathname) : key}<span className="sr-only"> (nowa karta)</span></a>;
}

function Rows({ title, note, rows, label, page = false, empty }: { title: string; note?: string; rows: (SearchRow | QuickWin)[]; label: string; page?: boolean; empty: string }) {
  const win = rows.length > 0 && 'potential' in rows[0]!;
  return (
    <ReportCard title={title} {...(note && { note })}>
      {rows.length === 0 ? <Empty>{empty}</Empty> : (
        <StackTable
          caption={title}
          columns={[label, 'Kliknięcia', 'Wyświetlenia', 'CTR', 'Pozycja', ...(win ? ['Potencjał'] : [])]}
          rows={rows.map((r) => ({
            key: r.key,
            header: page && /^https?:/.test(r.key) ? pageName(r.key) : <span className="break-words">{r.key}</span>,
            cells: [formatNumber(r.clicks), formatNumber(r.impressions), formatPercent(r.ctr), r.position === null ? '–' : formatNumber(r.position), ...('potential' in r ? [`+${formatNumber(r.potential)}`] : [])],
          }))}
        />
      )}
    </ReportCard>
  );
}

function Movers({ title, rows, range }: { title: string; rows: Mover[]; range: number }) {
  return (
    <ReportCard title={title} note={`w porównaniu z poprzednimi ${range} dniami`}>
      {rows.length === 0 ? <Empty>Brak zmian do pokazania.</Empty> : (
        <ol>
          {rows.map((m) => (
            <li key={m.key} className="flex items-start justify-between gap-4 border-t border-linia py-3 text-[16px] leading-6 first:border-0 first:pt-0">
              <div className="min-w-0">{/^https?:/.test(m.key) ? pageName(m.key) : m.key}<p className="drobny">teraz {formatNumber(m.current)}, wcześniej {formatNumber(m.previous)}</p></div>
              <p className="shrink-0 font-semibold">{m.delta > 0 ? '+' : '−'}{formatNumber(Math.abs(m.delta))}</p>
            </li>
          ))}
        </ol>
      )}
    </ReportCard>
  );
}

const describe = (r: SyncResult): string =>
  `${SOURCE_LABEL[r.source]}: ${{ ok: `pobrano wierszy: ${formatNumber(r.rows)}`, error: r.message ?? 'błąd', skipped: 'pominięto, brak konfiguracji', busy: 'synchronizacja już trwa' }[r.status]}`;

export function SeoView() {
  const admin = usePanel().user?.role === 'admin';
  const [source, setSource] = useState('all');
  const [range, setRange] = useState('28');
  const { data, busy, error, reload } = useReport(() => api<SeoReport>('seo', undefined, `?zrodlo=${source}&zakres=${range}`), `${source} ${range}`);
  const sync = useTask();
  const [mode, setMode] = useState<'recent' | 'history' | null>(null);

  const start = async (wanted: 'recent' | 'history') => {
    setMode(wanted);
    let results: SyncResult[] = [];
    const ok = await sync.run(async () => void (results = (await api<{ results: SyncResult[] }>('seo', { mode: wanted })).results));
    setMode(null);
    if (!ok) return;
    await reload();
    sync.announce(results.map((r) => `${describe(r).replace(/\.$/, '')}.`).join(' '));
  };
  const ready = data?.config.some((c) => c.configured) ?? false;
  return (
    <div className="grid gap-5">
      <TaskMessages error={error || sync.error} success={sync.success} />
      {!data && busy && <LoadingRows rows={5} label="Wczytuję dane z wyszukiwarek" />}
      {data && (
        <>
          <div className="grid gap-5 md:grid-cols-2">{data.config.map((c) => <ConfigCard key={c.source} config={c} />)}</div>
          <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
            <ChoicePills legend="Źródło danych" name="zrodlo-seo" value={source} onChange={setSource} options={[{ value: 'all', label: 'Razem' }, { value: 'google', label: 'Google' }, { value: 'bing', label: 'Bing' }]} />
            <ChoicePills legend="Zakres dat" name="zakres-seo" value={range} onChange={setRange} options={SEO_RANGES.map((r) => ({ value: String(r), label: `${r} dni` }))} />
          </div>
          <div className="flex flex-wrap gap-2">
            {admin && <Button busy={mode === 'recent'} busyLabel="Synchronizuję…" aria-disabled={!ready || mode !== null || undefined} onClick={() => ready && !mode && void start('recent')}><RefreshCw size={18} aria-hidden />Synchronizuj teraz</Button>}
            {admin && <Button variant="drugi" busy={mode === 'history'} busyLabel="Pobieram historię…" aria-disabled={!ready || mode !== null || undefined} onClick={() => ready && !mode && void start('history')}><DownloadCloud size={18} aria-hidden />Pobierz historię z 90 dni</Button>}
            <Refresh busy={busy} onClick={() => void reload()} />
          </div>
          {mode && <p role="status" className="text-[16px] leading-6">To może potrwać do kilku minut.</p>}
          {!data.hasData ? (
            <EmptyState heading="h2" title="Nie ma jeszcze danych">{ready ? 'Wybierz „Pobierz historię z 90 dni”, żeby zapełnić raport.' : 'Dodaj brakujące zmienne w Vercelu, wdróż stronę ponownie i pobierz historię.'}</EmptyState>
          ) : (
            <div className="grid gap-5" aria-busy={busy}>
              <p className="drobny">Okres: od {formatDate(new Date(data.from))} do {formatDate(new Date(data.to))}. Google podaje dane po 2–3 dniach, a Bing liczy zapytania i podstrony w sumach tygodniowych.</p>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <Tile label="Kliknięcia" value={formatNumber(data.totals.clicks.current)}><Change value={data.totals.clicks.change} current={data.totals.clicks.current} />, wcześniej {formatNumber(data.totals.clicks.previous)}</Tile>
                <Tile label="Wyświetlenia" value={formatNumber(data.totals.impressions.current)}><Change value={data.totals.impressions.change} current={data.totals.impressions.current} />, wcześniej {formatNumber(data.totals.impressions.previous)}</Tile>
                <Tile label="CTR" value={formatPercent(data.totals.ctr)}>wcześniej {formatPercent(data.totals.previousCtr)}</Tile>
                <Tile label="Średnia pozycja" value={data.totals.position === null ? '–' : formatNumber(data.totals.position)}>wcześniej {data.totals.previousPosition === null ? '–' : formatNumber(data.totals.previousPosition)}, niższa jest lepsza</Tile>
              </div>
              <div className="grid items-start gap-5 xl:grid-cols-2">
                <ReportCard title="Kliknięcia dzień po dniu"><LineChart title={`Kliknięcia z wyszukiwarek, ${data.range} dni`} unit="kliknięć" current={data.daily.map((d) => ({ day: d.day, value: d.clicks }))} /></ReportCard>
                <ReportCard title="Wyświetlenia dzień po dniu"><LineChart title={`Wyświetlenia w wyszukiwarkach, ${data.range} dni`} unit="wyświetleń" current={data.daily.map((d) => ({ day: d.day, value: d.impressions }))} /></ReportCard>
              </div>
              <Rows title="Szybkie poprawki: zapytania" note="Pozycje 5–15, co najmniej 20 wyświetleń" rows={data.quickQueries} label="Zapytanie" empty="Brak zapytań na pozycjach 5–15 z wyraźnym potencjałem." />
              <Rows title="Szybkie poprawki: podstrony" note="Pozycje 5–15, co najmniej 20 wyświetleń" rows={data.quickPages} label="Podstrona" page empty="Brak podstron na pozycjach 5–15 z wyraźnym potencjałem." />
              <p className="drobny">Potencjał to szacunek: tyle dodatkowych kliknięć dałoby typowe 10% kliknięć dla trzeciej pozycji. Zacznij od tytułu i opisu strony.</p>
              <Rows title="Top zapytania" rows={data.topQueries} label="Zapytanie" empty="Brak zapytań w tym okresie." />
              <Rows title="Top podstrony" rows={data.topPages} label="Podstrona" page empty="Brak podstron w tym okresie." />
              <div className="grid items-start gap-5 xl:grid-cols-2">
                <Movers title="Największe wzrosty" rows={data.gains} range={data.range} />
                <Movers title="Największe spadki" rows={data.drops} range={data.range} />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
