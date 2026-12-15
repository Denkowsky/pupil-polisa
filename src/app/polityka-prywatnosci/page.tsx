import { PageSkeleton } from '@/components/page-skeleton';
import { pageMetadata } from '@/lib/pages';

export const metadata = pageMetadata('/polityka-prywatnosci/');

export default function Page() {
  return <PageSkeleton path="/polityka-prywatnosci/" />;
}
