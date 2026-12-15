import Link from 'next/link';
import { JsonLd } from '@/components/json-ld';
import { PageHeader, Section } from '@/components/site/page-header';
import { CardLink } from '@/components/ui/card';
import { siteOrigin } from '@/config/site';
import { getInsurers } from '@/lib/content';
import { COMPARISONS_HUB_PATH, INSURERS_HUB_PATH, allPairs, compareInsurers, comparisonPath, countWins } from '@/lib/insurers';
import { findPage, pageMetadata } from '@/lib/pages';
import { breadcrumbNode, itemListNode } from '@/lib/schema';

export const generateMetadata = () => pageMetadata(COMPARISONS_HUB_PATH);

export default async function ComparisonsPage() {
  const pairs = allPairs(await getInsurers()).map(([{ data: a }, { data: b }]) => ({ a, b, wins: countWins(compareInsurers(a, b)), path: comparisonPath(a.slug, b.slug) }));
  const crumbs = [{ name: 'Strona główna', path: '/' }, { name: 'Porównania', path: COMPARISONS_HUB_PATH }];
  return (
    <>
      <PageHeader
        crumbs={crumbs}
        title={(await findPage(COMPARISONS_HUB_PATH))!.h1}
        lead={<>Wybierz dwie oferty i zobacz je obok siebie, parametr po parametrze. Opisy każdej z nich są w dziale <Link className="link" href={INSURERS_HUB_PATH}>Ubezpieczyciele</Link>.</>}
      />
      <Section id="lista" tone="mgla" title="Wszystkie porównania" lead="Przy każdej ofercie podajemy, ile parametrów ma korzystniejszych od drugiej.">
        <ul className="grid gap-5 md:grid-cols-2">
          {pairs.map((p) => (
            <li key={p.path}>
              <CardLink className="h-full" href={p.path}>
                <h3 className="sr-only">{p.a.productName} i {p.b.productName}</h3>
                <dl className="grid gap-2">
                  {([[p.a, p.wins.a], [p.b, p.wins.b]] as const).map(([d, wins]) => (
                    <div key={d.slug} className="flex items-baseline justify-between gap-4"><dt className="font-semibold">{d.productName}</dt><dd className="cena"><span className="sr-only">korzystniejsze parametry: </span>{wins}</dd></div>
                  ))}
                </dl>
              </CardLink>
            </li>
          ))}
        </ul>
      </Section>
      <JsonLd nodes={[breadcrumbNode(crumbs, siteOrigin), itemListNode('Porównania ubezpieczeń psów i kotów 1:1', pairs.map((p) => ({ name: `${p.a.productName} vs ${p.b.productName}`, path: p.path })), siteOrigin)]} />
    </>
  );
}
