'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChoicePills } from '@/components/ui/choice';
import { SelectField, TextField } from '@/components/ui/field';
import { useFormErrors, type Rules } from '@/components/ui/use-form-errors';
import { parseAge } from '@/lib/offers';

export interface BreedOption { slug: string; name: string; species: 'dog' | 'cat' }

/** Bez JavaScriptu formularz działa jak zwykłe zapytanie GET do rankingu. */
export function PolicySearch({ breeds, button }: { breeds: BreedOption[]; button: string }) {
  const router = useRouter();
  const [species, setSpecies] = useState('pies');
  const dog = species === 'pies';

  const rules = useMemo<Rules>(
    () => ({ wiek: (v) => (parseAge(v) === undefined ? `Podaj wiek ${dog ? 'psa' : 'kota'} w latach, np. 4.` : undefined) }),
    [dog],
  );
  const go = useCallback(
    (data: FormData) => {
      const params = new URLSearchParams();
      for (const key of ['gatunek', 'rasa', 'wiek']) {
        const value = String(data.get(key) ?? '').trim();
        if (value) params.set(key, value);
      }
      router.push(`/ranking/?${params}`);
    },
    [router],
  );
  const { errors, announcement, formProps } = useFormErrors(rules, go);

  return (
    <form action="/ranking/" method="get" aria-label="Wyszukiwarka polis" className="grid gap-3 rounded-panel bg-white p-4 text-atrament" {...formProps}>
      <ChoicePills legend="Zwierzę" hideLegend name="gatunek" value={species} onChange={setSpecies} options={[{ value: 'pies', label: 'Pies' }, { value: 'kot', label: 'Kot' }]} />
      <SelectField key={species} label="Rasa" name="rasa" defaultValue="">
        <option value="">Inna rasa lub nie wiem</option>
        {breeds.filter((b) => b.species === (dog ? 'dog' : 'cat')).map((b) => <option key={b.slug} value={b.slug}>{b.name}</option>)}
      </SelectField>
      <TextField label="Wiek w latach" name="wiek" inputMode="numeric" autoComplete="off" enterKeyHint="search" required hint={`Wpisz 0, jeśli ${dog ? 'pies' : 'kot'} nie ma jeszcze roku.`} error={errors.wiek} />
      <Button type="submit" className="mt-1">{button}</Button>
      <p aria-live="polite" className="sr-only">{announcement}</p>
    </form>
  );
}
