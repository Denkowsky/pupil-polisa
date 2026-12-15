import Link from 'next/link';
import { ConditionBrowser } from '@/components/condition/condition-browser';
import { ConditionCard } from '@/components/condition/condition-card';
import { JsonLd } from '@/components/json-ld';
import { PageHeader, Section, Stats } from '@/components/site/page-header';
import { siteOrigin } from '@/config/site';
import { CATEGORY_LABELS, CONDITIONS_HUB_PATH, conditionPath, shortName, summarizeCosts } from '@/lib/conditions';
import { getConditions } from '@/lib/content';
import { formatPLN } from '@/lib/format';
import { findPage, pageMetadata } from '@/lib/pages';
import { breadcrumbNode, itemListNode } from '@/lib/schema';

export const generateMetadata = () => pageMetadata(CONDITIONS_HUB_PATH);

export default async function ConditionsPage() {
  const conditions = [...getConditions()].sort((a, b) => summarizeCosts(b).firstYearMax - summarizeCosts(a).firstYearMax);
  const top = conditions[0]!;
  const size = (category: string) => conditions.filter((c) => c.data.category === category).length;
  const categories = [...new Set(conditions.map((c) => c.data.category))]
    .sort((a, b) => size(b) - size(a) || CATEGORY_LABELS[a].localeCompare(CATEGORY_LABELS[b], 'pl'))
    .map((value) => ({ value, label: CATEGORY_LABELS[value] }));
  const crumbs = [{ name: 'Strona główna', path: '/' }, { name: 'Choroby i koszty leczenia', path: CONDITIONS_HUB_PATH }];
  return (
    <>
      <PageHeader crumbs={crumbs} title={(await findPage(CONDITIONS_HUB_PATH))!.h1} lead="Rozbijamy rachunek z polskiej kliniki na pozycje i pokazujemy, które zapisy OWU decydują o wypłacie.">
        <Stats
          items={[
            { label: 'Choroby w bazie', value: conditions.length },
            { label: 'Często wyłączane w OWU', value: `${conditions.filter((c) => !c.data.insuranceCoverage.usuallyCovered).length} z ${conditions.length}` },
            { label: 'Najdroższy pierwszy rok', value: `do ${formatPLN(summarizeCosts(top).firstYearMax)}`, note: shortName(top.data.name) },
          ]}
        />
      </PageHeader>
      <Section id="lista" tone="mgla" title="Choroby według specjalizacji">
        <ConditionBrowser categories={categories} items={conditions.map((c) => ({ slug: c.id, species: c.data.species, category: c.data.category, card: <ConditionCard heading="h4" condition={c} /> }))} />
        <p className="mt-8 max-w-[800px] text-[16px] leading-6">Pierwszy rok leczenia to diagnostyka, zabieg i roczny koszt leków. Gdy są dwie metody, liczymy droższą, a profilaktyki nie wliczamy. <Link className="link" href="/metodologia/#koszty">Skąd mamy koszty</Link></p>
      </Section>
      <JsonLd nodes={[breadcrumbNode(crumbs, siteOrigin), itemListNode('Choroby psów i kotów: koszty leczenia i ubezpieczenie', conditions.map((c) => ({ name: c.data.name, path: conditionPath(c.id) })), siteOrigin)]} />
    </>
  );
}
