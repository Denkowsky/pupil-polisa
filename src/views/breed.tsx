import { TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CostCalculator } from '@/components/breed/cost-calculator';
import { CoverageNote } from '@/components/condition/condition-card';
import { JsonLd } from '@/components/json-ld';
import { OfferComparison } from '@/components/ranking/offer-comparison';
import { BreedCard, BreedPhoto, PhotoCredit, PhotoCredits, RiskMeter, SIZE_LABELS } from '@/components/site/breed-card';
import { PageHeader, Section, Stats } from '@/components/site/page-header';
import { Accordion } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StackTable } from '@/components/ui/stack-table';
import { COMMISSION_NOTE } from '@/config/affiliate';
import { siteOrigin } from '@/config/site';
import { conditionsByCost, maxTreatmentCost, resolveRelatedBreeds } from '@/lib/breeds';
import { conditionPath } from '@/lib/conditions';
import { getBreeds, getInsurers } from '@/lib/content';
import { formatDate, formatPLN, formatPLNRange } from '@/lib/format';
import { rankInsurers } from '@/lib/insurers';
import { toOffers } from '@/lib/offers';
import { findPage } from '@/lib/pages';
import { absoluteUrl, breadcrumbNode, faqNode, insurerProductsNode, webPageNode } from '@/lib/schema';
import { SPECIES, breedPath, speciesHubPath, type Species } from '@/lib/species';

export const breedParams = (species: Species) =>
  getBreeds()
    .filter((b) => b.data.species === species)
    .map((b) => ({ slug: b.data.slug }));

const basis = (costBasis: 'one-off' | 'annual') => (costBasis === 'annual' ? 'rocznie' : 'jednorazowo');

export async function BreedView({ species, slug }: { species: Species; slug: string }) {
  const breeds = getBreeds();
  const breed = breeds.find((b) => b.id === slug && b.data.species === species);
  if (!breed) notFound();
  const d = breed.data;
  const path = breedPath(species, slug);
  const page = (await findPage(path))!;
  const insurers = rankInsurers((await getInsurers()).filter((i) => i.data.species.includes(species)));
  const conditions = conditionsByCost(breed);
  const related = resolveRelatedBreeds(breed, breeds, 3);
  const max = maxTreatmentCost(breed);
  const crumbs = [
    { name: 'Strona główna', path: '/' },
    { name: `Ubezpieczenie ${SPECIES[species].genitive}`, path: speciesHubPath(species) },
    { name: d.name, path },
  ];

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        title={page.h1}
        badges={<><Badge>{species === 'dog' ? 'Pies' : 'Kot'}, wielkość {SIZE_LABELS[d.sizeCategory]}</Badge><Badge tone="jasna"><span>Dane z&nbsp;<time dateTime={d.updatedAt.toISOString().slice(0, 10)}>{formatDate(d.updatedAt)}</time></span></Badge></>}
        lead={`Sprawdź, ile kosztuje polisa i leczenie typowych chorób rasy ${d.name}, i które zapisy OWU mogą zablokować wypłatę.`}
        aside={d.photo && (
          <figure>
            <BreedPhoto breed={breed} sizes="(min-width: 768px) 440px, 92vw" priority />
            <figcaption className="drobny mt-2">Zdjęcie: <PhotoCredit photo={d.photo} /></figcaption>
          </figure>
        )}
      >
        <div className="mt-6 flex flex-wrap gap-2">
          <ButtonLink href="#porownanie-polis">Porównaj oferty</ButtonLink>
          <ButtonLink variant="drugi" href="#kalkulator">Policz, czy się opłaca</ButtonLink>
        </div>
      </PageHeader>

      <div className="kontener pb-10">
        <div className="[&>dl]:mt-0 [&>dl]:sm:grid-cols-2 [&>dl]:lg:grid-cols-4">
          <Stats
            items={[
              { label: 'Składka miesięcznie', value: formatPLNRange(d.estimatedMonthlyPremiumPLN), note: 'orientacyjnie, z leczeniem chorób' },
              { label: 'Leczenie do', value: formatPLN(max.value), note: max.condition.name },
              { label: 'Długość życia', value: d.avgLifespan, note: 'średnio dla rasy' },
              { label: 'Ryzyko kosztownego leczenia', value: <span className="font-sans text-[16px] leading-[26px] font-normal"><RiskMeter score={d.riskScore} /></span>, note: <Link className="link" href="/metodologia/#ryzyko">Jak je oceniamy</Link> },
            ]}
          />
        </div>
      </div>

      <Section id="najdrozsze" tone="mgla" title="Które leczenie kosztuje najwięcej?" lead="Trzy najdroższe choroby typowe dla tej rasy, ceny w polskich klinikach.">
        <ol className="grid gap-5 md:grid-cols-3">
          {conditions.slice(0, 3).map((c) => (
            <li key={c.name}>
              <Card tone="morela" className="flex h-full flex-col justify-between gap-4">
                <h3>{c.conditionSlug ? <Link className="no-underline hover:underline" href={conditionPath(c.conditionSlug)}>{c.name}</Link> : c.name}</h3>
                <div>
                  <p className="cena">{formatPLNRange(c.avgTreatmentCostPLN)}</p>
                  <p className="mb-2 text-[14px] leading-5">{basis(c.costBasis)}</p>
                  <CoverageNote className="text-[16px] leading-6" covered={c.coveredUsually} />
                </div>
              </Card>
            </li>
          ))}
        </ol>
      </Section>

      <Section
        id="porownanie-polis"
        title={`Które oferty przyjmą ${species === 'dog' ? 'psa' : 'kota'}?`}
        lead={<>{COMMISSION_NOTE} <Link className="link" href="/metodologia/#ocena">Jak liczymy ranking</Link></>}
      >
        <OfferComparison offers={toOffers(insurers)} species={species} />
      </Section>

      <Section id="kalkulator" tone="mgla" title="Czy polisa się opłaca?" lead={`Porównaj składkę z kosztem jednej choroby typowej dla rasy ${d.name}.`}>
        <CostCalculator
          breedName={d.name}
          species={species}
          premiumRangePLN={d.estimatedMonthlyPremiumPLN}
          conditions={conditions.map(({ name, avgTreatmentCostPLN, costBasis, coveredUsually }) => ({ name, avgTreatmentCostPLN, costBasis, coveredUsually }))}
        />
      </Section>

      <Section id="choroby" title={`Najczęstsze choroby ${d.nameGenitive}`} lead="Koszty są orientacyjne. O wypłacie decydują zapisy OWU konkretnej polisy.">
        <StackTable
          caption={`Koszty leczenia chorób ${d.nameGenitive} i zakres polis`}
          columns={['Choroba', 'Koszt leczenia', 'Ochrona', 'Karencja i warunki']}
          rows={conditions.map((c) => ({
            key: c.name,
            header: <>{c.conditionSlug ? <Link className="link" href={conditionPath(c.conditionSlug)}>{c.name}</Link> : c.name}<span className="drobny mt-1 block font-normal">{c.medicalTerm}</span></>,
            cells: [
              <><span className="font-semibold whitespace-nowrap">{formatPLNRange(c.avgTreatmentCostPLN)}</span> <span className="text-[14px] text-lupek">{basis(c.costBasis)}</span></>,
              <CoverageNote key="ochrona" covered={c.coveredUsually} />,
              c.waitingPeriodNote,
            ],
          }))}
        />
      </Section>

      <Section id="owu" tone="mgla" title="Na co uważać w OWU?" lead={`Zapisy, które przy tej rasie najczęściej decydują o odmowie wypłaty.`}>
        <ul className="grid gap-5 md:grid-cols-3">
          {d.owuTraps.map((t) => (
            <li key={t.title}><Card className="h-full"><TriangleAlert size={24} className="text-czerwien" aria-hidden /><h3 className="mt-3">{t.title}</h3><p className="mt-1.5 text-[16px] leading-[26px]">{t.detail}</p></Card></li>
          ))}
        </ul>
      </Section>

      <Section id="pytania" title="Częste pytania"><Accordion label="Częste pytania" items={d.faq} /></Section>

      <Section id="podobne-rasy" tone="mgla" title="Sprawdź też inne rasy">
        <ul className="grid gap-5 sm:grid-cols-2 md:grid-cols-3">{related.map((b) => <li key={b.id}><BreedCard breed={b} /></li>)}</ul>
        <p className="mt-5"><Link className="link" href={speciesHubPath(species)}>Wszystkie {SPECIES[species].breedsLabel.toLowerCase()}</Link></p>
        <div className="mt-2"><PhotoCredits breeds={related} /></div>
      </Section>
      <JsonLd nodes={[webPageNode(page, siteOrigin), breadcrumbNode(crumbs, siteOrigin), faqNode(d.faq), insurerProductsNode(insurers, species, absoluteUrl(path, siteOrigin))]} />
    </>
  );
}
