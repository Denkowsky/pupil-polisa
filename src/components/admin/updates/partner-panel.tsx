'use client';
import { Check, Info, RefreshCw, TriangleAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/choice';
import { EmptyState, LoadingRows } from '@/components/ui/states';
import type { SyncAction, SyncItem, SyncPlan } from '@/lib/offer-feed';
import { formatMoment } from '@/lib/offer-review';
import type { RadarChange, RadarReport } from '@/lib/partner-radar';
import type { SyncOverview } from '@/server/partner-sync';
import { api } from '../api';
import { TaskMessages, useLoaded, usePanel, useTask } from '../panel-context';
import { Counts } from './import-panel';

const RUN: Record<string, string> = { previewed: 'Sprawdzono ręcznie', scheduled: 'Sprawdzono automatycznie', failed: 'Nie udało się sprawdzić', applied: 'Zapisano oferty' };
const GROUPS: { action: SyncAction; title: string }[] = [
  { action: 'create', title: 'Nowe oferty' },
  { action: 'update', title: 'Zmienione oferty' },
  { action: 'duplicate', title: 'Duplikaty, pomijane' },
];

function Item({ item, checked, onToggle }: { item: SyncItem; checked: boolean; onToggle?: (on: boolean) => void }) {
  const name = <>{item.productName}<span className="text-lupek">, {item.insurerName}</span></>;
  const notes = [
    item.changes.length > 0 && `Zmienione: ${item.changes.join(', ')}.`,
    item.blockers.length > 0 && `Zapisze się jako szkic. ${item.blockers.join(' ')}`,
    item.action === 'duplicate' && `Ta oferta jest już w katalogu: ${item.slug}.`,
  ].filter((v) => v !== false);
  return (
    <li className="border-t border-linia py-2">
      {onToggle ? <Checkbox checked={checked} onChange={(e) => onToggle(e.target.checked)}>{name}</Checkbox> : <p className="py-2 text-[16px] leading-6">{name}</p>}
      {notes.map((n) => <p key={n} className={`drobny ${onToggle ? 'pl-[34px]' : ''}`}>{n}</p>)}
    </li>
  );
}

function Plan({ plan, busy, onApply }: { plan: SyncPlan; busy: boolean; onApply: (selected: string[]) => void }) {
  const selectable = plan.items.filter((i) => i.action === 'create' || i.action === 'update');
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set(selectable.map((i) => i.externalId)));
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const only = (action?: SyncAction) => setChosen(new Set(selectable.filter((i) => !action || i.action === action).map((i) => i.externalId)));
  const toggle = (id: string, on: boolean) =>
    setChosen((old) => {
      const next = new Set(old);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  return (
    <div className="mt-5 grid gap-5 border-t border-linia pt-5">
      <div>
        <h3 ref={heading} tabIndex={-1} className="outline-none">Wynik sprawdzenia</h3>
        <p className="drobny mt-1">Ofert w sieci: {plan.sourceRecords}. Podgląd jest ważny do {formatMoment(plan.expiresAt)}.</p>
      </div>
      <Counts items={[['Nowe', plan.counts.create], ['Zmiany', plan.counts.update], ['Bez zmian', plan.counts.unchanged], ['Duplikaty', plan.counts.duplicate], ['Brak w sieci', plan.withdrawn.length]]} />
      {selectable.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <Button variant="drugi" size="maly" onClick={() => only()}>Zaznacz wszystkie</Button>
          <Button variant="drugi" size="maly" onClick={() => only('create')}>Tylko nowe</Button>
          <Button variant="drugi" size="maly" onClick={() => setChosen(new Set())}>Odznacz wszystkie</Button>
        </div>
      )}
      {GROUPS.map(({ action, title }) => {
        const items = plan.items.filter((i) => i.action === action);
        return items.length > 0 && <section key={action} aria-label={title}><h3 className="mb-2">{title}: {items.length}</h3><ul>{items.map((i) => <Item key={i.externalId} item={i} checked={chosen.has(i.externalId)} onToggle={action === 'duplicate' ? undefined : (on) => toggle(i.externalId, on)} />)}</ul></section>;
      })}
      {plan.withdrawn.length > 0 && (
        <section aria-label="Brak w sieci">
          <h3>Brak w sieci: {plan.withdrawn.length}</h3>
          <p className="drobny mt-1">Sieć nie podaje już tych ofert. Nie wycofujemy ich automatycznie. Sprawdź je i zdecyduj w zakładce Oferty.</p>
          <ul className="mt-2 list-disc pl-5 text-[16px] leading-6">{plan.withdrawn.map((o) => <li key={o.slug}>{o.productName}</li>)}</ul>
        </section>
      )}
      {selectable.length > 0 ? (
        <div className="grid justify-items-start gap-3">
          <p className="text-[16px] leading-6">Kompletne oferty od razu trafią na stronę. Oferty bez opisu zapiszą się jako szkice.</p>
          <Button busy={busy} busyLabel="Zapisuję…" aria-disabled={chosen.size === 0 || undefined} onClick={() => chosen.size > 0 && onApply([...chosen])}>Zapisz wybrane: {chosen.size}</Button>
        </div>
      ) : (
        <p className="text-[16px] leading-6">Katalog jest aktualny. Nie ma nic do zapisania.</p>
      )}
    </div>
  );
}

function radarStatus(radar: RadarReport): { label: string; icon: typeof Check; alert: boolean } {
  if (!radar.previousAt) return { label: 'Punkt odniesienia', icon: Info, alert: false };
  if (radar.summary.critical > 0) return { label: 'Wymaga reakcji', icon: TriangleAlert, alert: true };
  if (radar.changes.length > 0) return { label: 'Do sprawdzenia', icon: TriangleAlert, alert: true };
  return { label: 'Katalog bez zmian', icon: Check, alert: false };
}
const CHANGE: Record<RadarChange['type'], string> = { added: 'Nowa oferta', changed: 'Zmiana', removed: 'Zniknęła z sieci' };

function Radar({ radar }: { radar: RadarReport | null }) {
  const status = radar && radarStatus(radar);
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[20px]! leading-[26px]!">Radar aktualności</h2>
        {status && <Badge tone="jasna"><status.icon size={16} className={status.alert ? 'text-czerwien' : undefined} aria-hidden />{status.label}</Badge>}
      </div>
      <p className="mt-1 mb-4 text-[16px] leading-6">Porównuje dwa ostatnie stany katalogu sieci i pokazuje, co się zmieniło.</p>
      {!radar ? (
        <EmptyState title="Nie ma jeszcze danych do porównania">Radar ruszy po pierwszym sprawdzeniu sieci partnerskiej.</EmptyState>
      ) : (
        <>
          <p className="drobny mb-4">{radar.previousAt ? `Porównanie: ${formatMoment(radar.previousAt)} i ${formatMoment(radar.currentAt)}. ` : 'To pierwszy zapisany stan. Zmiany pokażemy, gdy sieć poda inne dane. '}Ostatnie sprawdzenie: {formatMoment(radar.checkedAt)}.</p>
          <Counts items={[['W sieci', radar.summary.current], ['Nowe', radar.summary.added], ['Zmienione', radar.summary.changed], ['Zniknęły', radar.summary.removed], ['Pilne', radar.summary.critical], ['Bez zmian', radar.summary.unchanged]]} />
          {radar.changes.length > 0 && (
            <ul className="mt-5">
              {radar.changes.map((c) => (
                <li key={c.externalId} className="flex flex-wrap items-start justify-between gap-x-5 gap-y-2 border-t border-linia py-3 text-[16px] leading-6">
                  <div className="min-w-0"><p className="font-semibold break-words">{c.name}</p><p className="drobny break-words">{CHANGE[c.type]}{c.fields.length > 0 && `: ${c.fields.join(', ')}`}</p></div>
                  {c.risk === 'critical' && <Badge tone="jasna"><TriangleAlert size={16} className="text-czerwien" aria-hidden />Pilne</Badge>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}

export function PartnerPanel() {
  const admin = usePanel().user?.role === 'admin';
  const { data, busy: loading, error: loadError, reload } = useLoaded(() => api<SyncOverview>('partner'));
  const { busy, error, success, run, announce } = useTask();
  const [plan, setPlan] = useState<SyncPlan | null>(null);

  const check = async () => {
    setPlan(null);
    await run(async () => setPlan((await api<{ plan: SyncPlan }>('partner', { action: 'preview' })).plan));
    // Także po błędzie: nieudane sprawdzenie trafia do historii.
    await reload();
  };
  const apply = async (selected: string[]) => {
    let message = '';
    const ok = await run(async () => {
      const result = await api<{ published: number; drafts: number }>('partner', { action: 'apply', hash: plan!.hash, selected });
      setPlan(null);
      message = `Opublikowano: ${result.published}. Zapisano jako szkice: ${result.drafts}.`;
    });
    if (!ok) return;
    await reload();
    announce(message);
  };

  if (!data) return loading ? <LoadingRows rows={3} label="Wczytuję sieć partnerską" /> : <div className="grid justify-items-start gap-4"><TaskMessages error={loadError} /><Button variant="drugi" onClick={() => void reload()}>Spróbuj ponownie</Button></div>;
  const ready = data.missing.length === 0;
  const last = data.runs[0];
  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[20px]! leading-[26px]!">Sieć partnerska{data.source && `: ${data.source}`}</h2>
          <Badge tone={ready ? 'srebro' : 'jasna'}>{ready ? <Check size={16} aria-hidden /> : <Info size={16} aria-hidden />}{ready ? 'Połączenie gotowe' : 'Brak konfiguracji'}</Badge>
        </div>
        <p className="mt-1 text-[16px] leading-6">Uzupełnia katalog ofertami z sieci i pomija te, które już w nim są.{ready && ' Raz dziennie sprawdzamy zmiany automatycznie, ale zapis zawsze wymaga decyzji Administratora.'}</p>
        {!ready && <p className="mt-3 text-[16px] leading-6">Synchronizacja ruszy, gdy wybierzesz sieć i uzupełnisz zmienne na serwerze: <span className="font-semibold break-words">{data.missing.join(', ')}</span>.</p>}
        {ready && !admin && <p className="mt-3 text-[16px] leading-6">Oferty z sieci sprawdza i zapisuje Administrator.</p>}
        {last && <p className="drobny mt-3">Ostatnie zdarzenie: {formatMoment(last.createdAt)}, {(RUN[last.action] ?? last.action).toLowerCase()}: {last.summary}</p>}
        {ready && admin && <div className="mt-4"><Button variant="drugi" busy={busy && !plan} busyLabel="Sprawdzam…" onClick={() => void check()}><RefreshCw size={18} aria-hidden />Sprawdź aktualizacje</Button></div>}
        {(error || success || loadError) && <div className="mt-4"><TaskMessages error={error || loadError} success={success} /></div>}
        {plan && <Plan key={plan.hash + plan.createdAt} plan={plan} busy={busy} onApply={(selected) => void apply(selected)} />}
        {data.runs.length > 0 && (
          <details className="mt-3">
            <summary className="inline-flex min-h-11 items-center text-[16px] text-szary underline underline-offset-[3px]">Historia synchronizacji: {data.runs.length}</summary>
            <ol>{data.runs.map((r) => <li key={r.createdAt + r.action} className="border-t border-linia py-3 text-[16px] leading-6"><p className="font-semibold break-words">{RUN[r.action] ?? r.action}: {r.summary}</p><p className="drobny">{formatMoment(r.createdAt)}, {r.author ?? 'System'}</p></li>)}</ol>
          </details>
        )}
      </Card>
      <Radar radar={data.radar} />
    </>
  );
}
