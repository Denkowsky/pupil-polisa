'use client';
import { ImageUp } from 'lucide-react';
import Image from 'next/image';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState, LoadingRows } from '@/components/ui/states';
import { UPLOAD_LIMIT_BYTES, UPLOAD_TYPES, type LibraryAsset } from '@/lib/media';
import { api } from '../api';
import { TaskMessages, useLoaded, useTask } from '../panel-context';

/** Wybór obrazu z biblioteki albo z dysku. Plik z dysku trafia najpierw do biblioteki. */
export function MediaPicker({ title, onPick, onClose }: { title: string; onPick: (asset: LibraryAsset) => void; onClose: () => void }) {
  const { data: assets, busy: loading, error: loadError } = useLoaded(async () => (await api<{ assets: LibraryAsset[] }>('media')).assets);
  const { busy, error, run } = useTask();
  const file = useRef<HTMLInputElement>(null);
  const upload = (chosen: File | undefined) =>
    chosen &&
    void run(async () => {
      if (!(UPLOAD_TYPES as readonly string[]).includes(chosen.type)) throw new Error('Wybierz plik JPG, PNG, WebP albo AVIF.');
      if (chosen.size > UPLOAD_LIMIT_BYTES) throw new Error('Plik jest większy niż 4 MB.');
      const form = new FormData();
      form.set('file', chosen);
      const result = await api<{ assets: LibraryAsset[]; added: string }>('media', form);
      onPick(result.assets.find((a) => a.id === result.added)!);
    });
  return (
    <Dialog open wide title={title} onClose={onClose} canClose={() => !busy}>
      <div className="grid gap-5">
        <div className="flex flex-wrap items-center gap-3">
          <input ref={file} type="file" accept={UPLOAD_TYPES.join(',')} hidden onChange={(e) => { const chosen = e.target.files?.[0]; e.target.value = ''; upload(chosen); }} />
          <Button variant="drugi" busy={busy} busyLabel="Wgrywam…" onClick={() => file.current?.click()}><ImageUp size={18} aria-hidden />Wgraj z dysku</Button>
          <p className="drobny">JPG, PNG, WebP albo AVIF, do 4 MB.</p>
        </div>
        <TaskMessages error={error || loadError} />
        {loading && !assets ? (
          <LoadingRows rows={2} label="Wczytuję bibliotekę" />
        ) : assets && assets.length > 0 ? (
          <ul aria-label="Obrazy z biblioteki" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {assets.map((a) => <li key={a.id}><button type="button" className="wybor-obrazu" onClick={() => !busy && onPick(a)}><Image src={a.url} alt={a.originalName} fill sizes="200px" className="object-cover" /></button></li>)}
          </ul>
        ) : (
          <EmptyState title="Biblioteka jest pusta">Wgraj pierwszy plik z dysku.</EmptyState>
        )}
      </div>
    </Dialog>
  );
}
