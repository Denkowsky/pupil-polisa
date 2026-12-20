import { Check } from 'lucide-react';
import { getTexts } from '@/server/site-values';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { OfferButton, PendingMark, PendingNotice } from '@/components/insurer/insurer-parts';
import { JsonLd } from '@/components/json-ld';
import { PageHeader, Section } from '@/components/site/page-header';
import { Accordion } from '@/components/ui/accordion';
import { ButtonLink } from '@/components/ui/button';
import { Card, CardLink } from '@/components/ui/card';
import { StackTable } from '@/components/ui/stack-table';
import { COMMISSION_NOTE } from '@/config/affiliate';
import { siteOrigin } from '@/config/site';
import { getInsurers } from '@/lib/content';
import { plural } from '@/lib/format';
import { COMPARISONS_HUB_PATH, PRODUCT_TYPE_LABELS, allPairs, compareInsurers, comparisonFaq, comparisonPath, countWins, differenceSummary, insurerPath, pairSlug } from '@/lib/insurers';
import { findPage, pageMetadata } from '@/lib/pages';
import { absoluteUrl, breadcrumbNode, faqNode, webPageNode } from '@/lib/schema';

type Props = PageProps<'/porownanie/[pair]'>;

const pairs = async () => allPairs(await getInsurers()).map(([a, b]) => ({ slug: pairSlug(a.id, b.id), a: a.data, b: b.data }));
const pathOf = (pair: string) => `${COMPARISONS_HUB_PATH}${pair}/`;

export const generateStaticParams = async () => (await pairs()).map(({ slug }) => ({ pair: slug }));
export const generateMetadata = async ({ params }: Props) => pageMetadata(pathOf((await params).pair));

export default async function ComparisonPage({ params }: Props) {
  const { pair } = await params;
  const t = await getTexts();
  const all = await pairs();
  const match = all.find((p) => p.slug === pair);
  if (!match) notFound();
  const { a, b } = match;
  const page = (await findPage(pathOf(pair)))!;
  const rows = compareInsurers(a, b);
  const wins = countWins(rows);
  const faq = comparisonFaq(a, b);
  const others = all.filter((p) => p.slug !== pair && [p.a.slug, p.b.slug].some((s) => s === a.slug || s === b.slug));
  const crumbs = [{ name: 'Strona główna', path: '/' }, { name: 'Porównania', path: COMPARISONS_HUB_PATH }, { name: `${a.productName} i ${b.productName}`, path: page.path }];

  return (
    <>
      <PageHeader crumbs={crumbs} title={page.h1} lead={t('porownanie.lead')}>
        <ul className="mt-6 grid gap-5 sm:grid-cols-2">
          {([[a, wins.a], [b, wins.b]] as const).map(([d, count]) => (
            <li key={d.slug}>
              <CardLink className="flex h-full min-w-0 items-center justify-between gap-4" href={insurerPath(d.slug)}>
                <span className="min-w-0"><span className="block font-display text-[20px] leading-[26px] font-bold">{d.productName}</span><span className="drobny block">{PRODUCT_TYPE_LABELS[d.productType]}</span></span>
                <span className="min-w-0 text-right"><span className="cena block">{count}</span><span className="drobny block">{plural(count, ['korzystniejszy parametr', 'korzystniejsze parametry', 'korzystniejszych parametrów'])}</span></span>
              </CardLink>
            </li>
          ))}
        </ul>
      </PageHeader>

      <Section id="roznice" tone="mgla" title={t('porownanie.roznice')}>
        <Card><ul className="grid max-w-[860px] gap-3">{differenceSummary(a, b).map((s) => <li key={s} className="flex gap-2.5"><Check size={18} className="mt-[5px] shrink-0 text-szary" aria-hidden />{s}</li>)}</ul></Card>
      </Section>

      <Section id="parametry" title={t('porownanie.parametry')}>
        <PendingNotice insurers={[a, b]} />
        <div className="mt-5">
          <StackTable
            caption={`Porównanie parametrów: ${a.productName} i ${b.productName}`}
            columns={['Parametr', a.productName, b.productName]}
            className="sm:table-fixed"
            rows={rows.map((r) => ({
              key: r.key,
              header: <>{r.label}{r.pending && <PendingMark />}</>,
              cells: ([['a', r.noteA], ['b', r.noteB]] as const).map(([side, note]) => <div key={side} className="inline-block">{
                r.winner === side ? (
                  <span className="inline-flex items-start gap-1.5 font-semibold"><Check size={18} className="mt-[3px] shrink-0 text-szary" aria-hidden /><span className="self-baseline">{r[side]}<span className="sr-only"> (korzystniej)</span></span></span>
                ) : r[side]}{note && <span className="drobny block">{note}</span>}</div>,
              ),
            }))}
          />
        </div>
        <p className="drobny mt-3 flex items-center gap-1.5"><Check size={16} className="text-szary" aria-hidden />Korzystniejsza wartość</p>
      </Section>

      <Section id="wybor" tone="mgla" title={t('porownanie.wybor')} lead={COMMISSION_NOTE}>
        <div className="grid gap-5 md:grid-cols-2">
          {[a, b].map((d) => (
            <Card key={d.slug} className="flex flex-col">
              <h3>{d.productName}</h3>
              <p className="mt-2 mb-5 text-[16px] leading-[26px]">{d.bestFor}</p>
              <div className="mt-auto flex flex-wrap gap-2">
                <OfferButton data={d} />
                <ButtonLink variant="drugi" href={insurerPath(d.slug)}>Warunki i wyłączenia<span className="sr-only">: {d.productName}</span></ButtonLink>
              </div>
            </Card>
          ))}
        </div>
      </Section>

      <Section id="pytania" title="Częste pytania"><Accordion label="Częste pytania" items={faq} /></Section>

      <Section id="inne" tone="mgla" title={t('porownanie.inne')}>
        <ul className="grid gap-3 sm:grid-cols-2">
          {others.map((p) => <li key={p.slug}><CardLink className="h-full px-5 py-4 text-[16px] leading-6 font-semibold" href={comparisonPath(p.a.slug, p.b.slug)}>{p.a.productName} i {p.b.productName}</CardLink></li>)}
        </ul>
        <p className="mt-5"><Link className="link" href={COMPARISONS_HUB_PATH}>Wszystkie porównania</Link></p>
      </Section>
      <JsonLd
        nodes={[
          webPageNode(page, siteOrigin, [a, b].map((d) => ({ '@type': 'FinancialProduct', name: d.productName, category: PRODUCT_TYPE_LABELS[d.productType], provider: { '@type': 'Organization', name: d.insurerName }, url: absoluteUrl(insurerPath(d.slug), siteOrigin) }))),
          breadcrumbNode(crumbs, siteOrigin),
          faqNode(faq),
        ]}
      />
    </>
  );
}
