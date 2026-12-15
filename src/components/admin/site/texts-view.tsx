'use client';
import { ArrowUpRight, History, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { TEXT_ENTRIES, TEXT_SECTIONS, textEntry, textProblem, type TextEntry } from '@/config/texts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Frame, SelectField, TextField, aria } from '@/components/ui/field';
import { EmptyState, LoadingRows } from '@/components/ui/states';
import { plural } from '@/lib/format';
import { formatMoment } from '@/lib/offer-review';
import { normalizeForSearch } from '@/lib/search';
import { api } from '../api';
import { TaskMessages, useLoaded, useTask } from '../panel-context';
import { SaveBar, UnsavedGuard } from '../unsaved-guard';

type Saved = Record<string, { value: string | null; version: number }>;
interface Version { version: number; value: string | null; createdAt: string; author: string }
interface FieldProps {
  entry: TextEntry;
  /** Zapisana albo właśnie wpisana wartość; `null` oznacza tekst domyślny. */
  value: string | null;
  staged: boolean;
  version: number;
  showSection: boolean;
  onChange: (value: string | null) => void;
  onHistory: () => void;
}

const GROUPS = [...new Set(TEXT_SECTIONS.map((s) => s.group))];
const link = 'inline-flex min-h-9 items-center gap-1.5 text-[14px] text-szary underline underline-offset-[3px]';

function Field({ entry, value, staged, version, showSection, onChange, onHistory }: FieldProps) {
  const id = `tekst-${entry.key}`;
  const shown = value ?? entry.default;
  const problem = staged && value !== null ? textProblem(entry, value) : null;
  const hint = [
    entry.hint,
    entry.vars.length > 0 && `Znaczniki, które strona zamieni na dane: ${entry.vars.map((v) => `{${v}}`).join(', ')}.`,
    entry.kind === 'rich' && 'Formatowanie: **pogrubienie**, *kursywa*, [link](/adres/), lista od „- ”. Pusty wiersz zaczyna nowy akapit.',
  ].filter(Boolean).join(' ');
  const common = { id, value: shown, className: 'pole', autoComplete: 'off', ...aria(id, { label: entry.label, ...(hint && { hint }), ...(problem && { error: problem }) }) };
  const name = <span className="sr-only">: {entry.label}</span>;
  const section = TEXT_SECTIONS.find((s) => s.id === entry.section)!;
  return (
    <li className="border-t border-linia py-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <Badge tone={staged ? 'morela' : value === null ? 'jasna' : 'srebro'}>{staged ? 'Niezapisane' : value === null ? 'Domyślne' : 'Zmieniono'}</Badge>
        {showSection && <span className="drobny">{section.group}, {section.label}</span>}
      </div>
      <Frame id={id} label={entry.label} {...(hint && { hint })} {...(problem && { error: problem })}>
        {entry.kind === 'short' ? (
          <input type="text" maxLength={entry.max} {...common} onChange={(e) => onChange(e.target.value)} />
        ) : (
          <textarea maxLength={entry.max} rows={Math.min(14, Math.max(3, Math.ceil(shown.length / 75) + (shown.match(/\n/g)?.length ?? 0)))} {...common} onChange={(e) => onChange(e.target.value)} />
        )}
      </Frame>
      <div className="mt-1 flex flex-wrap items-center gap-x-5">
        <span className="drobny">{shown.length}/{entry.max}<span className="sr-only"> znaków</span></span>
        <span className="drobny break-all">{entry.key}</span>
        {value !== null && <button type="button" className={link} onClick={() => onChange(null)}><RotateCcw size={14} aria-hidden />Przywróć domyślny{name}</button>}
        {version > 0 && <button type="button" className={link} onClick={onHistory}><History size={14} aria-hidden />Historia{name}</button>}
      </div>
      {value !== null && <details className="mt-1 text-[16px] leading-6"><summary className="drobny inline-flex min-h-9 items-center underline underline-offset-[3px]">Pokaż tekst domyślny{name}</summary><p className="whitespace-pre-line text-lupek">{entry.default}</p></details>}
    </li>
  );
}

export function TextsView() {
  const { data, busy: loading, error: loadError, reload } = useLoaded(async () => (await api<{ values: Saved }>('texts')).values);
  const { busy, error, success, run, announce } = useTask();
  const [staged, setStaged] = useState<Record<string, string | null>>({});
  const [active, setActive] = useState(TEXT_SECTIONS[0]!.id);
  const [query, setQuery] = useState('');
  const [history, setHistory] = useState<{ entry: TextEntry; items: Version[] } | null>(null);
  const [restoring, setRestoring] = useState<TextEntry[] | null>(null);

  if (!data) return loading ? <LoadingRows rows={5} label="Wczytuję treści" /> : <div className="grid justify-items-start gap-4"><TaskMessages error={loadError} /><Button variant="drugi" onClick={() => void reload()}>Spróbuj ponownie</Button></div>;

  const savedOf = (key: string) => data[key] ?? { value: null, version: 0 };
  const current = (key: string) => (key in staged ? staged[key]! : savedOf(key).value);
  const change = (key: string, value: string | null) =>
    setStaged((old) => {
      const { [key]: _old, ...rest } = old;
      const next = value === textEntry(key)!.default ? null : value;
      return next === savedOf(key).value ? rest : { ...rest, [key]: next };
    });
  const changes = Object.entries(staged);
  const invalid = changes.some(([key, value]) => value !== null && textProblem(textEntry(key)!, value));
  const wanted = normalizeForSearch(query);
  const visible = TEXT_ENTRIES.filter((e) => (wanted ? normalizeForSearch(`${e.key} ${e.label} ${e.default} ${current(e.key) ?? ''}`).includes(wanted) : e.section === active));
  const modified = (section: string) => TEXT_ENTRIES.filter((e) => e.section === section && savedOf(e.key).value !== null).length;
  const section = TEXT_SECTIONS.find((s) => s.id === active)!;
  const open = (id: string) => {
    setActive(id);
    setQuery('');
  };

  const save = async () => {
    const ok = await run(async () => {
      await api('texts', { action: 'save', changes: changes.map(([key, value]) => ({ key, value, version: savedOf(key).version })) });
      setStaged({});
    });
    // Także po konflikcie: wczytujemy cudzą wersję, a wpisane zmiany zostają na ekranie.
    await reload();
    if (ok) announce(`Zapisano ${changes.length} ${plural(changes.length, ['zmianę', 'zmiany', 'zmian'])}. Strona pokazuje już nowe treści.`);
  };
  const showHistory = (entry: TextEntry) => run(async () => setHistory({ entry, items: (await api<{ history: Version[] }>('texts', undefined, `?key=${encodeURIComponent(entry.key)}`)).history }));
  const restorable = visible.filter((e) => current(e.key) !== null);

  return (
    <div className="grid grid-cols-1 gap-5">
      <UnsavedGuard dirty={changes.length > 0} />
      <TextField label="Szukaj tekstu lub klucza" type="search" name="szukaj" autoComplete="off" placeholder="np. karencja" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="lg:hidden">
        <SelectField label="Sekcja" name="sekcja" value={active} onChange={(e) => open(e.target.value)}>
          {GROUPS.map((g) => <optgroup key={g} label={g}>{TEXT_SECTIONS.filter((s) => s.group === g).map((s) => <option key={s.id} value={s.id}>{s.label}{modified(s.id) > 0 ? ` (zmienione: ${modified(s.id)})` : ''}</option>)}</optgroup>)}
        </SelectField>
      </div>
      <TaskMessages error={error || loadError} success={success} />
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[250px_1fr]">
        <nav aria-label="Sekcje treści" className="hidden gap-5 lg:grid">
          {GROUPS.map((g) => (
            <div key={g}>
              <p className="mb-1 text-[14px] leading-5 text-lupek">{g}</p>
              <ul className="grid gap-1">
                {TEXT_SECTIONS.filter((s) => s.group === g).map((s) => (
                  <li key={s.id}>
                    <button type="button" className="wybor-sekcji" aria-current={!wanted && s.id === active ? 'true' : undefined} onClick={() => open(s.id)}>
                      <span>{s.label}</span><span className="drobny">{modified(s.id) > 0 ? `zmienione: ${modified(s.id)} z ` : 'pola: '}{TEXT_ENTRIES.filter((e) => e.section === s.id).length}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <Card>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[20px]! leading-[26px]!">{wanted ? `Wyniki wyszukiwania: ${visible.length}` : section.label}</h2>
              {!wanted && section.page && <a className="link inline-flex min-h-8 items-center gap-1 text-[16px]" href={section.page} target="_blank">Otwórz stronę<ArrowUpRight size={16} aria-hidden /><span className="sr-only"> (nowa karta)</span></a>}
            </div>
            {!wanted && restorable.length > 0 && <Button variant="drugi" size="maly" onClick={() => setRestoring(restorable)}><RotateCcw size={16} aria-hidden />Przywróć domyślne w sekcji</Button>}
          </div>
          {visible.length === 0 ? (
            <EmptyState title="Nie ma takiego tekstu">Spróbuj krótszego fragmentu albo innego słowa.</EmptyState>
          ) : (
            <ul>{visible.map((e) => <Field key={e.key} entry={e} value={current(e.key)} staged={e.key in staged} version={savedOf(e.key).version} showSection={wanted !== ''} onChange={(v) => change(e.key, v)} onHistory={() => !busy && void showHistory(e)} />)}</ul>
          )}
        </Card>
      </div>
      {changes.length > 0 && <SaveBar message={invalid ? 'Popraw zaznaczone pola.' : `Niezapisane pola: ${changes.length}`} busy={busy} blocked={invalid} onDiscard={() => setStaged({})} onSave={() => void save()} />}

      {restoring && (
        <Dialog
          open
          title="Przywrócić domyślne teksty?"
          onClose={() => setRestoring(null)}
          footer={<><Button variant="drugi" onClick={() => setRestoring(null)}>Anuluj</Button><Button onClick={() => { restoring.forEach((e) => change(e.key, null)); setRestoring(null); }}>Przywróć: {restoring.length}</Button></>}
        >
          <p>Zmiana trafi na stronę dopiero po zapisaniu. Dotyczy pól: {restoring.map((e) => e.label).join(', ')}.</p>
        </Dialog>
      )}
      {history && (
        <Dialog open wide title={`Historia: ${history.entry.label}`} onClose={() => setHistory(null)}>
          <ol className="border-t border-linia">
            {history.items.map((v, i) => (
              <li key={v.version} className="border-b border-linia py-4">
                <p className="drobny">{formatMoment(v.createdAt)}, {v.author}{i === 0 && '. Teraz na stronie'}</p>
                <p className="mt-1 text-[16px] leading-6 break-words whitespace-pre-line">{v.value ?? <span className="text-lupek">Przywrócono tekst domyślny</span>}</p>
                {i > 0 && <Button variant="drugi" size="maly" className="mt-3" onClick={() => { change(history.entry.key, v.value); setHistory(null); }}>Wróć do tej wersji<span className="sr-only"> z {formatMoment(v.createdAt)}</span></Button>}
              </li>
            ))}
          </ol>
        </Dialog>
      )}
    </div>
  );
}
