import { Check, TriangleAlert } from 'lucide-react';
import { getTexts } from '@/server/site-values';
import { InsurerLogo } from '@/components/insurer/insurer-logo';
import { offerLogo } from '@/server/site-images';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { OfferButton, PendingMark, PendingNotice } from '@/components/insurer/insurer-parts';
import { JsonLd } from '@/components/json-ld';
import { BreedCard, PhotoCredits } from '@/components/site/breed-card';
import { PageHeader, Section } from '@/components/site/page-header';
import { Accordion } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Card, CardLink } from '@/components/ui/card';
import { Notice } from '@/components/ui/notice';
import { COMMISSION_NOTE } from '@/config/affiliate';
import { siteOrigin } from '@/config/site';
import { recommendBreedsFor } from '@/lib/breeds';
import { getBreeds, getInsurers } from '@/lib/content';
import { formatDate } from '@/lib/format';
import { INSURERS_HUB_PATH, PRODUCT_TYPE_LABELS, comparisonPath, insurerParams, insurerPath, speciesText } from '@/lib/insurers';
import { findPage, pageMetadata } from '@/lib/pages';
import { breadcrumbNode, faqNode, webPageNode } from '@/lib/schema';

type Props = PageProps<'/ubezpieczyciel/[slug]'>;

export const generateStaticParams = async () => (await getInsurers()).map(({ data }) => ({ slug: data.slug }));
export const generateMetadata = async ({ params }: Props) => pageMetadata(insurerPath((await params).slug));

export default async function InsurerPage({ params }: Props) {
  const { slug } = await params;
  const t = await getTexts();
  const insurers = await getInsurers();
  const d = insurers.find((i) => i.id === slug)?.data;
  if (!d) notFound();
  const page = (await findPage(insurerPath(slug)))!;
  const logo = await offerLogo(slug, d.insurerName);
  const subscription = d.productType === 'vet-subscription';
  const rivals = insurers.filter((i) => i.id !== slug).sort((a, b) => a.data.productName.localeCompare(b.data.productName, 'pl'));
  const breeds = recommendBreedsFor(d.productType, d.species, getBreeds());
  const { status, checkedAt } = d.verification;
  const crumbs = [{ name: 'Strona główna', path: '/' }, { name: 'Ubezpieczyciele', path: INSURERS_HUB_PATH }, { name: d.productName, path: page.path }];

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        title={page.h1}
        badges={<>{logo && <InsurerLogo logo={logo} />}<Badge>{PRODUCT_TYPE_LABELS[d.productType]}</Badge><Badge tone="jasna">{speciesText(d.species)}</Badge></>}
        lead={<>{d.insurerName}{d.distributor && `, sprzedaż: ${d.distributor}`}</>}
        aside={
          <Card>
            <h2 className="text-[20px]! leading-[26px]!">{t('oferta.komu')}</h2>
            <p className="mt-2">{d.bestFor}</p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <OfferButton data={d} />
              {d.owuUrl && <a className="btn btn-tekst" href={d.owuUrl} target="_blank" rel="nofollow noopener">Dokument ubezpieczyciela<span className="sr-only"> (nowa karta)</span></a>}
            </div>
            <p className="drobny mt-3">{COMMISSION_NOTE}</p>
          </Card>
        }
      >
        {subscription && (
          <div className="mt-6"><Notice title={t('oferta.abonamentTytul')}>{t('oferta.abonament')}</Notice></div>
        )}
      </PageHeader>

      <Section id="parametry" tone="mgla" title={t('oferta.parametry')}>
        <div className="grid grid-cols-1 gap-5">
          <PendingNotice insurers={[d]} />
          <Card className="px-3 py-2 md:px-5">
            <table className="tabela table-fixed max-sm:[&_:is(th,td)]:px-1.5 [&_tbody_tr:last-child>*]:border-0">
              <caption className="sr-only">Parametry oferty {d.productName}</caption>
              <thead className="sr-only"><tr><th scope="col">Parametr</th><th scope="col">Wartość</th></tr></thead>
              <tbody>
                {insurerParams(d).map((p) => (
                  <tr key={p.label}>
                    <th scope="row" className="w-1/2 font-normal! text-lupek">{p.label}</th>
                    <td className="font-semibold">{p.value}{p.note && <span className="drobny block font-normal">{p.note}</span>}{p.pending && <PendingMark />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          {(d.additionalCosts || d.example) && (
            <div className="grid gap-5 md:grid-cols-2">
              {d.additionalCosts && <Card><h3>Dodatkowe opłaty</h3><p className="mt-1.5 text-[16px] leading-[26px] whitespace-pre-line">{d.additionalCosts}</p></Card>}
              {d.example && <Card><h3>Przykład</h3><p className="mt-1.5 text-[16px] leading-[26px] whitespace-pre-line">{d.example}</p></Card>}
            </div>
          )}
          {status === 'verified' && checkedAt && <p className="drobny">Sprawdzone w OWU {formatDate(checkedAt)}.</p>}
        </div>
      </Section>

      <Section id="zakres" title={t('oferta.zakres')}>
        <div className="grid gap-5 md:grid-cols-2">
          <Card>
            <h3>Mocne strony</h3>
            <ul className="mt-3 grid gap-3 text-[16px] leading-[26px]">{d.pros.map((p) => <li key={p} className="flex gap-2.5"><Check size={18} className="mt-1 shrink-0 text-szary" aria-hidden />{p}</li>)}</ul>
          </Card>
          <Card>
            <h3>Ograniczenia</h3>
            <ul className="mt-3 grid gap-3 text-[16px] leading-[26px]">{d.cons.map((c) => <li key={c} className="flex gap-2.5"><TriangleAlert size={18} className="mt-1 shrink-0 text-czerwien" aria-hidden />{c}</li>)}</ul>
          </Card>
          <Card className="md:col-span-2"><h3>Jak zgłosić szkodę</h3><p className="mt-2 max-w-[800px] text-[16px] leading-[26px]">{d.claimProcessSummary}</p></Card>
        </div>
      </Section>

      <Section
        id="rasy"
        tone="mgla"
        title={t('oferta.rasy')}
        lead={subscription
          ? t('oferta.rasyAbonament')
          : t('oferta.rasyPolisa')}
      >
        <ul className="grid gap-5 sm:grid-cols-2 md:grid-cols-3">{breeds.map((b) => <li key={b.id}><BreedCard breed={b} /></li>)}</ul>
        <div className="mt-4"><PhotoCredits breeds={breeds} /></div>
      </Section>

      <Section id="porownania" title={t('oferta.porownania')}>
        <ul className="grid gap-3 sm:grid-cols-2">
          {rivals.map((r) => <li key={r.id}><CardLink className="h-full px-5 py-4 text-[16px] leading-6 font-semibold" href={comparisonPath(slug, r.id)}>{d.productName} i {r.data.productName}</CardLink></li>)}
        </ul>
        <p className="mt-5"><Link className="link" href="/ranking/">Zobacz tę ofertę w rankingu</Link></p>
      </Section>

      {d.faq.length > 0 && <Section id="pytania" tone="mgla" title="Częste pytania"><Accordion label="Częste pytania" items={d.faq} /></Section>}
      <JsonLd
        nodes={[
          webPageNode(page, siteOrigin, {
            '@type': 'FinancialProduct',
            name: d.productName,
            category: PRODUCT_TYPE_LABELS[d.productType],
            provider: { '@type': 'Organization', name: d.insurerName },
            areaServed: { '@type': 'Country', name: 'Polska' },
            ...(d.owuUrl ? { termsOfService: d.owuUrl } : {}),
          }),
          breadcrumbNode(crumbs, siteOrigin),
          ...(d.faq.length > 0 ? [faqNode(d.faq)] : []),
        ]}
      />
    </>
  );
}
