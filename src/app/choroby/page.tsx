import { PageSkeleton } from '@/components/page-skeleton';
import { CONDITIONS_HUB_PATH, conditionPath } from '@/lib/conditions';
import { getConditions } from '@/lib/content';
import { pageMetadata } from '@/lib/pages';

export const metadata = pageMetadata(CONDITIONS_HUB_PATH);

export default function Page() {
  return (
    <PageSkeleton
      path={CONDITIONS_HUB_PATH}
      links={getConditions().map(({ data }) => ({ href: conditionPath(data.slug), label: data.name }))}
    />
  );
}
