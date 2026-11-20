import type { CollectionEntry } from 'astro:content';

type Breed = CollectionEntry<'breeds'>;
type Condition = Breed['data']['commonConditions'][number];

/** Schorzenia posortowane malejąco wg górnej granicy kosztu leczenia. */
export function conditionsByCost(breed: Breed): Condition[] {
  return [...breed.data.commonConditions].sort(
    (a, b) => b.avgTreatmentCostPLN.max - a.avgTreatmentCostPLN.max,
  );
}

/** Najwyższy pojedynczy koszt leczenia spośród typowych schorzeń rasy. */
export function maxTreatmentCost(breed: Breed): { value: number; condition: Condition } {
  const [top] = conditionsByCost(breed);
  if (!top) throw new Error(`Rasa "${breed.id}" nie ma zdefiniowanych schorzeń.`);
  return { value: top.avgTreatmentCostPLN.max, condition: top };
}

/**
 * Linkowanie wewnętrzne:
 * 1. ręcznie wskazane relatedBreeds, które istnieją w kolekcji,
 * 2. uzupełnienie: ten sam gatunek, najbliższy riskScore, potem ta sama kategoria wielkości,
 * 3. jeśli nadal brakuje — pozostałe rasy (np. na starcie, gdy kolekcja jest mała).
 */
export function resolveRelatedBreeds(breed: Breed, all: Breed[], limit = 4): Breed[] {
  const others = all.filter((b) => b.id !== breed.id);
  const byId = new Map(others.map((b) => [b.id, b]));

  const explicit = breed.data.relatedBreeds
    .map((slug) => byId.get(slug))
    .filter((b): b is Breed => b !== undefined);

  const picked = new Set(explicit.map((b) => b.id));
  const score = (b: Breed) =>
    (b.data.species === breed.data.species ? 0 : 100) +
    Math.abs(b.data.riskScore - breed.data.riskScore) * 10 +
    (b.data.sizeCategory === breed.data.sizeCategory ? 0 : 1);

  const fallback = others
    .filter((b) => !picked.has(b.id))
    .sort((a, b) => score(a) - score(b) || a.data.name.localeCompare(b.data.name, 'pl'));

  return [...explicit, ...fallback].slice(0, limit);
}
