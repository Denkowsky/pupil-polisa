'use client';
import { Notice } from '@/components/ui/notice';
import { Button } from '@/components/ui/button';
import { LoadingRows } from '@/components/ui/states';
import type { ImportRun } from '@/lib/offer-feed';
import Link from 'next/link';
import { api } from '../api';
import { TaskMessages, useLoaded } from '../panel-context';
import { ImportPanel } from './import-panel';
import { PartnerPanel } from './partner-panel';

export interface ImportOverview {
  runs: ImportRun[];
  stale: number;
}

const ofertyForma = (n: number) => (n === 1 ? 'opublikowana oferta wymaga' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'opublikowane oferty wymagają' : 'opublikowanych ofert wymaga');

export function UpdatesView() {
  const { data, busy, error, reload } = useLoaded(() => api<ImportOverview>('imports'));
  return (
    <div className="grid grid-cols-1 gap-5">
      {data && data.stale > 0 && (
        <Notice tone="porada" title="Sprawdź aktualność danych">
          {data.stale} {ofertyForma(data.stale)} sprawdzenia daty ważności albo warunków w OWU. <Link className="link" href="/admin/?tab=offers">Przejdź do ofert</Link>
        </Notice>
      )}
      {data ? (
        <ImportPanel runs={data.runs} onChange={reload} />
      ) : busy ? (
        <LoadingRows rows={3} label="Wczytuję importy" />
      ) : (
        <div className="grid justify-items-start gap-4"><TaskMessages error={error} /><Button variant="drugi" onClick={() => void reload()}>Spróbuj ponownie</Button></div>
      )}
      <PartnerPanel />
    </div>
  );
}
