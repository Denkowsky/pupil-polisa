'use client';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { ChoicePills } from '@/components/ui/choice';
import { TextField } from '@/components/ui/field';
import { EmptyState } from '@/components/ui/states';
import { plural } from '@/lib/format';
import { searchBreeds, type SearchableBreed } from '@/lib/search';
import { SPECIES, type Species } from '@/lib/species';

interface Item extends SearchableBreed { risk: number; card: ReactNode }

const SORTS = { ryzyko: 'Najwyższe ryzyko', skladka: 'Najniższa składka', nazwa: 'Nazwa A–Z' } as const;
type Sort = keyof typeof SORTS;

/** Lista ras zawężana w trakcie pisania. Bez JavaScriptu widać wszystkie rasy. */
export function BreedBrowser({ items, species }: { items: Item[]; species: Species }) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('ryzyko');
  const found = query.trim() ? searchBreeds(items, query, items.length) : items;
  const visible = [...found].sort(
    (a, b) => (sort === 'ryzyko' ? b.risk - a.risk : sort === 'skladka' ? a.premiumMin - b.premiumMin || a.premiumMax - b.premiumMax : 0) || a.name.localeCompare(b.name, 'pl'),
  );
  return (
    <>
      <div className="grid items-start gap-4 md:grid-cols-[340px_1fr] md:gap-8">
        <form role="search" onSubmit={(e) => e.preventDefault()}>
          <TextField label={`Szukaj rasy ${SPECIES[species].genitive}`} type="search" autoComplete="off" spellCheck={false} placeholder={species === 'dog' ? 'np. owczarek' : 'np. brytyjski'} value={query} onChange={(e) => setQuery(e.target.value)} />
        </form>
        <ChoicePills legend="Kolejność" name="kolejnosc" value={sort} onChange={(v) => setSort(v as Sort)} options={Object.entries(SORTS).map(([value, label]) => ({ value, label }))} />
      </div>
      <p role="status" className="mt-4 mb-4 text-[16px] leading-6">{visible.length} {plural(visible.length, ['rasa', 'rasy', 'ras'])}{query.trim() && ` dla „${query.trim()}”`}</p>
      {visible.length > 0 ? (
        <ul className="grid gap-5 sm:grid-cols-2 md:grid-cols-3">{visible.map((i) => <li key={i.path}>{i.card}</li>)}</ul>
      ) : (
        <EmptyState title="Nie mamy jeszcze tej rasy" action={<Button variant="drugi" onClick={() => setQuery('')}>Pokaż wszystkie rasy</Button>}>
          Sprawdź pisownię albo zacznij od {species === 'dog' ? 'kundelka' : 'dachowca'}: jego dane pasują do zwierząt bez rodowodu.
        </EmptyState>
      )}
    </>
  );
}
