import { PageSkeleton } from '@/components/page-skeleton';
import { getInsurers } from '@/lib/content';
import { INSURERS_HUB_PATH, insurerPath } from '@/lib/insurers';
import { pageMetadata } from '@/lib/pages';

export const metadata = pageMetadata(INSURERS_HUB_PATH);

export default function Page() {
  return (
    <PageSkeleton
      path={INSURERS_HUB_PATH}
      links={getInsurers().map(({ data }) => ({ href: insurerPath(data.slug), label: data.productName }))}
    />
  );
}
