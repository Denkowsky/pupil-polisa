import { PageSkeleton } from '@/components/page-skeleton';
import { pageMetadata } from '@/lib/pages';

export const metadata = pageMetadata('/metodologia/');

export default function Page() {
  return <PageSkeleton path="/metodologia/" />;
}
