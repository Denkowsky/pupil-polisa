import { Check, TriangleAlert } from 'lucide-react';
import { getTexts } from '@/server/site-values';
import { withLogos } from '@/server/site-images';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ConditionCard } from '@/components/condition/condition-card';
import { JsonLd } from '@/components/json-ld';
import { OfferComparison } from '@/components/ranking/offer-comparison';
import { BreedCard, PhotoCredits } from '@/components/site/breed-card';
import { PageHeader, Section } from '@/components/site/page-header';
import { Accordion } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { COMMISSION_NOTE } from '@/config/affiliate';
import { siteOrigin } from '@/config/site';
import { BASIS_LABELS, CATEGORY_LABELS, CONDITIONS_HUB_PATH, SPECIES_LABELS, breedsWithCondition, conditionPath, relatedConditions, shortName, summarizeCosts } from '@/lib/conditions';
import { getBreeds, getConditions, getInsurers } from '@/lib/content';
import { formatDate, formatPLN, formatPLNRange } from '@/lib/format';
import { toOffers } from '@/lib/offers';
import { findPage, pageMetadata } from '@/lib/pages';
import { breadcrumbNode, faqNode, webPageNode } from '@/lib/schema';
import { SPECIES } from '@/lib/species';

type Props = PageProps<'/choroby/[slug]'>;

export const dynamicParams = false;
export const generateStaticParams = () => getConditions().map(({ data }) => ({ slug: data.slug }));
export const generateMetadata = async ({ params }: Props) => pageMetadata(conditionPath((await params).slug));

export default async function ConditionPage({ params }: Props) {
  const { slug } = await params;
  const t = await getTexts();
  const all = getConditions();
  const condition = all.find((c) => c.id === slug);
  if (!condition) notFound();
  const d = condition.data;
  const path = conditionPath(slug);
  const page = (await findPage(path))!;
  const cost = summarizeCosts(condition);
  const cover = d.insuranceCoverage;
  const affected = breedsWithCondition(condition, getBreeds());
  const dogs = affected.filter((b) => b.data.species === 'dog').length;
  // Choroba obu gatunków: pokazujemy oferty dla tego, którego ras w bazie jest więcej.
  const species = d.species === 'both' ? (dogs >= affected.length - dogs ? 'dog' : 'cat') : d.species;
  const name = shortName(d.name);
  const crumbs = [{ name: 'Strona główna', path: '/' }, { name: 'Choroby i koszty leczenia', path: CONDITIONS_HUB_PATH }, { name, path }];

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        title={page.h1}
        badges={<><Badge>{CATEGORY_LABELS[d.category]}</Badge><Badge>{SPECIES_LABELS[d.species]}</Badge><Badge tone="jasna"><span>Dane z&nbsp;<time dateTime={d.updatedAt.toISOString().slice(0, 10)}>{formatDate(d.updatedAt)}</time></span></Badge></>}
        aside={
          <Card tone="morela">
            <h2 className="text-[20px]! leading-[26px]!">Pierwszy rok leczenia</h2>
            <p className="mt-2 font-display text-[32px] leading-9 font-extrabold">do {formatPLN(cost.firstYearMax)}</p>
            <dl className="mt-4 grid gap-2 border-t border-atrament/15 pt-4 text-[16px] leading-6">
              <div className="flex flex-wrap justify-between gap-x-4"><dt>Jednorazowo</dt><dd className="font-semibold">{formatPLNRange(cost.oneOff)}</dd></div>
              <div className="flex flex-wrap justify-between gap-x-4"><dt>Stałe leczenie w roku</dt><dd className="font-semibold">{cost.annual.max > 0 ? formatPLNRange(cost.annual) : 'nie dotyczy'}</dd></div>
            </dl>
            <div className="mt-5"><ButtonLink href="#porownanie-polis">Porównaj oferty</ButtonLink></div>
          </Card>
        }
      >
        <p className="drobny mt-2">{d.medicalTerm}</p>
        <p className="mt-4 max-w-[800px]">{d.summary}</p>
      </PageHeader>

      <Section id="koszty" tone="mgla" title={t('choroba.koszty')} lead={t('choroba.kosztyLead')}>
        <Card className="px-3 py-2 md:px-5">
          <table className="tabela [&_tbody_tr:last-child>*]:border-0 max-sm:[&_:is(th,td)]:px-1.5">
            <caption className="sr-only">Koszty leczenia: {d.name}</caption>
            <thead><tr><th scope="col">Pozycja</th><th scope="col" className="text-right">Koszt</th></tr></thead>
            <tbody>
              {d.costBreakdown.map((i) => (
                <tr key={i.item}>
                  <th scope="row">
                    {i.item}
                    {i.alternative && <span className="drobny block font-normal">zamiast poprzedniej pozycji</span>}
                    {i.prevention && <span className="drobny block font-normal">profilaktyka, poza sumą</span>}
                  </th>
                  <td className="text-right"><span className="font-semibold whitespace-nowrap">{formatPLNRange(i.costPLN)}</span><span className="drobny block">{BASIS_LABELS[i.basis]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="drobny mt-3 max-w-[800px]">{t('choroba.kosztyUwaga')}</p>
      </Section>

      <Section id="czy-pokrywa" title={`Czy polisa pokrywa ${d.nameAccusative}?`}>
        <div className="grid gap-5 md:grid-cols-2">
          <Card>
            {cover.usuallyCovered ? <Check size={24} className="text-szary" aria-hidden /> : <TriangleAlert size={24} className="text-czerwien" aria-hidden />}
            <h3 className="mt-3">{cover.usuallyCovered ? 'Zwykle tak, po karencji' : 'Często nie, sprawdź wyłączenia'}</h3>
            <p className="mt-1.5 text-[16px] leading-[26px]">{cover.typicalWaitingPeriodNote}</p>
          </Card>
          <Card>
            <TriangleAlert size={24} className="text-czerwien" aria-hidden />
            <h3 className="mt-3">{t('choroba.odmowa')}</h3>
            <p className="mt-1.5 text-[16px] leading-[26px]">{cover.keyOwuRisk}</p>
          </Card>
        </div>
      </Section>

      <Section
        id="porownanie-polis"
        tone="mgla"
        title={t('choroba.oferty', { gatunek: SPECIES[species].genitive })}
        lead={<>Przy tej chorobie sprawdź ochronę chorób przewlekłych{cover.usuallyCovered ? '' : ', wad wrodzonych'} i limit na leki. {COMMISSION_NOTE}</>}
      >
        <OfferComparison offers={await withLogos(toOffers(await getInsurers()))} species={species} />
      </Section>

      {affected.length > 0 && (
        <Section id="rasy" title={t('choroba.rasy')} lead={`Rasy ${d.species === 'both' ? 'psów i kotów' : SPECIES[species].genitivePlural} z naszej bazy, u których to jedna z typowych chorób.`}>
          <ul className="grid gap-5 sm:grid-cols-2 md:grid-cols-3">
            {affected.map((b) => {
              const own = b.data.commonConditions.find((c) => c.conditionSlug === slug)!;
              return <li key={b.id}><BreedCard breed={b} focus={{ label: own.costBasis === 'annual' ? 'Leczenie rocznie' : 'Leczenie', value: formatPLNRange(own.avgTreatmentCostPLN) }} /></li>;
            })}
          </ul>
          <div className="mt-4"><PhotoCredits breeds={affected} /></div>
        </Section>
      )}

      <Section id="pytania" tone="mgla" title="Częste pytania"><Accordion label="Częste pytania" items={d.faq} /></Section>

      <Section id="inne-choroby" title={t('choroba.inne')}>
        <ul className="grid gap-5 md:grid-cols-3">{relatedConditions(condition, all).map((c) => <li key={c.id}><ConditionCard condition={c} /></li>)}</ul>
        <p className="mt-5"><Link className="link" href={CONDITIONS_HUB_PATH}>Wszystkie choroby</Link></p>
      </Section>
      <JsonLd nodes={[webPageNode(page, siteOrigin, { '@type': 'Thing', name: d.name, alternateName: d.medicalTerm }), breadcrumbNode(crumbs, siteOrigin), faqNode(d.faq)]} />
    </>
  );
}
