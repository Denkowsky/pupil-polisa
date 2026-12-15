import Link from 'next/link';
import { getTexts } from '@/server/site-values';
import { withLogos } from '@/server/site-images';
import { Suspense } from 'react';
import { JsonLd } from '@/components/json-ld';
import { OfferRanking, OfferRankingFallback } from '@/components/ranking/offer-ranking';
import { ScoringMethod } from '@/components/ranking/scoring-method';
import { Breadcrumbs } from '@/components/ui/navigation';
import { CardLink } from '@/components/ui/card';
import { COMMISSION_NOTE } from '@/config/affiliate';
import { siteOrigin } from '@/config/site';
import { conditionPath } from '@/lib/conditions';
import { getInsurers } from '@/lib/content';
import { COMPARISONS_HUB_PATH, PRODUCT_TYPE_LABELS, RANKING_PATH, allPairs, comparisonPath, insurerPath, rankInsurers } from '@/lib/insurers';
import { toOffers } from '@/lib/offers';
import { findPage, pageMetadata } from '@/lib/pages';
import { breadcrumbNode, type JsonLdNode } from '@/lib/schema';
import { getSearchIndex } from '@/lib/searchIndex';

export const generateMetadata = () => pageMetadata(RANKING_PATH);

const STEPS = [
  { href: conditionPath('dysplazja-stawow-biodrowych'), link: 'Ile kosztuje leczenie dysplazji' },
  { href: conditionPath('zerwanie-wiezadla-krzyzowego-ccl'), link: 'Zerwanie więzadła krzyżowego' },
  { href: conditionPath('azs-atopowe-zapalenie-skory'), link: 'Atopowe zapalenie skóry' },
];

export default async function RankingPage() {
  const t = await getTexts();
  const steps = ([1, 2, 3] as const).map((n) => ({ ...STEPS[n - 1]!, title: t(`ranking.wybor.tytul${n}`), text: t(`ranking.wybor.tekst${n}`) }));
  const insurers = rankInsurers(await getInsurers());
  const offers = await withLogos(toOffers(insurers));
  const breeds = getSearchIndex().map((b) => ({ name: b.name, species: b.species, slug: b.path.split('/').at(-2)! }));
  const page = (await findPage(RANKING_PATH))!;
  const crumbs = [{ name: 'Strona główna', path: '/' }, { name: 'Ranking ubezpieczeń', path: RANKING_PATH }];
  const list = (type: 'insurance' | 'vet-subscription', id: string, name: string): JsonLdNode => {
    const items = insurers.filter((i) => i.data.productType === type);
    return {
      '@type': 'ItemList',
      '@id': new URL(`${RANKING_PATH}#${id}`, siteOrigin).href,
      name,
      numberOfItems: items.length,
      itemListElement: items.map(({ data }, i) => {
        const url = new URL(insurerPath(data.slug), siteOrigin).href;
        return { '@type': 'ListItem', position: i + 1, url, item: { '@type': 'FinancialProduct', name: data.productName, category: PRODUCT_TYPE_LABELS[data.productType], provider: { '@type': 'Organization', name: data.insurerName }, url } };
      }),
    };
  };

  return (
    <>
      <div className="kontener pt-6">
        <Breadcrumbs items={crumbs} />
        <h1 className="mt-6">{page.h1}</h1>
        <p className="lead mt-4">{t('ranking.start.lead')}</p>
        <p className="mt-3 max-w-[800px] text-[16px] leading-6">{COMMISSION_NOTE} <Link className="link" href="#jak-liczymy">Jak liczymy ranking</Link></p>
      </div>

      <Suspense fallback={<OfferRankingFallback offers={offers} breeds={breeds} />}>
        <OfferRanking offers={offers} breeds={breeds} />
      </Suspense>

      <section id="jak-liczymy" aria-labelledby="jak-liczymy-h" className="sekcja sekcja-mgla scroll-mt-0">
        <div className="kontener"><h2 id="jak-liczymy-h" className="mb-4">{t('ranking.wybor.zasady')}</h2><ScoringMethod /></div>
      </section>

      <section aria-labelledby="jak-wybrac-h" className="sekcja">
        <div className="kontener">
          <h2 id="jak-wybrac-h">{t('ranking.wybor.tytul')}</h2>
          <p className="lead mt-2">{t('ranking.wybor.lead')}</p>
          <ol className="mt-6 grid gap-5 md:grid-cols-3">
            {steps.map((step, i) => (
              <li key={step.href} className="karta flex flex-col">
                <p className="drobny">Krok {i + 1}</p>
                <h3 className="mt-1">{step.title}</h3>
                <p className="mt-1.5 mb-4 text-[16px] leading-[26px]">{step.text}</p>
                <Link className="link mt-auto text-[16px]" href={step.href}>{step.link}</Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="porownania-h" className="sekcja sekcja-mgla">
        <div className="kontener">
          <h2 id="porownania-h">{t('ranking.wybor.pary')}</h2>
          <p className="lead mt-2">{t('ranking.wybor.paryLead')}</p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {allPairs(insurers).map(([a, b]) => (
              <li key={a.id + b.id}><CardLink className="h-full px-5 py-4 text-[16px] leading-6 font-semibold" href={comparisonPath(a.id, b.id)}>{a.data.productName} i {b.data.productName}</CardLink></li>
            ))}
          </ul>
          <p className="mt-5"><Link className="link" href={COMPARISONS_HUB_PATH}>Wszystkie porównania</Link></p>
        </div>
      </section>
      <JsonLd nodes={[breadcrumbNode(crumbs, siteOrigin), list('insurance', 'ubezpieczenia', 'Ranking ubezpieczeń kosztów leczenia psa i kota'), list('vet-subscription', 'abonamenty', 'Abonamenty weterynaryjne dla psa i kota')]} />
    </>
  );
}
