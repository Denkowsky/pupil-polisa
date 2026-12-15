import { PageSkeleton } from '@/components/page-skeleton';
import { getInsurers } from '@/lib/content';
import { COMPARISONS_HUB_PATH, allPairs, comparisonPath } from '@/lib/insurers';
import { pageMetadata } from '@/lib/pages';

export const metadata = pageMetadata(COMPARISONS_HUB_PATH);

export default function Page() {
  return (
    <PageSkeleton
      path={COMPARISONS_HUB_PATH}
      links={allPairs(getInsurers()).map(([a, b]) => ({
        href: comparisonPath(a.id, b.id),
        label: `${a.data.productName} i ${b.data.productName}`,
      }))}
    />
  );
}
