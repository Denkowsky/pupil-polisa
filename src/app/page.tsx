import { PageSkeleton } from '@/components/page-skeleton';
import { pageMetadata } from '@/lib/pages';
import { RANKING_PATH } from '@/lib/insurers';
import { speciesHubPath } from '@/lib/species';

export const metadata = pageMetadata('/');

export default function HomePage() {
  return (
    <PageSkeleton
      path="/"
      links={[
        { href: speciesHubPath('dog'), label: 'Mam psa' },
        { href: speciesHubPath('cat'), label: 'Mam kota' },
        { href: RANKING_PATH, label: 'Zobacz ranking' },
      ]}
    />
  );
}
