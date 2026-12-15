'use client';
import { Check, RotateCcw, TriangleAlert } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { COLORS } from '@/config/colors';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Notice } from '@/components/ui/notice';
import { LoadingRows } from '@/components/ui/states';
import { formatMoment } from '@/lib/offer-review';
import { THEME_COLORS, checkContrast, defaultColor, onlyChanged, palette, parseHex, themeVariables, type Palette, type Theme, type ThemeColor } from '@/lib/theme';
import { api } from '../api';
import { TaskMessages, useLoaded, usePanel, useTask } from '../panel-context';
import { SaveBar, UnsavedGuard } from '../unsaved-guard';

interface State { version: number; theme: Theme; history: { version: number; value: Theme | null; createdAt: string; author: string }[] }
const GROUPS = [...new Set(THEME_COLORS.map((c) => c.group))];
const PREVIEW_OFFER = [['Suma ubezpieczenia', '15 000 zł'], ['Udział własny', '10% rachunku']] as const;

/** Podgląd z prawdziwych komponentów strony: kolory działają tylko wewnątrz ramki. */
function Preview({ colors }: { colors: Palette }) {
  const vars = { ...Object.fromEntries(Object.entries(colors).map(([id, hex]) => [`--color-${id}`, hex])), ...themeVariables(onlyChanged(colors)) } as CSSProperties;
  return (
    <section aria-label="Podgląd na żywo" style={vars} className="overflow-hidden rounded-karta border border-linia bg-mleko text-atrament">
      <div className="bg-szary px-5 py-4 text-white"><p className="font-display text-[20px] leading-[26px] font-bold">Nagłówek strony</p><p className="mt-1 text-[16px] leading-6">Podgląd na żywo</p></div>
      <div className="grid gap-4 p-5">
        <Card className="p-5">
          <Badge>Pies i kot</Badge>
          <p className="mt-3 font-display text-[20px] leading-[26px] font-bold">Przykładowa polisa</p>
          <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-linia pt-3">{PREVIEW_OFFER.map(([k, v]) => <div key={k}><dt className="drobny">{k}</dt><dd className="text-[16px] leading-6 font-semibold">{v}</dd></div>)}</dl>
          <p className="mt-3"><span className="link text-[16px]">Warunki i wyłączenia</span></p>
          <span className="btn btn-akcja mt-4" aria-hidden>Zobacz ofertę</span>
        </Card>
        <div className="rounded-karta bg-morela p-4 text-[16px] leading-6">Porada z bloga na ciepłym tle.</div>
        <div className="rounded-karta bg-mgla p-4 text-[16px] leading-6">Tło sekcji <span className="text-lupek">i tekst drugorzędny</span></div>
      </div>
      <div className="bg-szary px-5 py-4 text-[14px] leading-5 text-white">Stopka SpokojnyOgon</div>
    </section>
  );
}

export function ThemeView() {
  const admin = usePanel().user?.role === 'admin';
  const { data: loaded, busy: loading, error: loadError, reload } = useLoaded(() => api<State>('theme'));
  const { busy, error, success, run, announce } = useTask();
  const [draft, setDraft] = useState<Partial<Record<ThemeColor, string>>>({});
  const [asking, setAsking] = useState<'contrast' | 'reset' | null>(null);

  if (!loaded) return loading ? <LoadingRows rows={4} label="Wczytuję kolory" /> : <div className="grid justify-items-start gap-4"><TaskMessages error={loadError} /><Button variant="drugi" onClick={() => void reload()}>Spróbuj ponownie</Button></div>;
  const saved = palette(loaded.theme);
  const text = (id: ThemeColor) => draft[id] ?? saved[id];
  const invalid = THEME_COLORS.filter(({ id }) => parseHex(text(id)) === null);
  const colors = Object.fromEntries(THEME_COLORS.map(({ id }) => [id, parseHex(text(id)) ?? saved[id]])) as Palette;
  const changed = THEME_COLORS.filter(({ id }) => colors[id] !== saved[id]).length;
  const dirty = changed > 0 || invalid.length > 0;
  const checks = checkContrast(colors);
  const weak = checks.filter((c) => !c.ok);
  const set = (id: ThemeColor, value: string) => setDraft((old) => ({ ...old, [id]: value }));

  const send = async (body: Record<string, unknown>, message: string) => {
    const ok = await run(async () => void (await api('theme', { ...body, version: loaded.version })));
    setAsking(null);
    if (ok) setDraft({});
    await reload();
    if (ok) announce(message);
  };
  const save = () => void send({ action: 'save', colors }, 'Zapisano kolory. Strona już z nich korzysta.');

  return (
    <div className="grid grid-cols-1 gap-5">
      <UnsavedGuard dirty={dirty} />
      {!admin && <Notice>Kolory zmienia Administrator. Jako Redaktor widzisz podgląd.</Notice>}
      <TaskMessages error={error || loadError} success={success} />
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[1.2fr_1fr] [&>*]:min-w-0">
        <div className="grid gap-5">
          {GROUPS.map((group) => (
            <Card key={group}>
              <fieldset disabled={!admin || busy}>
                <legend className="float-left mb-2 w-full font-display text-[20px] leading-[26px] font-bold">{group}</legend>
                <ul className="clear-both">
                  {THEME_COLORS.filter((c) => c.group === group).map(({ id, label }) => {
                    const hex = parseHex(text(id));
                    return (
                      <li key={id} className="grid grid-cols-[44px_1fr] items-center gap-x-4 gap-y-2 border-t border-linia py-3 sm:grid-cols-[44px_1fr_124px_44px]">
                        <input type="color" className="probnik" aria-label={`${label}: wybór koloru`} value={hex ?? saved[id]} onChange={(e) => set(id, e.target.value)} />
                        <div className="min-w-0"><label htmlFor={`kolor-${id}`} className="text-[16px] leading-6 font-semibold">{label}</label><p className="drobny">{COLORS[id].name}: {COLORS[id].use[0]!.toLowerCase() + COLORS[id].use.slice(1)}</p></div>
                        <div className="col-start-2 sm:col-start-auto">
                          <input id={`kolor-${id}`} className="pole" autoComplete="off" spellCheck={false} maxLength={7} value={text(id)} aria-invalid={hex === null || undefined} aria-describedby={hex === null ? `kolor-${id}-blad` : undefined} onChange={(e) => set(id, e.target.value)} />
                          {hex === null && <p id={`kolor-${id}-blad`} className="mt-1 text-[14px] leading-5 text-czerwien">Wpisz kolor, np. #2f4356.</p>}
                        </div>
                        {admin && text(id) !== defaultColor(id) ? <button type="button" className="pigulka size-11 px-0 max-sm:col-start-2" aria-label={`Przywróć domyślny: ${label}`} onClick={() => set(id, defaultColor(id))}><RotateCcw size={18} aria-hidden /></button> : <span className="max-sm:hidden" />}
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
            </Card>
          ))}
        </div>
        <div className="grid gap-5">
          <Preview colors={colors} />
          <Card>
            <h2 className="text-[20px]! leading-[26px]!">Czytelność (WCAG AA)</h2>
            <p className="drobny mb-3">Zwykły tekst potrzebuje kontrastu co najmniej 4,5:1.</p>
            <p role="status" className="sr-only">{weak.length > 0 ? `Za niski kontrast: ${weak.map((c) => c.label.toLowerCase()).join(', ')}.` : 'Wszystkie kontrasty są wystarczające.'}</p>
            <ul>
              {checks.map((c) => (
                <li key={c.label} className="flex items-start gap-2.5 border-t border-linia py-2.5 text-[16px] leading-6">
                  {c.ok ? <Check size={18} className="mt-[3px] shrink-0 text-szary" aria-hidden /> : <TriangleAlert size={18} className="mt-[3px] shrink-0 text-czerwien" aria-hidden />}
                  <span className="grow">{c.label}{!c.ok && <strong className="font-semibold">, za mało</strong>}</span><span className="font-semibold whitespace-nowrap">{(Math.floor(c.ratio * 10) / 10).toFixed(1).replace('.', ',')}:1</span>
                </li>
              ))}
            </ul>
          </Card>
          {(loaded.history.length > 0 || Object.keys(loaded.theme).length > 0) && (
            <Card>
              {admin && Object.keys(loaded.theme).length > 0 && <Button variant="drugi" className="mb-2" onClick={() => setAsking('reset')}><RotateCcw size={18} aria-hidden />Przywróć domyślne kolory</Button>}
              <details>
                <summary className="inline-flex min-h-11 items-center text-[16px] text-szary underline underline-offset-[3px]">Historia zmian kolorów: {loaded.history.length}</summary>
                <ol>
                  {loaded.history.map((h, i) => (
                    <li key={h.version} className="border-t border-linia py-3 text-[16px] leading-6">
                      <p className="font-semibold">{h.value ? `Zmienione kolory: ${Object.keys(h.value).length}` : 'Paleta domyślna'}</p>
                      <p className="drobny">{formatMoment(h.createdAt)}, {h.author}{i === 0 && '. Teraz na stronie'}</p>
                      <span className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="flex gap-1" aria-hidden>{Object.values(palette(h.value ?? {})).map((hex, n) => <span key={n} className="size-5 rounded-full border border-linia" style={{ background: hex }} />)}</span>
                        {admin && i > 0 && <Button variant="drugi" size="maly" onClick={() => setDraft(palette(h.value ?? {}))}>Wczytaj tę wersję<span className="sr-only"> z {formatMoment(h.createdAt)}</span></Button>}
                      </span>
                    </li>
                  ))}
                </ol>
              </details>
            </Card>
          )}
        </div>
      </div>
      {admin && dirty && <SaveBar message={invalid.length > 0 ? `Popraw zapis koloru: ${invalid.map((c) => c.label.toLowerCase()).join(', ')}.` : `Niezapisane kolory: ${changed}`} busy={busy} blocked={invalid.length > 0} onDiscard={() => setDraft({})} onSave={() => (weak.length > 0 ? setAsking('contrast') : save())} />}

      {asking === 'contrast' && (
        <Dialog open title="Kontrast jest za niski" onClose={() => setAsking(null)} canClose={() => !busy} footer={<><Button variant="drugi" busy={busy} busyLabel="Zapisuję…" onClick={save}>Zapisz mimo to</Button><Button onClick={() => !busy && setAsking(null)}>Wróć do kolorów</Button></>}>
          <p>Część osób nie odczyta tekstu w tych miejscach:</p>
          <ul className="mt-2 list-disc pl-5">{weak.map((c) => <li key={c.label}>{c.label}</li>)}</ul>
        </Dialog>
      )}
      {asking === 'reset' && (
        <Dialog open title="Przywrócić domyślne kolory?" onClose={() => setAsking(null)} canClose={() => !busy} footer={<><Button variant="drugi" onClick={() => !busy && setAsking(null)}>Anuluj</Button><Button busy={busy} busyLabel="Przywracam…" onClick={() => void send({ action: 'reset' }, 'Przywrócono domyślne kolory.')}>Przywróć</Button></>}>
          <p>Cała strona wróci do palety z brandbooka. Obecna paleta zostanie w historii.</p>
        </Dialog>
      )}
    </div>
  );
}
