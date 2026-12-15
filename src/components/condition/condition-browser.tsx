'use client';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { ChoicePills } from '@/components/ui/choice';
import { SelectField } from '@/components/ui/field';
import { EmptyState } from '@/components/ui/states';
import { plural } from '@/lib/format';

interface Item { slug: string; species: 'dog' | 'cat' | 'both'; category: string; card: ReactNode }

/** Kategorie i choroby przychodzą już ułożone od najdroższej. */
export function ConditionBrowser({ items, categories }: { items: Item[]; categories: { value: string; label: string }[] }) {
  const [species, setSpecies] = useState('');
  const [category, setCategory] = useState('');
  const visible = items.filter((i) => (!species || i.species === species || i.species === 'both') && (!category || i.category === category));
  return (
    <>
      <div className="grid items-start gap-4 md:grid-cols-[auto_300px] md:justify-start md:gap-8">
        <ChoicePills legend="Zwierzę" name="choroby-gatunek" value={species} onChange={setSpecies} options={[{ value: '', label: 'Wszystkie' }, { value: 'dog', label: 'Pies' }, { value: 'cat', label: 'Kot' }]} />
        <SelectField label="Specjalizacja" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Wszystkie</option>
          {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </SelectField>
      </div>
      <p role="status" className="mt-4 text-[16px] leading-6">{visible.length} {plural(visible.length, ['choroba', 'choroby', 'chorób'])}</p>
      {visible.length === 0 && (
        <div className="mt-4">
          <EmptyState title="Brak chorób dla tego wyboru" action={<Button variant="drugi" onClick={() => { setSpecies(''); setCategory(''); }}>Wyczyść filtry</Button>}>
            Wybierz inną specjalizację albo pokaż choroby obu gatunków.
          </EmptyState>
        </div>
      )}
      {categories.map((c) => {
        const list = visible.filter((i) => i.category === c.value);
        return list.length > 0 && (
          <div key={c.value} className="mt-8">
            <h3>{c.label}</h3>
            <ul className="mt-4 grid gap-5 sm:grid-cols-2">{list.map((i) => <li key={i.slug}>{i.card}</li>)}</ul>
          </div>
        );
      })}
    </>
  );
}
