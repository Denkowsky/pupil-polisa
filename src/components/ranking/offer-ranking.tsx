'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import type { BreedOption } from '@/components/home/policy-search';
import { OfferCard } from '@/components/ranking/offer-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChoicePills } from '@/components/ui/choice';
import { TextField } from '@/components/ui/field';
import { EmptyState } from '@/components/ui/states';
import { OFFER_GROUPS, ageText, mismatch, orderOffers, parseAge, parseSpecies, type Filters, type Offer } from '@/lib/offers';
import { breedPath } from '@/lib/species';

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

      {OFFER_GROUPS.map((group) => {
        const list = orderOffers(fitting.filter((o) => o.type === group.type), filters.species);
        return list.length > 0 && (
          <section key={group.type} id={group.id} aria-labelledby={`${group.id}-h`} className="kontener scroll-mt-6 py-10">
            <h2 id={`${group.id}-h`}>{group.title}</h2>
            <p className="lead mt-2">{group.lead}</p>
            <ol className="mt-6 grid gap-5">{list.map((offer, i) => <OfferCard key={offer.slug} offer={offer} position={i + 1} species={filters.species} />)}</ol>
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
