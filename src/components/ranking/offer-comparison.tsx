'use client';
import { useState } from 'react';
import { OfferCard } from '@/components/ranking/offer-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/choice';
import { SelectField } from '@/components/ui/field';
import { EmptyState } from '@/components/ui/states';
import { plural } from '@/lib/format';
import { OFFER_FILTERS, OFFER_GROUPS, OFFER_SORTS, selectOffers, type Offer, type OfferFilter, type OfferSort } from '@/lib/offers';
import { SPECIES, type Species } from '@/lib/species';

/** Oferty dla jednego gatunku z filtrami zakresu i wyborem kolejności. */
export function OfferComparison({ offers, species }: { offers: Offer[]; species: Species }) {
  const [filters, setFilters] = useState<OfferFilter[]>([]);
  const [sort, setSort] = useState<OfferSort>('suma');
  const all = selectOffers(offers, species, [], sort);
  const visible = selectOffers(offers, species, filters, sort);

  return (
    <>
      <Card className="grid items-end gap-4 p-5 md:grid-cols-[1fr_340px]">
        <fieldset>
          <legend className="mb-0.5 text-[14px] leading-5 text-lupek">Pokaż tylko oferty, które mają</legend>
          <div className="flex flex-wrap gap-x-6">
            {(Object.keys(OFFER_FILTERS) as OfferFilter[]).map((key) => (
              <Checkbox key={key} checked={filters.includes(key)} onChange={(e) => setFilters(e.target.checked ? [...filters, key] : filters.filter((f) => f !== key))}>
                {OFFER_FILTERS[key]}
              </Checkbox>
            ))}
          </div>
        </fieldset>
        <SelectField label="Kolejność" value={sort} onChange={(e) => setSort(e.target.value as OfferSort)}>
          {(Object.keys(OFFER_SORTS) as OfferSort[]).map((key) => <option key={key} value={key}>{OFFER_SORTS[key].label}</option>)}
        </SelectField>
      </Card>
      <p role="status" className="mt-4 text-[16px] leading-6">{visible.length} z {all.length} {plural(all.length, ['oferty', 'ofert', 'ofert'])} dla {SPECIES[species].genitive}</p>

      {visible.length === 0 && (
        <div className="mt-4">
          <EmptyState title="Żadna oferta nie spełnia tych warunków" action={<Button variant="drugi" onClick={() => setFilters([])}>Wyczyść filtry</Button>}>
            Odznacz jeden z warunków, aby zobaczyć więcej ofert.
          </EmptyState>
        </div>
      )}
      {OFFER_GROUPS.map((group) => {
        const list = visible.filter((o) => o.type === group.type);
        return list.length > 0 && (
          <div key={group.type} className="mt-6">
            <h3>{group.title}</h3>
            {group.type === 'vet-subscription' && <p className="mt-1 max-w-[800px] text-[16px] leading-6 text-lupek">{group.lead}</p>}
            <ol className="mt-4 grid gap-5">{list.map((offer, i) => <OfferCard key={offer.slug} heading="h4" offer={offer} position={i + 1} species={species} />)}</ol>
          </div>
        );
      })}
    </>
  );
}
