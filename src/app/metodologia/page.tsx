import { PageSkeleton } from '@/components/page-skeleton';
import { ScoringMethod } from '@/components/ranking/scoring-method';
import { pageMetadata } from '@/lib/pages';

export const metadata = pageMetadata('/metodologia/');

export default function Page() {
  return (
    <PageSkeleton path="/metodologia/">
      <h2 id="ocena" className="mt-4">Jak liczymy ranking</h2>
      <ScoringMethod />
    </PageSkeleton>
  );
}
