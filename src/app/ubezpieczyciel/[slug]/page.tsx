import { notFound } from 'next/navigation';
import { Facts, PageSkeleton } from '@/components/page-skeleton';
import { getInsurers } from '@/lib/content';
import { formatPLN } from '@/lib/format';
import { comparisonPath, deductibleText, insurerPath, premiumFrom } from '@/lib/insurers';
import { pageMetadata } from '@/lib/pages';

type Props = PageProps<'/ubezpieczyciel/[slug]'>;

export const dynamicParams = false;
export const generateStaticParams = () => getInsurers().map(({ data }) => ({ slug: data.slug }));
export const generateMetadata = async ({ params }: Props) => pageMetadata(insurerPath((await params).slug));

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const insurers = getInsurers();
  const data = insurers.find((i) => i.id === slug)?.data;
  if (!data) notFound();
  const premium = premiumFrom(data);
  return (
    <PageSkeleton
      path={insurerPath(slug)}
      links={insurers
        .filter((i) => i.id !== slug)
        .map((i) => ({ href: comparisonPath(slug, i.id), label: `Porównaj z: ${i.data.productName}` }))}
    >
      <Facts
        rows={[
          ['Składka od', premium === undefined ? 'nie podano' : `${formatPLN(premium)} miesięcznie`],
          ['Suma ubezpieczenia do', formatPLN(data.sumInsuredPLN.max)],
          ['Udział własny', deductibleText(data.deductible)],
        ]}
      />
    </PageSkeleton>
  );
}
