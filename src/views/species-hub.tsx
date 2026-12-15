import { PageSkeleton } from '@/components/page-skeleton';
import { getSearchIndex } from '@/lib/searchIndex';
import { speciesHubPath, type Species } from '@/lib/species';

export function SpeciesHubView({ species }: { species: Species }) {
  return (
    <PageSkeleton
      path={speciesHubPath(species)}
      links={getSearchIndex(species).map((b) => ({ href: b.path, label: b.name }))}
    />
  );
}
