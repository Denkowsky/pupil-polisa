'use client';
import { ArrowUpRight, Check, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useId, useState } from 'react';
import type { BreedOption } from '@/components/home/policy-search';
import { Button, ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChoicePills } from '@/components/ui/choice';
import { TextField } from '@/components/ui/field';
import { Price, RankNumber, ScoreBar } from '@/components/ui/ranking';
import { EmptyState } from '@/components/ui/states';
import { OFFER_LINK_REL } from '@/config/affiliate';
import { plural } from '@/lib/format';
import { ageText, mismatch, offerPrice, orderOffers, parseAge, parseSpecies, type Filters, type Offer } from '@/lib/offers';
import { breedPath } from '@/lib/species';

const GROUPS = [
  { type: 'insurance', id: 'ubezpieczenia', title: 'Polisy kosztów leczenia', lead: 'Zwracają koszty leczenia i operacji do wysokości sumy ubezpieczenia.' },
  { type: 'vet-subscription', id: 'abonamenty', title: 'Abonamenty weterynaryjne', lead: 'Stała opłata za wizyty w placówkach partnerskich, z dodaną częścią ubezpieczeniową. To inny produkt niż polisa, więc pokazujemy go osobno.' },
] as const;

function OfferCard({ offer, position, filters }: { offer: Offer; position: number; filters: Filters }) {
  const score = offer.score[filters.species ?? 'any'];
  const price = offerPrice(offer, filters.species);
  const heading = useId();
  return (
    <li>
      <Card className="p-5 md:p-6">
        <article aria-labelledby={heading}>
          <div className="flex flex-wrap items-start gap-x-3.5 gap-y-3">
            <RankNumber>{position}</RankNumber>
            <div className="min-w-0 flex-1 basis-[180px]">
              <h3 id={heading}><Link className="no-underline hover:underline" href={`/ubezpieczyciel/${offer.slug}/`}>{offer.name}</Link></h3>
              <p className="drobny">{offer.insurer} · {offer.speciesLabel}</p>
            </div>
            <div className="basis-full pl-[50px] sm:basis-auto sm:pl-0"><Price className="sm:text-right" value={price} from period={offer.type === 'vet-subscription' ? 'miesięcznie, plus abonament' : 'miesięcznie'} /></div>
          </div>
          {offer.type === 'insurance' && (
            <div className="mt-3">
              {score === undefined ? (
                <p className="drobny">Ocena zakresu: po potwierdzeniu parametrów w OWU</p>
              ) : (
                <><p className="drobny mb-1.5">Ocena zakresu {score}/100</p><ScoreBar value={score} /></>
              )}
            </div>
          )}
          <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3 border-t border-linia pt-4 md:grid-cols-6">
            {offer.facts.map(([label, value]) => <div key={label}><dt className="drobny">{label}</dt><dd className="text-[16px] leading-6 font-semibold">{value}</dd></div>)}
          </dl>
          <div className="mt-4 grid gap-2 text-[16px] leading-6 md:grid-cols-2 md:gap-5">
            <p className="flex gap-2"><Check size={18} className="mt-[3px] shrink-0 text-szary" aria-hidden /><span><span className="sr-only">Zaleta: </span>{offer.pro}</span></p>
            <p className="flex gap-2"><TriangleAlert size={18} className="mt-[3px] shrink-0 text-czerwien" aria-hidden /><span><span className="sr-only">Ograniczenie: </span>{offer.con}</span></p>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <a className="btn btn-akcja" href={offer.url} target="_blank" rel={OFFER_LINK_REL}>Zobacz ofertę<ArrowUpRight size={18} aria-hidden /><span className="sr-only">: {offer.name} (nowa karta)</span></a>
            <ButtonLink variant="drugi" href={`/ubezpieczyciel/${offer.slug}/`}>Warunki i wyłączenia<span className="sr-only">: {offer.name}</span></ButtonLink>
          </div>
          {offer.pending.length > 0 && (
            <details className="drobny mt-3">
              <summary className="inline-flex min-h-11 items-center underline underline-offset-[3px]">Do potwierdzenia w OWU: {offer.pending.length} {plural(offer.pending.length, ['pozycja', 'pozycje', 'pozycji'])}</summary>
              <p>{offer.pending.join(', ')}. Przed zakupem porównaj je z dokumentami ubezpieczyciela.</p>
            </details>
          )}
        </article>
      </Card>
    </li>
  );
}

interface ViewProps { offers: Offer[]; breeds: BreedOption[]; params: URLSearchParams; onChange?: (changes: Record<string, string | undefined>) => void }

function RankingView({ offers, breeds, params, onChange }: ViewProps) {
  const filters: Filters = { species: parseSpecies(params.get('gatunek')), age: parseAge(params.get('wiek')) };
  const breed = breeds.find((b) => b.slug === params.get('rasa') && b.species === filters.species);
  const [ageInput, setAgeInput] = useState(params.get('wiek') ?? '');
  const ageError = ageInput.trim() && parseAge(ageInput) === undefined ? 'Podaj wiek w latach, np. 4.' : undefined;
  const fitting = offers.filter((o) => !mismatch(o, filters));
  const rejected = offers.filter((o) => mismatch(o, filters));
  const active = filters.species !== undefined || filters.age !== undefined;
  const who = [breed?.name ?? (filters.species === 'dog' ? 'Pies' : filters.species === 'cat' ? 'Kot' : undefined), filters.age !== undefined ? ageText(filters.age) : undefined].filter(Boolean).join(', ');

  return (
    <>
      <div className="kontener pt-10">
        <Card className="grid items-start gap-4 p-5 md:grid-cols-[auto_200px_1fr] md:gap-8">
          <ChoicePills
            legend="Zwierzę"
            name="gatunek"
            value={params.get('gatunek') ?? ''}
            onChange={(value) => onChange?.({ gatunek: value || undefined, rasa: undefined })}
            options={[{ value: '', label: 'Wszystkie' }, { value: 'pies', label: 'Pies' }, { value: 'kot', label: 'Kot' }]}
          />
          <TextField
            label="Wiek w latach"
            name="wiek"
            inputMode="numeric"
            autoComplete="off"
            value={ageInput}
            error={ageError}
            onChange={(event) => {
              setAgeInput(event.target.value);
              const age = parseAge(event.target.value);
              if (age !== undefined || !event.target.value.trim()) onChange?.({ wiek: age?.toString() });
            }}
          />
          <div className="md:pt-[26px] md:text-right">
            <p role="status" className="text-[16px] leading-6 md:min-h-11 md:content-center">
              {who && <strong className="font-semibold">{who}: </strong>}
              {fitting.length} z {offers.length} ofert {active ? 'pasuje' : 'w zestawieniu'}
            </p>
          </div>
          {breed && <p className="md:col-span-3">Koszty leczenia i typowe choroby: <Link className="link" href={breedPath(breed.species, breed.slug)}>{breed.name}</Link></p>}
        </Card>
      </div>

      {fitting.length === 0 && (
        <div className="kontener py-10">
          <EmptyState
            heading="h2"
            title="Żadna oferta nie pasuje do tych danych"
            action={<Button variant="drugi" onClick={() => { setAgeInput(''); onChange?.({ gatunek: undefined, wiek: undefined, rasa: undefined }); }}>Wyczyść filtry</Button>}
          >
            Oferty z naszego zestawienia mają limit wieku przy zawieraniu umowy. Poniżej zobaczysz go przy każdej z nich.
          </EmptyState>
        </div>
      )}

      {GROUPS.map((group) => {
        const list = orderOffers(fitting.filter((o) => o.type === group.type), filters.species);
        return list.length > 0 && (
          <section key={group.type} id={group.id} aria-labelledby={`${group.id}-h`} className="kontener scroll-mt-6 py-10">
            <h2 id={`${group.id}-h`}>{group.title}</h2>
            <p className="lead mt-2">{group.lead}</p>
            <ol className="mt-6 grid gap-5">{list.map((offer, i) => <OfferCard key={offer.slug} offer={offer} position={i + 1} filters={filters} />)}</ol>
          </section>
        );
      })}

      {rejected.length > 0 && (
        <section aria-labelledby="niepasujace-h" className="kontener pb-10">
          <h2 id="niepasujace-h" className="text-[20px]! leading-[26px]!">Te oferty nie pasują</h2>
          <ul className="mt-3 border-t border-linia">
            {rejected.map((o) => (
              <li key={o.slug} className="flex flex-wrap justify-between gap-x-4 border-b border-linia py-3 text-[16px] leading-6">
                <Link className="link" href={`/ubezpieczyciel/${o.slug}/`}>{o.name}</Link><span className="text-lupek">{mismatch(o, filters)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

type Props = Pick<ViewProps, 'offers' | 'breeds'>;

/** Pełna lista w HTML-u dla wyszukiwarek i na czas wczytywania; filtry z adresu dochodzą w przeglądarce. */
export function OfferRankingFallback(props: Props) {
  return <RankingView {...props} params={new URLSearchParams()} />;
}

export function OfferRanking(props: Props) {
  const params = new URLSearchParams(useSearchParams());
  return (
    <RankingView
      {...props}
      params={params}
      onChange={(changes) => {
        for (const [key, value] of Object.entries(changes)) {
          if (value === undefined) params.delete(key);
          else params.set(key, value);
        }
        const query = params.toString();
        // Filtr nie tworzy wpisu w historii: „Wstecz” wraca do poprzedniej strony.
        window.history.replaceState(null, '', query ? `?${query}` : window.location.pathname);
      }}
    />
  );
}
