import { getCollection } from 'astro:content';
import type { SearchableBreed } from '@/lib/search';
import { breedPath } from '@/lib/species';

/** Indeks wyszukiwarki generowany w buildzie i serializowany do propsów wyspy (bez osobnego requestu). */
export async function getSearchIndex(species?: 'dog' | 'cat'): Promise<SearchableBreed[]> {
  const breeds = await getCollection('breeds', (b) => !species || b.data.species === species);
  return breeds
    .map((b) => ({
      name: b.data.name,
      path: breedPath(b.data.species, b.data.slug),
      species: b.data.species,
      premiumMin: b.data.estimatedMonthlyPremiumPLN.min,
      premiumMax: b.data.estimatedMonthlyPremiumPLN.max,
      keywords: b.data.searchAliases.join(' '),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pl'));
}
