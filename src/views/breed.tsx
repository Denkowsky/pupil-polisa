import { notFound } from 'next/navigation';
import { Facts, PageSkeleton } from '@/components/page-skeleton';
import { conditionsByCost, resolveRelatedBreeds } from '@/lib/breeds';
import { getBreeds } from '@/lib/content';
import { formatPLNRange } from '@/lib/format';
import { breedPath, type Species } from '@/lib/species';

export const breedParams = (species: Species) =>
  getBreeds()
    .filter((b) => b.data.species === species)
    .map((b) => ({ slug: b.data.slug }));

export function BreedView({ species, slug }: { species: Species; slug: string }) {
  const breeds = getBreeds();
  const breed = breeds.find((b) => b.id === slug && b.data.species === species);
  if (!breed) notFound();
  const { data } = breed;
  return (
    <PageSkeleton
      path={breedPath(species, slug)}
      links={resolveRelatedBreeds(breed, breeds).map((b) => ({
        href: breedPath(b.data.species, b.data.slug),
        label: b.data.name,
      }))}
    >
      <Facts
        rows={[
          ['Szacowana składka', `${formatPLNRange(data.estimatedMonthlyPremiumPLN)} miesięcznie`],
          ['Ryzyko', `${data.riskScore}/5`],
          ['Długość życia', data.avgLifespan],
        ]}
      />
      <h2>Najczęstsze choroby</h2>
      <Facts rows={conditionsByCost(breed).map((c) => [c.name, formatPLNRange(c.avgTreatmentCostPLN)])} />
    </PageSkeleton>
  );
}
