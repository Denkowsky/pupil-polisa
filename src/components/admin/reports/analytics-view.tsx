'use client';
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { ChoicePills } from '@/components/ui/choice';
import { Notice } from '@/components/ui/notice';
import { LoadingRows } from '@/components/ui/states';
import { ANALYTICS_RANGES, SOON_DAYS, type AnalyticsReport, type Deadline, type QuestionRow, type RankedRow } from '@/lib/analytics';
import { formatDate, plural } from '@/lib/format';
import { api } from '../api';
import { TaskMessages } from '../panel-context';
import { LineChart } from './line-chart';
import { Change, Empty, Refresh, ReportCard, Tile, formatNumber, useReport } from './parts';

function Ranked({ title, rows, range, empty }: { title: string; rows: RankedRow[]; range: number; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.current));
  return (
    <ReportCard title={title} note={`Przejścia, ostatnie ${range} dni`}>
      {rows.length === 0 ? <Empty>{empty}</Empty> : (
        <ol>
          {rows.map((r) => (
            <li key={r.key} className="border-t border-linia py-3 text-[16px] leading-6 first:border-0 first:pt-0">
              <div className="flex items-start justify-between gap-4">
                <p className="min-w-0 break-words">{r.href ? <a className="link" href={r.href} target="_blank">{r.label}<span className="sr-only"> (nowa karta)</span></a> : r.label}</p>
                <p className="shrink-0 font-semibold">{formatNumber(r.current)}</p>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-mgla" aria-hidden><div className="h-full rounded-full bg-szary" style={{ width: `${(r.current / max) * 100}%` }} /></div>
              <p className="drobny mt-1 flex flex-wrap justify-between gap-x-4"><span className="min-w-0 break-words">{r.detail}</span><span className="ml-auto"><Change value={r.change} current={r.current} />, wcześniej {formatNumber(r.previous)}</span></p>
            </li>
          ))}
        </ol>
      )}
    </ReportCard>
  );
}

function Questions({ title, note, rows, empty }: { title: string; note: string; rows: QuestionRow[]; empty: string }) {
  return (
    <ReportCard title={title} note={note}>
      {rows.length === 0 ? <Empty>{empty}</Empty> : (
        <ol>
          {rows.map((q) => (
            <li key={q.text} className="flex items-start justify-between gap-4 border-t border-linia py-3 text-[16px] leading-6 first:border-0 first:pt-0">
              <div className="min-w-0"><p className="break-words">{q.text}</p><p className="drobny">{q.topic}{q.offers > 0 && `, średnio ofert: ${formatNumber(q.offers)}`}</p></div>
              <p className="shrink-0 font-semibold">{q.count}<span aria-hidden>×</span><span className="sr-only"> {plural(q.count, ['raz', 'razy', 'razy'])}</span></p>
            </li>
          ))}
        </ol>
      )}
    </ReportCard>
  );
}

function Deadlines({ catalog }: { catalog: AnalyticsReport['catalog'] }) {
  const row = (d: Deadline) => (
    <li key={d.slug} className="flex items-start justify-between gap-4 border-t border-linia py-3 text-[16px] leading-6">
      <div className="min-w-0"><p className="break-words">{d.name}</p><p className="drobny">{d.insurer}, do {formatDate(new Date(d.validUntil))}</p></div>
      <p className="flex shrink-0 items-center gap-1.5 font-semibold">{d.daysLeft <= 0 ? <><TriangleAlert size={16} className="text-czerwien" aria-hidden />po terminie</> : `${d.daysLeft} ${plural(d.daysLeft, ['dzień', 'dni', 'dni'])}`}</p>
    </li>
  );
  return (
    <ReportCard title="Terminy ofert" note={`${catalog.active} aktywnych`}>
      {catalog.expired.length + catalog.expiring.length === 0 ? <Empty>Żadna opublikowana oferta nie jest po terminie ani nie traci ważności w ciągu {SOON_DAYS} dni.</Empty> : <ul>{[...catalog.expired, ...catalog.expiring].map(row)}</ul>}
      <h3 className="mt-6 text-[16px]! leading-6!">Aktywne oferty według kategorii</h3>
      <dl className="mt-1">{catalog.byCategory.map((c) => <div key={c.label} className="flex justify-between gap-4 border-t border-linia py-2 text-[16px] leading-6 first:border-0"><dt>{c.label}</dt><dd className="font-semibold">{c.count}</dd></div>)}</dl>
      <p className="drobny mt-3">Szkice: {catalog.byStatus.draft}. Wycofane: {catalog.byStatus.archived}.</p>
    </ReportCard>
  );
}

export function AnalyticsView() {
  const [range, setRange] = useState('30');
  const { data, busy, error, reload } = useReport(() => api<AnalyticsReport>('analytics', undefined, `?zakres=${range}`), range);
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <ChoicePills legend="Zakres dat" name="zakres-analityki" value={range} onChange={setRange} options={ANALYTICS_RANGES.map((r) => ({ value: String(r), label: `${r} dni` }))} />
        <Refresh busy={busy} onClick={() => void reload()} />
      </div>
      <TaskMessages error={error} />
      {!data && busy && <LoadingRows rows={5} label="Wczytuję statystyki" />}
      {data && (
        <div className="grid gap-5" aria-busy={busy}>
          <p className="drobny" role="status">{busy ? 'Wczytuję dane…' : `Ostatnie ${data.range} dni w porównaniu z poprzednimi ${data.range} dniami. Zapisujemy ofertę, miejsce, stronę i czas przejścia. Bez adresu IP, plików cookie i danych osobowych.`}</p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <Tile label="Przejścia do ofert" value={formatNumber(data.clicks.total.current)}><Change value={data.clicks.total.change} current={data.clicks.total.current} />, wcześniej {formatNumber(data.clicks.total.previous)}</Tile>
            <Tile label="Pytania do AI Doradcy" value={formatNumber(data.advisor.questions.current)}><Change value={data.advisor.questions.change} current={data.advisor.questions.current} />, bez ofert: {formatNumber(data.advisor.withoutOffers.current)}</Tile>
            <Tile label="Nowe alerty" value="–">Alerty e-mail nie są jeszcze włączone.</Tile>
            <Tile label="Aktywne oferty" value={formatNumber(data.catalog.active)}>{data.catalog.expiring.length} traci ważność w {SOON_DAYS} dni, {data.catalog.expired.length} po terminie</Tile>
          </div>
          <ReportCard title="Przejścia do ofert dzień po dniu" note="Czas polski">
            <LineChart title={`Przejścia do ofert, ostatnie ${data.range} dni`} unit="przejść" current={data.clicks.daily} previous={data.clicks.previousDaily} />
          </ReportCard>
          <div className="grid items-start gap-5 xl:grid-cols-2">
            <Ranked title="Oferty" rows={data.clicks.byOffer} range={data.range} empty="Brak przejść w tym okresie." />
            <Ranked title="Ubezpieczyciele" rows={data.clicks.byInsurer} range={data.range} empty="Brak przejść w tym okresie." />
            <Ranked title="Kategorie" rows={data.clicks.byCategory} range={data.range} empty="Brak przejść w tym okresie." />
            <Ranked title="Miejsce na stronie" rows={data.clicks.byPlacement} range={data.range} empty="Brak przejść w tym okresie." />
            <Ranked title="Wpisy z Poradnika" rows={data.clicks.byPost} range={data.range} empty="Brak przejść z wpisów w tym okresie." />
            <Ranked title="Strony źródłowe" rows={data.clicks.bySource} range={data.range} empty="Brak przejść w tym okresie." />
          </div>
          <p className="drobny">Stronę źródłową zna {data.clicks.sourceShare}% przejść z tego okresu. Przejście do ubezpieczyciela nie oznacza zawartej umowy.</p>
          {!data.advisor.configured && <Notice title="AI Doradca jest wyłączony">Aby go włączyć, dodaj w Vercelu zmienną ANTHROPIC_API_KEY i wdróż stronę ponownie. Do tego czasu przycisk Doradcy nie pojawia się na stronie.</Notice>}
          <div className="grid items-start gap-5 xl:grid-cols-2">
            <Questions title="AI Doradca: najczęstsze pytania" note={`Pytań: ${data.advisor.questions.current}`} rows={data.advisor.top} empty="Brak pytań w tym okresie." />
            <Questions title="AI Doradca: pytania bez żadnej oferty" note="Luki w katalogu albo tematy na wpis" rows={data.advisor.missing} empty={data.advisor.questions.current > 0 ? 'Każde pytanie w tym okresie dostało co najmniej jedną ofertę.' : 'Brak pytań w tym okresie.'} />
            <Deadlines catalog={data.catalog} />
          </div>
        </div>
      )}
    </div>
  );
}
