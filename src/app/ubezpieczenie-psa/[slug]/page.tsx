import { BreedView, breedParams } from '@/views/breed';
import { pageMetadata } from '@/lib/pages';
import { breedPath } from '@/lib/species';

type Props = PageProps<'/ubezpieczenie-psa/[slug]'>;

export const dynamicParams = false;
export const generateStaticParams = () => breedParams('dog');
export const generateMetadata = async ({ params }: Props) => pageMetadata(breedPath('dog', (await params).slug));

export default async function Page({ params }: Props) {
  return <BreedView species="dog" slug={(await params).slug} />;
}
