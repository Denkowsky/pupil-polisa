import { PageSkeleton } from '@/components/page-skeleton';
import { getInsurers } from '@/lib/content';
import { PRODUCT_TYPE_LABELS, RANKING_PATH, insurerPath, rankInsurers } from '@/lib/insurers';
import { pageMetadata } from '@/lib/pages';

export const metadata = pageMetadata(RANKING_PATH);

export default function Page() {
  return (
    <PageSkeleton
      path={RANKING_PATH}
      links={rankInsurers(getInsurers()).map(({ data }) => ({
        href: insurerPath(data.slug),
        label: `${data.productName} (${PRODUCT_TYPE_LABELS[data.productType]})`,
      }))}
    />
  );
}
