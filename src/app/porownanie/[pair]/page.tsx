import { notFound } from 'next/navigation';
import { PageSkeleton } from '@/components/page-skeleton';
import { getInsurers } from '@/lib/content';
import { COMPARISONS_HUB_PATH, allPairs, compareInsurers, pairSlug } from '@/lib/insurers';
import { pageMetadata } from '@/lib/pages';

type Props = PageProps<'/porownanie/[pair]'>;

const pairs = () => allPairs(getInsurers()).map(([a, b]) => ({ slug: pairSlug(a.id, b.id), a, b }));
const pathOf = (pair: string) => `${COMPARISONS_HUB_PATH}${pair}/`;

export const dynamicParams = false;
export const generateStaticParams = () => pairs().map(({ slug }) => ({ pair: slug }));
export const generateMetadata = async ({ params }: Props) => pageMetadata(pathOf((await params).pair));

export default async function Page({ params }: Props) {
  const { pair } = await params;
  const match = pairs().find((p) => p.slug === pair);
  if (!match) notFound();
  const { a, b } = match;
  return (
    <PageSkeleton path={pathOf(pair)}>
      <div className="overflow-x-auto" role="region" aria-label="Porównanie parametrów" tabIndex={0}>
      <table className="tabela">
        <thead>
          <tr>
            <th scope="col">Parametr</th>
            <th scope="col">{a.data.productName}</th>
            <th scope="col">{b.data.productName}</th>
          </tr>
        </thead>
        <tbody>
          {compareInsurers(a.data, b.data).map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              <td>{row.a}</td>
              <td>{row.b}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </PageSkeleton>
  );
}
