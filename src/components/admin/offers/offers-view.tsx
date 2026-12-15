'use client';
import { ArrowUpRight, Info, Plus, RefreshCw, TriangleAlert } from 'lucide-react';
import Image from 'next/image';
import { useMemo, useState } from 'react';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SelectField, TextField } from '@/components/ui/field';
import { EmptyState, LoadingRows } from '@/components/ui/states';
import { deductibleText, insurerPath, PRODUCT_TYPE_LABELS, premiumText, speciesText, sumText } from '@/lib/insurers';
import { hasNewVersion, parseOffer, publishBlockers, type AdminOffer, type OfferInput, type OfferVersion } from '@/lib/offer-input';
import { OFFER_VIEWS, canPublish, formatMoment, needsAction, onlyNotes, reviewOffer, type OfferView, type ReviewedOffer } from '@/lib/offer-review';
import { normalizeForSearch } from '@/lib/search';
import { api } from '../api';
import { TaskMessages, useLoaded, usePanel, useTask } from '../panel-context';
import { HistoryDialog, PackageDialog, PublicationDialog, type Step } from './offer-dialogs';
import { OfferEditor } from './offer-editor';

const STATUS = { draft: 'szkic', published: 'opublikowane', archived: 'wycofane' } as const;

function Counter({ label, value, note }: { label: string; value: number; note: string }) {
  return <div className="border-linia max-sm:border-b max-sm:py-3 max-sm:last:border-0"><dt className="text-[14px] leading-5 text-lupek">{label}</dt><dd><span className="cena">{value}</span><span className="drobny block">{note}</span></dd></div>;
}

interface CardProps { item: ReviewedOffer; admin: boolean; busy: boolean; onEdit: () => void; onHistory: () => void; onPublication: (action: Step['action']) => void }

function OfferCard({ item: { offer, issues }, admin, busy, onEdit, onHistory, onPublication }: CardProps) {
  const d = parseOffer(offer.slug, offer.input);
  const action = needsAction(issues);
  const blockers = offer.status === 'published' && offer.revision === offer.publishedRevision ? [] : publishBlockers(offer.input, offer.validUntil);
  const name = <span className="sr-only">: {d.productName}</span>;
  return (
    <Card className="p-5 md:p-6">
      <article aria-label={d.productName}>
        <div className="flex flex-wrap items-start gap-x-3.5 gap-y-3">
          {offer.logo ? <span className="relative h-11 w-[88px] shrink-0 rounded-numer border border-linia bg-white"><Image src={offer.logo} alt="" fill sizes="88px" className="object-contain p-1.5" /></span> : <span className="grid size-11 shrink-0 place-content-center rounded-numer bg-srebro font-display text-[16px] font-bold text-szary" aria-hidden>{d.mark}</span>}
          <div className="min-w-0 flex-1 basis-[200px]"><h2 className="text-[20px]! leading-[26px]!">{d.productName}</h2><p className="drobny">{d.insurerName}. {PRODUCT_TYPE_LABELS[d.productType]}. {speciesText(d.species)}</p></div>
          {offer.publishedExpired ? <Badge tone="jasna"><TriangleAlert size={16} className="text-czerwien" aria-hidden />Wygasła</Badge> : <StatusBadge status={STATUS[offer.status]} />}
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3 border-t border-linia pt-4 md:grid-cols-4">
          {[
            ['Składka miesięcznie', premiumText(d) ?? 'nie podano'],
            ['Suma ubezpieczenia', sumText(d.sumInsuredPLN)],
            ['Udział własny', deductibleText(d.deductible)],
            ['Ważna do', offer.validUntil ? formatMoment(offer.validUntil) : 'nie podano'],
          ].map(([label, value]) => <div key={label}><dt className="drobny">{label}</dt><dd className="text-[16px] leading-6 font-semibold">{value}</dd></div>)}
        </dl>

        <p className="mt-4 text-[16px] leading-6">
          Szkic: wersja {offer.revision}. Na stronie: {offer.status === 'published' && !offer.publishedExpired ? `wersja ${offer.publishedRevision}` : 'brak'}.
          {hasNewVersion(offer) && <strong className="font-semibold"> Nowa wersja czeka na publikację.</strong>}
          <span className="drobny block">Ostatni zapis: {formatMoment(offer.savedAt)}</span>
        </p>

        {issues.length > 0 && (
          <details className="mt-2 text-[16px] leading-6">
            <summary className="inline-flex min-h-11 items-center gap-2 underline underline-offset-[3px]">{action ? <TriangleAlert size={18} className="text-czerwien" aria-hidden /> : <Info size={18} className="text-szary" aria-hidden />}{action ? 'Do sprawdzenia' : 'Informacje'}: {issues.length}</summary>
            <ul className="grid list-disc gap-1 pl-5">{issues.map((i) => <li key={i.message}>{i.message}{i.severity === 'note' && action && <span className="text-lupek"> (informacja)</span>}</li>)}</ul>
          </details>
        )}
        {blockers.length > 0 && <p className="mt-2 text-[16px] leading-6 text-lupek">Przed publikacją: {blockers.join(' ')}</p>}

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-linia pt-4">
          <Button variant="drugi" size="maly" onClick={onEdit}>Edytuj{name}</Button>
          <Button variant="drugi" size="maly" busy={busy} busyLabel="Wczytuję…" onClick={onHistory}>Wersje{name}</Button>
          {offer.status === 'published' && !offer.publishedExpired && <a className="btn btn-tekst btn-maly" href={insurerPath(offer.slug)} target="_blank">Zobacz na stronie<ArrowUpRight size={16} aria-hidden /><span className="sr-only">: {d.productName} (nowa karta)</span></a>}
          {admin && (
            <span className="flex flex-wrap gap-2 sm:ml-auto">
              {offer.status === 'published' && <Button variant="drugi" size="maly" onClick={() => onPublication('archive')}>Wycofaj{name}</Button>}
              {canPublish(offer) && <Button variant="drugi" size="maly" onClick={() => onPublication('publish')}>Opublikuj wersję {offer.revision}{name}</Button>}
            </span>
          )}
        </div>
      </article>
    </Card>
  );
}

type Open =
  | { kind: 'edit'; offer?: AdminOffer }
  | { kind: 'publication'; offer: AdminOffer; action: Step['action'] }
  | { kind: 'package' }
  | { kind: 'history'; offer: AdminOffer; versions: OfferVersion[] };

export function OffersView() {
  const { user } = usePanel();
  const admin = user?.role === 'admin';
  const { data, busy: loading, error: loadError, reload } = useLoaded(async () => (await api<{ offers: AdminOffer[] }>('offers')).offers);
  const { busy, error, success, run, announce } = useTask();
  const [query, setQuery] = useState('');
  const [view, setView] = useState<OfferView>('all');
  const [open, setOpen] = useState<Open | null>(null);

  const reviewed = useMemo<ReviewedOffer[]>(() => (data ?? []).map((offer) => ({ offer, issues: reviewOffer(offer) })), [data]);
  const count = (v: OfferView) => reviewed.filter(OFFER_VIEWS[v].match).length;
  const activeCount = reviewed.filter((r) => r.offer.status !== 'archived').length;
  const wanted = normalizeForSearch(query);
  const visible = reviewed.filter((r) => OFFER_VIEWS[view].match(r) && normalizeForSearch(`${r.offer.input.insurerName} ${r.offer.input.productName} ${r.offer.input.distributor ?? ''}`).includes(wanted));
  const close = () => setOpen(null);

  const save = async (input: OfferInput, validUntil: string | null, offer?: AdminOffer) => {
    const result = await api<{ revision: number }>('offers', { action: 'save', input, validUntil, ...(offer && { existing: { slug: offer.slug, revision: offer.revision } }) });
    close();
    await reload();
    announce(`Zapisano szkic: ${input.productName}, wersja ${result.revision}. Strona pokazuje dotychczasowe warunki.`);
  };
  const publish = async (steps: Step[]) => {
    await api('offers', { action: 'publication', steps });
    close();
    await reload();
    const published = steps.filter((s) => s.action === 'publish').length;
    announce([published && `Opublikowano: ${published}.`, steps.length - published && `Wycofano: ${steps.length - published}.`].filter(Boolean).join(' '));
  };

  if (!data) return loading ? <LoadingRows rows={4} label="Wczytuję oferty" /> : <div className="grid justify-items-start gap-4"><TaskMessages error={loadError} /><Button variant="drugi" onClick={() => void reload()}>Spróbuj ponownie</Button></div>;

  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setOpen({ kind: 'edit' })}><Plus size={18} aria-hidden />Dodaj ofertę</Button>
        {admin && <Button variant="drugi" onClick={() => setOpen({ kind: 'package' })}>Opublikuj pakiet zmian</Button>}
      </div>
      <TaskMessages error={error || loadError} success={success} />

      <Card>
        <dl className="grid gap-x-5 sm:grid-cols-3">
          <Counter label="Opublikowane" value={count('published')} note="Widoczne na stronie" />
          <Counter label="Nowe wersje" value={count('pending')} note="Szkice do sprawdzenia" />
          <Counter label="Wycofane" value={count('archived')} note="Z zachowaną historią" />
        </dl>
        <div className="mt-5 border-t border-linia pt-5">
          <h2 className="text-[20px]! leading-[26px]!">Kontrola jakości</h2>
          <p className="mt-1 text-[16px] leading-6">Do sprawdzenia: {count('review')} z {activeCount}. Tylko uwagi: {reviewed.filter((r) => r.offer.status !== 'archived' && onlyNotes(r.issues)).length}. To podpowiedzi do ręcznej kontroli, nie błędy produktu.</p>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Pokaż oferty do sprawdzenia">
            {(['review', 'costs', 'freshness', 'links', 'notes'] as const).map((v) => <button key={v} type="button" className="pigulka" aria-pressed={view === v} onClick={() => setView(view === v ? 'all' : v)}>{OFFER_VIEWS[v].label}: {count(v)}</button>)}
          </div>
        </div>
      </Card>

      <div className="grid items-end gap-4 sm:grid-cols-[1fr_240px_auto]">
        <TextField label="Szukaj oferty" type="search" name="szukaj" autoComplete="off" placeholder="np. PZU" value={query} onChange={(e) => setQuery(e.target.value)} />
        <SelectField label="Status" name="status" value={view} onChange={(e) => setView(e.target.value as OfferView)}>{Object.entries(OFFER_VIEWS).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}</SelectField>
        <div><Button variant="drugi" busy={loading} busyLabel="Wczytuję…" onClick={() => void reload()}><RefreshCw size={18} aria-hidden />Odśwież</Button></div>
      </div>
      <p role="status" className="text-[16px] leading-6">Oferty: {visible.length} z {reviewed.length}</p>

      {visible.length === 0 ? (
        <EmptyState heading="h2" title={reviewed.length === 0 ? 'Nie ma jeszcze ofert' : 'Brak ofert w tym widoku'} action={reviewed.length > 0 && <Button variant="drugi" onClick={() => { setQuery(''); setView('all'); }}>Pokaż wszystkie</Button>}>
          {reviewed.length === 0 ? 'Dodaj pierwszą ofertę. Zapisze się jako szkic.' : 'Zmień status albo szukaną nazwę.'}
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-5">
          {visible.map((item) => (
            <li key={item.offer.slug}>
              <OfferCard
                item={item}
                admin={admin}
                busy={busy}
                onEdit={() => setOpen({ kind: 'edit', offer: item.offer })}
                onHistory={() => void run(async () => setOpen({ kind: 'history', offer: item.offer, versions: (await api<{ history: OfferVersion[] }>('offers', undefined, `?slug=${item.offer.slug}`)).history }))}
                onPublication={(action) => setOpen({ kind: 'publication', offer: item.offer, action })}
              />
            </li>
          ))}
        </ul>
      )}

      {open?.kind === 'edit' && <OfferEditor offer={open.offer} onClose={close} onSave={(input, validUntil) => save(input, validUntil, open.offer)} />}
      {open?.kind === 'publication' && <PublicationDialog offer={open.offer} action={open.action} onClose={close} onConfirm={publish} />}
      {open?.kind === 'package' && <PackageDialog offers={data} onClose={close} onConfirm={publish} />}
      {open?.kind === 'history' && <HistoryDialog offer={open.offer} versions={open.versions} onClose={close} />}
    </div>
  );
}
