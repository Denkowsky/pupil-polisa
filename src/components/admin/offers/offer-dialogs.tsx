'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/choice';
import { Dialog } from '@/components/ui/dialog';
import { hasNewVersion, publishBlockers, type AdminOffer, type OfferVersion } from '@/lib/offer-input';
import { canPublish, formatMoment, offerChanges, offerRows, type Change } from '@/lib/offer-review';
import { TaskMessages, useTask } from '../panel-context';

export interface Step { slug: string; revision: number; action: 'publish' | 'archive' }
const stepOf = (offer: AdminOffer, action: Step['action']): Step => ({ slug: offer.slug, revision: offer.revision, action });

export function Rows({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <dl className="text-[16px] leading-6">
      {rows.map((r) => <div key={r.label} className="grid gap-x-5 border-b border-linia py-2.5 sm:grid-cols-[220px_1fr]"><dt className="text-lupek">{r.label}</dt><dd className="min-w-0 break-words whitespace-pre-line">{r.value}</dd></div>)}
    </dl>
  );
}

export function Changes({ changes }: { changes: Change[] }) {
  if (changes.length === 0) return <p className="text-[16px] leading-6 text-lupek">Warunki są takie same jak na stronie.</p>;
  return (
    <ul className="text-[16px] leading-6">
      {changes.map((c) => (
        <li key={c.label} className="border-b border-linia py-2.5">
          <p className="font-semibold">{c.label}</p>
          <dl className="mt-1 grid gap-x-5 gap-y-1 sm:grid-cols-2">
            <div className="min-w-0"><dt className="drobny">Było</dt><dd className="break-words whitespace-pre-line text-lupek">{c.before}</dd></div>
            <div className="min-w-0"><dt className="drobny">Jest</dt><dd className="break-words whitespace-pre-line">{c.after}</dd></div>
          </dl>
        </li>
      ))}
    </ul>
  );
}

interface PublicationProps { offer: AdminOffer; action: Step['action']; onClose: () => void; onConfirm: (steps: Step[]) => Promise<void> }

/** Okno kontrolne przed publikacją albo wycofaniem jednej oferty. */
export function PublicationDialog({ offer, action, onClose, onConfirm }: PublicationProps) {
  const { busy, error, run } = useTask();
  const publish = action === 'publish';
  const changes = offerChanges(offer);
  return (
    <Dialog
      open
      wide
      title={publish ? `Opublikować wersję ${offer.revision}?` : 'Wycofać ofertę?'}
      onClose={onClose}
      canClose={() => !busy}
      footer={
        <>
          <Button variant="drugi" onClick={() => !busy && onClose()}>Anuluj</Button>
          <Button busy={busy} busyLabel={publish ? 'Publikuję…' : 'Wycofuję…'} onClick={() => void run(() => onConfirm([stepOf(offer, action)]))}>{publish ? 'Opublikuj' : 'Wycofaj'}</Button>
        </>
      }
    >
      <div className="grid gap-5">
        <TaskMessages error={error} />
        <p>
          <strong className="font-semibold">{offer.input.productName}</strong>, {offer.input.insurerName}.{' '}
          {publish ? 'Sprawdź link i warunki. Po publikacji zobaczą je wszyscy.' : 'Oferta zniknie z rankingu, porównań i stron ras, a jej podstrona przestanie działać. Historia zostanie w panelu i ofertę można opublikować ponownie.'}
        </p>
        <p className="text-[16px] leading-6"><span className="text-lupek">Link: </span><a className="link break-all" href={offer.input.affiliateUrl} target="_blank" rel="nofollow noopener">{offer.input.affiliateUrl}<span className="sr-only"> (nowa karta)</span></a></p>
        {publish && changes && offer.status === 'published' && <div><h3 className="mb-1">Co się zmieni na stronie</h3><Changes changes={changes} /></div>}
        {publish && <details><summary className="inline-flex min-h-11 items-center text-szary underline underline-offset-[3px]">Wszystkie warunki tej wersji</summary><Rows rows={offerRows(offer.slug, offer.input, offer.validUntil)} /></details>}
      </div>
    </Dialog>
  );
}

/** Kilka sprawdzonych zmian naraz: nowe oferty, nowe wersje i wycofania. Zapisuje się całość albo nic. */
export function PackageDialog({ offers, onClose, onConfirm }: { offers: AdminOffer[]; onClose: () => void; onConfirm: (steps: Step[]) => Promise<void> }) {
  const { busy, error, run } = useTask();
  const waiting = offers.filter(hasNewVersion);
  const [chosen, setChosen] = useState<Record<string, Step['action']>>(() => Object.fromEntries(waiting.filter((o) => canPublish(o)).map((o) => [o.slug, 'publish' as const])));
  const toggle = (slug: string, action: Step['action'], on: boolean) =>
    setChosen((old) => {
      const { [slug]: _removed, ...rest } = old;
      return on ? { ...rest, [slug]: action } : rest;
    });
  const steps = offers.filter((o) => chosen[o.slug]).map((o) => stepOf(o, chosen[o.slug]!));
  const groups = [
    { title: 'Nowe oferty', action: 'publish' as const, items: waiting.filter((o) => o.status === 'draft') },
    { title: 'Nowe wersje', action: 'publish' as const, items: waiting.filter((o) => o.status === 'published') },
    { title: 'Wycofania', action: 'archive' as const, items: offers.filter((o) => o.status === 'published') },
  ];
  return (
    <Dialog
      open
      wide
      title="Opublikuj pakiet zmian"
      onClose={onClose}
      canClose={() => !busy}
      footer={
        <>
          <Button variant="drugi" onClick={() => !busy && onClose()}>Anuluj</Button>
          <Button busy={busy} busyLabel="Zapisuję…" aria-disabled={steps.length === 0 || undefined} onClick={() => steps.length > 0 && void run(() => onConfirm(steps))}>Zastosuj zmiany: {steps.length}</Button>
        </>
      }
    >
      <div className="grid gap-6">
        <p>Zaznacz sprawdzone zmiany. Zapiszą się wszystkie naraz, a jeśli ktoś w międzyczasie zmieni którąś ofertę, żadna nie trafi na stronę.</p>
        <TaskMessages error={error} />
        {groups.map((g) => (
          <section key={g.title} aria-label={g.title}>
            <h3>{g.title}: {g.items.filter((o) => chosen[o.slug] === g.action).length} z {g.items.length}</h3>
            {g.items.length === 0 && <p className="mt-1 text-[16px] leading-6 text-lupek">Nie ma nic do wyboru.</p>}
            <ul className="mt-2">
              {g.items.map((o) => {
                const blockers = g.action === 'publish' ? publishBlockers(o.input, o.validUntil) : [];
                const changes = g.action === 'publish' ? offerChanges(o) : null;
                return (
                  <li key={o.slug} className="border-t border-linia py-2">
                    <Checkbox checked={chosen[o.slug] === g.action} disabled={blockers.length > 0} onChange={(e) => toggle(o.slug, g.action, e.target.checked)}>
                      {o.input.productName}<span className="text-lupek">, {o.input.insurerName}{g.action === 'publish' && `, wersja ${o.revision}`}</span>
                    </Checkbox>
                    {blockers.length > 0 && <p className="drobny pl-[34px]">{blockers.join(' ')}</p>}
                    {changes && changes.length > 0 && (
                      <details className="pl-[34px]"><summary className="drobny inline-flex min-h-9 items-center underline underline-offset-[3px]">Zmienione pola: {changes.length}</summary><Changes changes={changes} /></details>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </Dialog>
  );
}

export function HistoryDialog({ offer, versions, onClose }: { offer: AdminOffer; versions: OfferVersion[]; onClose: () => void }) {
  return (
    <Dialog open wide title={`Wersje: ${offer.input.productName}`} onClose={onClose}>
      <ol className="border-t border-linia">
        {versions.map((v) => (
          <li key={v.version} className="border-b border-linia py-4">
            <h3>Wersja {v.version}{offer.status === 'published' && offer.publishedRevision === v.version && ', teraz na stronie'}</h3>
            <p className="drobny mt-0.5">Zapisano {formatMoment(v.createdAt)}, {v.author ?? 'przeniesienie do bazy'}. {v.publishedAt ? `Opublikowano ${formatMoment(v.publishedAt)}.` : 'Szkic, niepublikowana.'}</p>
            <details><summary className="inline-flex min-h-11 items-center text-[16px] text-szary underline underline-offset-[3px]">Wszystkie warunki<span className="sr-only"> wersji {v.version}</span></summary><Rows rows={offerRows(offer.slug, v.input, v.validUntil)} /></details>
          </li>
        ))}
      </ol>
    </Dialog>
  );
}
