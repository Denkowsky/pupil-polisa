import { notFound } from 'next/navigation';
import { Facts, PageSkeleton } from '@/components/page-skeleton';
import { BASIS_LABELS, breedsWithCondition, conditionPath } from '@/lib/conditions';
import { getBreeds, getConditions } from '@/lib/content';
import { formatPLNRange } from '@/lib/format';
import { pageMetadata } from '@/lib/pages';
import { breedPath } from '@/lib/species';

type Props = PageProps<'/choroby/[slug]'>;

export const dynamicParams = false;
export const generateStaticParams = () => getConditions().map(({ data }) => ({ slug: data.slug }));
export const generateMetadata = async ({ params }: Props) => pageMetadata(conditionPath((await params).slug));

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const condition = getConditions().find((c) => c.id === slug);
  if (!condition) notFound();
  const { data } = condition;
  return (
    <PageSkeleton
      path={conditionPath(slug)}
      links={breedsWithCondition(condition, getBreeds()).map((b) => ({
        href: breedPath(b.data.species, b.data.slug),
        label: b.data.name,
      }))}
    >
      <p>{data.summary}</p>
      <Facts rows={data.costBreakdown.map((c) => [c.item, `${formatPLNRange(c.costPLN)} ${BASIS_LABELS[c.basis]}`])} />
    </PageSkeleton>
  );
}
