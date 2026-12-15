'use client';
import { Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/choice';
import { TextAreaField } from '@/components/ui/field';
import { EmptyState } from '@/components/ui/states';
import { FEED_LIMIT_BYTES, FEED_LIMIT_RECORDS, MAX_AGE_HOURS, PREVIEW_MINUTES, countPlan, sampleFeed, type ImportEntry, type ImportPreview, type ImportRun, type ImportStatus } from '@/lib/offer-feed';
import { diffTerms, formatMoment, offerRows } from '@/lib/offer-review';
import { api } from '../api';
import { Changes, Rows } from '../offers/offer-dialogs';
import { TaskMessages, useTask } from '../panel-context';

const STATUS: Record<ImportStatus, string> = { preview: 'Czeka na zapis', applied: 'Zapisany', rejected: 'Odrzucony', expired: 'Podgląd wygasł' };
const ACTION: Record<ImportEntry['action'], string> = { new: 'Nowa', update: 'Zmiana', unchanged: 'Bez zmian' };

export function Counts({ items }: { items: [label: string, value: number][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-[repeat(auto-fit,minmax(120px,1fr))]">
      {items.map(([label, value]) => <div key={label}><dt className="text-[14px] leading-5 text-lupek">{label}</dt><dd className="cena">{value}</dd></div>)}
    </dl>
  );
}

function Entry({ entry }: { entry: ImportEntry }) {
  const changes = entry.previous ? diffTerms(entry.previous, entry) : [];
  return (
    <li className="border-t border-linia py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0"><h4 className="text-[16px] leading-6 font-semibold break-words">{entry.input.productName}</h4><p className="drobny break-words">{entry.input.insurerName}, {entry.externalId}</p></div>
        <Badge tone={entry.action === 'unchanged' ? 'jasna' : 'srebro'}>{ACTION[entry.action]}</Badge>
      </div>
      {entry.action === 'update' && <details><summary className="inline-flex min-h-11 items-center text-[16px] text-szary underline underline-offset-[3px]">{changes.length > 0 ? `Było i jest: ${changes.length}` : 'Było i jest'}<span className="sr-only">, {entry.input.productName}</span></summary>{changes.length > 0 ? <Changes changes={changes} /> : <p className="drobny">Zmieniły się tylko szczegóły, których lista warunków nie pokazuje.</p>}</details>}
      {entry.action === 'new' && <details><summary className="inline-flex min-h-11 items-center text-[16px] text-szary underline underline-offset-[3px]">Wszystkie warunki<span className="sr-only">, {entry.input.productName}</span></summary><Rows rows={offerRows('nowa', entry.input, entry.validUntil)} /></details>}
    </li>
  );
}

export function ImportPanel({ runs, onChange }: { runs: ImportRun[]; onChange: () => Promise<boolean> }) {
  const { busy, error, success, run, announce } = useTask();
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [skip, setSkip] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = preview?.id;

  useEffect(() => {
    if (shown) heading.current?.focus();
  }, [shown]);

  const load = (value: string, name: string) => {
    setText(value);
    setFileName(name);
    setPreview(null);
    setSkip(false);
  };
  const choose = (chosen: File) =>
    run(async () => {
      if (chosen.size > FEED_LIMIT_BYTES) throw new Error('Plik jest większy niż 256 KB. Podziel oferty na kilka plików.');
      load(await chosen.text(), chosen.name);
    });
  const check = () =>
    run(async () => {
      if (!text.trim()) throw new Error('Wybierz plik albo wklej dane.');
      if (new Blob([text]).size > FEED_LIMIT_BYTES) throw new Error('Paczka jest większa niż 256 KB. Podziel oferty na kilka paczek.');
      let feed: unknown;
      try {
        feed = JSON.parse(text);
      } catch {
        throw new Error('To nie jest poprawny plik JSON. Sprawdź przecinki, cudzysłowy i nawiasy.');
      }
      setSkip(false);
      setPreview((await api<{ preview: ImportPreview }>('imports', { action: 'preview', feed })).preview);
      await onChange();
    });
  const apply = async (current: ImportPreview) => {
    let saved = 0;
    const ok = await run(async () => {
      const { preview: done } = await api<{ preview: ImportPreview }>('imports', { action: 'apply', id: current.id, skipErrors: skip });
      setPreview(done);
      await onChange();
      saved = (done.result?.created ?? 0) + (done.result?.updated ?? 0);
    });
    if (ok) announce(saved > 0 ? `Zapisano szkice: ${saved}. Opublikujesz je w zakładce Oferty.` : 'Potwierdzono: dane się nie zmieniły.');
  };
  const reopen = (id: string) =>
    run(async () => {
      setSkip(false);
      setPreview((await api<{ preview: ImportPreview }>('imports', undefined, `?id=${id}`)).preview);
      // Ten sam podgląd może być już otwarty: wtedy efekt się nie uruchomi.
      heading.current?.focus();
    });

  const counts = preview && (preview.result ?? countPlan(preview.plan));
  const toSave = preview ? countPlan(preview.plan).created + countPlan(preview.plan).updated : 0;
  const ready = preview?.status === 'preview';
  const blocked = ready && preview.plan.errors.length > 0 && !skip;

  return (
    <>
      <Card>
        <h2 className="text-[20px]! leading-[26px]!">Import z pliku JSON</h2>
        <p className="mt-1 text-[16px] leading-6">Najpierw zobaczysz, co się zmieni. Zapis tworzy szkice, a strona pokazuje dotychczasowe warunki do czasu publikacji.</p>
        <p className="drobny mt-1">Do {FEED_LIMIT_RECORDS} ofert i 256 KB w paczce. Dane nie mogą być starsze niż {MAX_AGE_HOURS} godziny.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { const chosen = e.target.files?.[0]; e.target.value = ''; if (chosen) void choose(chosen); }} />
          <Button variant="drugi" onClick={() => file.current?.click()}><Upload size={18} aria-hidden />Wybierz plik JSON</Button>
          <Button variant="tekst" onClick={() => load(JSON.stringify(sampleFeed(), null, 2), 'przykład')}>Wczytaj przykład</Button>
          <Button variant="tekst" onClick={() => load(JSON.stringify(sampleFeed(new Date(), true), null, 2), 'przykład z błędem')}>Przykład z błędem</Button>
        </div>
        <p role="status" className="mt-3 text-[16px] leading-6 break-words">{fileName ? `Wczytano: ${fileName}.` : 'Nie wybrano jeszcze pliku.'}</p>
        <details>
          <summary className="inline-flex min-h-11 items-center text-[16px] text-szary underline underline-offset-[3px]">Pokaż i edytuj dane</summary>
          <TextAreaField label="Dane JSON" name="dane" rows={14} spellCheck={false} autoComplete="off" value={text} onChange={(e) => { setText(e.target.value); setPreview(null); }} />
        </details>
        <div className="mt-4 grid justify-items-start gap-4"><Button variant="drugi" busy={busy && !preview} busyLabel="Sprawdzam…" onClick={() => void check()}>Sprawdź paczkę</Button></div>
        {(error || success) && <div className="mt-4"><TaskMessages error={error} success={success} /></div>}
      </Card>

      {preview && counts && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 ref={heading} tabIndex={-1} className="text-[20px]! leading-[26px]! outline-none">Wynik sprawdzenia</h2>
            <Badge tone={preview.status === 'applied' ? 'srebro' : 'jasna'}>{STATUS[preview.status]}</Badge>
          </div>
          <p className="drobny mt-1 mb-4">{formatMoment(preview.startedAt)}.{ready && ` Podgląd jest ważny ${PREVIEW_MINUTES} minut.`}</p>
          <Counts items={[['Nowe', counts.created], ['Zmiany', counts.updated], ['Bez zmian', counts.unchanged], ['Odrzucone', counts.rejected]]} />
          {preview.plan.errors.length > 0 && (
            <section className="mt-5" aria-labelledby="bledne-rekordy">
              <h3 id="bledne-rekordy">Błędne rekordy</h3>
              <ul className="mt-2">
                {preview.plan.errors.map((e) => (
                  <li key={e.index} className="border-t border-linia py-3 text-[16px] leading-6"><p className="font-semibold break-words">Rekord {e.index}: {e.externalId}</p><ul className="list-disc pl-5">{e.messages.map((m) => <li key={m} className="break-words">{m}</li>)}</ul></li>
                ))}
              </ul>
            </section>
          )}
          {preview.plan.entries.length > 0 && (
            <section className="mt-5" aria-labelledby="oferty-paczki"><h3 id="oferty-paczki" className="mb-2">Oferty z paczki</h3><ul>{preview.plan.entries.map((e) => <Entry key={e.externalId} entry={e} />)}</ul></section>
          )}
          {ready && (
            <div className="mt-5 grid justify-items-start gap-3 border-t border-linia pt-5">
              {preview.plan.errors.length > 0 && <Checkbox checked={skip} onChange={(e) => setSkip(e.target.checked)}>Pomiń błędne rekordy i zapisz pozostałe</Checkbox>}
              <Button busy={busy} busyLabel="Zapisuję…" aria-disabled={blocked || undefined} onClick={() => !blocked && void apply(preview)}>{toSave > 0 ? `Zapisz szkice: ${toSave}` : 'Potwierdź brak zmian'}</Button>
            </div>
          )}
          {preview.status === 'expired' && <p className="mt-5 text-[16px] leading-6">Ten podgląd wygasł. Sprawdź paczkę jeszcze raz, żeby ją zapisać.</p>}
          {preview.status === 'rejected' && <p className="mt-5 text-[16px] leading-6">Żadna oferta nie nadaje się do zapisu. Popraw dane i sprawdź paczkę jeszcze raz.</p>}
        </Card>
      )}

      <Card>
        <h2 className="mb-3 text-[20px]! leading-[26px]!">Ostatnie importy</h2>
        {runs.length === 0 ? (
          <EmptyState title="Nie ma jeszcze importów">Po sprawdzeniu pierwszej paczki zobaczysz ją tutaj.</EmptyState>
        ) : (
          <ul>
            {runs.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t border-linia py-3">
                <div className="min-w-0 text-[16px] leading-6"><p className="font-semibold">{formatMoment(r.startedAt)}: {STATUS[r.status].toLowerCase()}</p><p className="drobny">{r.author ?? 'System'}. Nowe {r.counts.created}, zmiany {r.counts.updated}, bez zmian {r.counts.unchanged}, odrzucone {r.counts.rejected}.</p></div>
                <Button variant="drugi" size="maly" onClick={() => !busy && void reopen(r.id)}>Pokaż<span className="sr-only"> import z {formatMoment(r.startedAt)}</span></Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
