'use client';
import { ImageOff, ImageUp, Images, RotateCcw, Trash2 } from 'lucide-react';
import Image from 'next/image';
import { useRef, useState, type DragEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { TextAreaField, TextField } from '@/components/ui/field';
import { EmptyState, LoadingRows } from '@/components/ui/states';
import { ALT_LIMIT, CREDIT_LIMIT, UPLOAD_LIMIT_BYTES, UPLOAD_TYPES, type LibraryAsset, type MediaSlot } from '@/lib/media';
import { api } from '../api';
import { TaskMessages, useLoaded, useTask } from '../panel-context';

interface Media { slots: MediaSlot[]; assets: LibraryAsset[] }
export const fileSize = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

function Picture({ slot, className, sizes }: { slot: MediaSlot; className: string; sizes: string }) {
  const image = slot.asset ? slot.asset.url : slot.default?.src;
  return (
    <span className={`relative grid place-items-center overflow-hidden rounded-pole bg-mgla text-lupek ${className}`}>
      {image ? <Image src={image} alt="" fill sizes={sizes} className={slot.id.startsWith('logo.') ? 'object-contain p-3' : 'object-cover'} /> : <span className="grid justify-items-center gap-1 text-[14px] leading-5" aria-hidden><ImageOff size={22} />Brak obrazu</span>}
    </span>
  );
}

function SlotDialog({ slot, assets, onClose, onDone }: { slot: MediaSlot; assets: LibraryAsset[]; onClose: () => void; onDone: (media: Media) => void }) {
  const { busy, error, success, run, announce } = useTask();
  const [alt, setAlt] = useState(slot.alt ?? slot.defaultAlt);
  const [credit, setCredit] = useState(slot.credit ?? '');
  const [library, setLibrary] = useState(false);
  const [dragging, setDragging] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const perform = async (body: Record<string, unknown> | FormData, message: string) => {
    let media: Media | undefined;
    const ok = await run(async () => void (media = await api<Media>('media', body)));
    if (!ok || !media) return;
    onDone(media);
    const next = media.slots.find((s) => s.id === slot.id)!;
    setAlt(next.alt ?? next.defaultAlt);
    setCredit(next.credit ?? '');
    setLibrary(false);
    announce(message);
  };
  const target = { slot: slot.id, version: slot.version };
  const upload = (chosen: File | undefined) => {
    if (!chosen || busy) return;
    void run(async () => {
      if (!(UPLOAD_TYPES as readonly string[]).includes(chosen.type)) throw new Error('Wybierz plik JPG, PNG, WebP albo AVIF.');
      if (chosen.size > UPLOAD_LIMIT_BYTES) throw new Error(`Plik ma ${fileSize(chosen.size)}. Największy dozwolony rozmiar to 4 MB.`);
    }).then((ok) => {
      if (!ok) return;
      const form = new FormData();
      form.set('file', chosen);
      form.set('slot', slot.id);
      form.set('version', String(slot.version));
      return perform(form, 'Wgrano obraz. Strona już go pokazuje. Sprawdź jeszcze opis.');
    });
  };
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    upload(event.dataTransfer.files[0]);
  };
  const image = slot.asset ?? slot.default;
  const altValue = alt.trim() === slot.defaultAlt ? null : alt.trim();
  const unchanged = altValue === slot.alt && (credit.trim() || null) === slot.credit;

  return (
    <Dialog open wide title={slot.label} onClose={onClose} canClose={() => !busy}>
      <div className="grid gap-6 md:grid-cols-2 [&>*]:min-w-0">
        <div className="grid content-start gap-4">
          <Picture slot={slot} className="aspect-[16/10] w-full" sizes="420px" />
          <p className="drobny">
            {slot.asset ? `Własny plik: ${slot.asset.width} × ${slot.asset.height} px, ${fileSize(slot.asset.size)}. ` : image ? 'Grafika domyślna. ' : 'To miejsce jest puste. '}{slot.hint}
            {slot.page && <> <a className="link" href={slot.page} target="_blank">Otwórz stronę<span className="sr-only"> (nowa karta)</span></a></>}
          </p>
          <div onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={drop} className={`grid justify-items-center gap-2 rounded-karta border border-dashed px-4 py-6 text-center text-[16px] leading-6 ${dragging ? 'border-szary bg-mgla' : 'border-ramka'}`}>
            <ImageUp size={24} className="text-szary" aria-hidden />
            <p>Przeciągnij tu plik albo</p>
            <input ref={file} type="file" accept={UPLOAD_TYPES.join(',')} hidden onChange={(e) => { const chosen = e.target.files?.[0]; e.target.value = ''; upload(chosen); }} />
            <Button variant="drugi" busy={busy} busyLabel="Zapisuję…" onClick={() => file.current?.click()}>Wybierz z dysku</Button>
            <p className="drobny">JPG, PNG, WebP albo AVIF, do 4 MB. Obraz zmniejszymy i skompresujemy.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {assets.length > 0 && <Button variant="drugi" size="maly" aria-expanded={library} onClick={() => setLibrary(!library)}><Images size={16} aria-hidden />{library ? 'Ukryj bibliotekę' : 'Wybierz z biblioteki'}</Button>}
            {slot.asset && <Button variant="drugi" size="maly" onClick={() => !busy && void perform({ action: 'assign', ...target, assetId: null }, 'Przywrócono domyślną grafikę.')}><RotateCcw size={16} aria-hidden />{slot.default ? 'Przywróć domyślną grafikę' : 'Usuń obraz z tego miejsca'}</Button>}
          </div>
          {library && (
            <ul aria-label="Wybierz plik z biblioteki" className="grid grid-cols-3 gap-2">
              {assets.map((a) => (
                <li key={a.id}>
                  <button type="button" aria-pressed={a.id === slot.asset?.id} className="wybor-obrazu" onClick={() => !busy && a.id !== slot.asset?.id && void perform({ action: 'assign', ...target, assetId: a.id }, 'Zmieniono obraz. Sprawdź jeszcze opis.')}>
                    <Image src={a.url} alt={a.originalName} fill sizes="140px" className="object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="grid content-start gap-4">
          <TaskMessages error={error} success={success} />
          <TextAreaField label="Tekst alternatywny (ALT)" name="alt" rows={3} maxLength={ALT_LIMIT} value={alt} onChange={(e) => setAlt(e.target.value)} hint={`Opisz, co widać, dla osób korzystających z czytnika ekranu. Obraz czysto ozdobny może mieć pusty opis. ${alt.length}/${ALT_LIMIT}`} />
          {slot.asset && !slot.id.startsWith('logo.') && <TextField label="Autor i licencja zdjęcia" name="autor" autoComplete="off" maxLength={CREDIT_LIMIT} value={credit} onChange={(e) => setCredit(e.target.value)} placeholder="np. Anna Kowalska, CC BY 4.0" hint="Pokażemy je pod zdjęciem. Zostaw puste, jeśli podpis nie jest wymagany." />}
          <div className="flex flex-wrap gap-2">
            <Button busy={busy} busyLabel="Zapisuję…" aria-disabled={busy || unchanged || undefined} onClick={() => !unchanged && void perform({ action: 'describe', ...target, alt: altValue, credit: credit.trim() || null }, 'Zapisano opis obrazu.')}>Zapisz opis</Button>
            {alt !== slot.defaultAlt && <Button variant="drugi" onClick={() => setAlt(slot.defaultAlt)}>Domyślny opis</Button>}
          </div>
        </div>
      </div>
    </Dialog>
  );
}

export function MediaView() {
  const { data: loaded, busy: loading, error: loadError, reload } = useLoaded(() => api<Media>('media'));
  const { busy, error, success, run, announce } = useTask();
  const [fresh, setFresh] = useState<Media | null>(null);
  const [view, setView] = useState<'slots' | 'library'>('slots');
  const [open, setOpen] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<LibraryAsset | null>(null);
  const data = fresh ?? loaded;

  if (!data) return loading ? <LoadingRows rows={4} label="Wczytuję obrazy" /> : <div className="grid justify-items-start gap-4"><TaskMessages error={loadError} /><Button variant="drugi" onClick={() => void reload()}>Spróbuj ponownie</Button></div>;
  const slot = data.slots.find((s) => s.id === open);
  const sections = [...new Set(data.slots.map((s) => s.section))];
  const remove = async (asset: LibraryAsset) => {
    const ok = await run(async () => setFresh(await api<Media>('media', { action: 'delete', assetId: asset.id })));
    setDeleting(null);
    if (ok) announce(`Usunięto plik: ${asset.originalName}.`);
  };
  const close = () => {
    setOpen(null);
    // Po konflikcie wersji zamknięcie okna pobiera aktualny stan.
    void api<Media>('media').then(setFresh, () => {});
  };

  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Widok obrazów">
        <button type="button" className="pigulka gap-2" aria-pressed={view === 'slots'} onClick={() => setView('slots')}><ImageUp size={18} aria-hidden />Miejsca na stronie</button>
        <button type="button" className="pigulka gap-2" aria-pressed={view === 'library'} onClick={() => setView('library')}><Images size={18} aria-hidden />Biblioteka: {data.assets.length}</button>
      </div>
      <TaskMessages error={error} success={success} />

      {view === 'library' ? (
        data.assets.length === 0 ? (
          <EmptyState heading="h2" title="Biblioteka jest pusta">Wgraj pierwszy obraz w widoku „Miejsca na stronie”.</EmptyState>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {data.assets.map((a) => (
              <li key={a.id}>
                <Card className="grid h-full content-between gap-3 p-3">
                  <div>
                    <span className="relative block aspect-[16/10] overflow-hidden rounded-pole bg-mgla"><Image src={a.url} alt="" fill sizes="320px" className="object-contain" /></span>
                    <div className="px-2 pt-3"><h2 className="font-sans text-[16px]! leading-6! font-semibold! tracking-normal break-words">{a.originalName}</h2><p className="drobny">{a.width} × {a.height} px, {fileSize(a.size)}</p><p className="drobny">{a.usedIn.length > 0 ? `Używany: ${a.usedIn.join(', ')}` : 'Nieużywany'}</p></div>
                  </div>
                  <div className="px-2 pb-1">{a.usedIn.length === 0 ? <Button variant="drugi" size="maly" onClick={() => setDeleting(a)}><Trash2 size={16} aria-hidden />Usuń<span className="sr-only">: {a.originalName}</span></Button> : <p className="drobny">Aby usunąć plik, najpierw go podmień.</p>}</div>
                </Card>
              </li>
            ))}
          </ul>
        )
      ) : (
        sections.map((name) => {
          const slots = data.slots.filter((s) => s.section === name);
          const empty = slots.filter((s) => !s.asset && !s.default).length;
          return (
            <Card key={name}>
              <section aria-labelledby={`miejsca-${slots[0]!.id}`}>
                <h2 id={`miejsca-${slots[0]!.id}`} className="text-[20px]! leading-[26px]!">{name}</h2>
                <p className="drobny mb-4">Miejsca: {slots.length}{empty > 0 && `, bez obrazu: ${empty}`}</p>
                <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                  {slots.map((s) => (
                    <li key={s.id}>
                      <button type="button" className="wybor-miejsca" onClick={() => setOpen(s.id)}>
                        <Picture slot={s} className="aspect-[16/10] w-full" sizes="220px" />
                        <span className="mt-2 block text-[16px] leading-6 font-semibold break-words">{s.label}</span>
                        <span className="drobny block">{s.asset ? 'Własny obraz' : s.default ? 'Domyślny' : 'Puste'}{s.alt !== null && ', zmieniony opis'}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            </Card>
          );
        })
      )}

      {slot && <SlotDialog key={slot.id} slot={slot} assets={data.assets} onClose={close} onDone={setFresh} />}
      {deleting && (
        <Dialog open title="Usunąć plik z biblioteki?" onClose={() => setDeleting(null)} canClose={() => !busy} footer={<><Button variant="drugi" onClick={() => !busy && setDeleting(null)}>Anuluj</Button><Button busy={busy} busyLabel="Usuwam…" onClick={() => void remove(deleting)}>Usuń plik</Button></>}>
          <p><strong className="font-semibold break-words">{deleting.originalName}</strong> zniknie na stałe. Nie da się tego cofnąć.</p>
        </Dialog>
      )}
    </div>
  );
}
