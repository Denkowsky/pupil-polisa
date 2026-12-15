import { BreedView, breedParams } from '@/views/breed';
import { pageMetadata } from '@/lib/pages';
import { breedPath } from '@/lib/species';

type Props = PageProps<'/ubezpieczenie-kota/[slug]'>;

export const dynamicParams = false;
export const generateStaticParams = () => breedParams('cat');
export const generateMetadata = async ({ params }: Props) => pageMetadata(breedPath('cat', (await params).slug));

export default async function Page({ params }: Props) {
  return <BreedView species="cat" slug={(await params).slug} />;
}
