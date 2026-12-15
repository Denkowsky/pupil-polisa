import { BreedBrowser } from '@/components/breed/breed-browser';
import { getTexts } from '@/server/site-values';
import { InlineText } from '@/components/ui/rich-text';
import { JsonLd } from '@/components/json-ld';
import { BreedCard, PhotoCredits } from '@/components/site/breed-card';
import { PageHeader, Section, Stats } from '@/components/site/page-header';
import { siteOrigin } from '@/config/site';
import { maxTreatmentCost } from '@/lib/breeds';
import { getBreeds } from '@/lib/content';
import { formatPLN, formatPLNRange } from '@/lib/format';
import { findPage } from '@/lib/pages';
import { breadcrumbNode, itemListNode } from '@/lib/schema';
import { getSearchIndex } from '@/lib/searchIndex';
import { SPECIES, breedPath, speciesHubPath, type Species } from '@/lib/species';

export async function SpeciesHubView({ species }: { species: Species }) {
  const path = speciesHubPath(species);
  const sp = SPECIES[species];
  const t = await getTexts();
  const vars = { gatunek: sp.genitive, gatunki: sp.genitivePlural };
  const breeds = new Map(getBreeds().filter((b) => b.data.species === species).map((b) => [breedPath(species, b.id), b]));
  const list = [...breeds.values()];
  const costliest = list.reduce((a, b) => (maxTreatmentCost(b).value > maxTreatmentCost(a).value ? b : a));
  const premium = {
    min: Math.min(...list.map((b) => b.data.estimatedMonthlyPremiumPLN.min)),
    max: Math.max(...list.map((b) => b.data.estimatedMonthlyPremiumPLN.max)),
  };
  const crumbs = [{ name: 'Strona główna', path: '/' }, { name: `Ubezpieczenie ${sp.genitive}`, path }];
  const items = getSearchIndex(species).map((entry) => {
    const breed = breeds.get(entry.path)!;
    return { ...entry, risk: breed.data.riskScore, card: <BreedCard breed={breed} /> };
  });

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        title={(await findPage(path))!.h1}
        lead={t('gatunek.lead', vars)}
      >
        <Stats
          items={[
            { label: 'Rasy w bazie', value: list.length },
            { label: 'Składka miesięcznie', value: formatPLNRange(premium), note: 'orientacyjnie, zależnie od rasy' },
            { label: 'Najdroższe leczenie do', value: formatPLN(maxTreatmentCost(costliest).value), note: `${costliest.data.name}: ${maxTreatmentCost(costliest).condition.name}` },
          ]}
        />
      </PageHeader>
      <Section id="rasy" tone="mgla" title={t('gatunek.lista', vars)}>
        <BreedBrowser items={items} species={species} />
        <p className="mt-6 max-w-[800px] text-[16px] leading-6"><InlineText text={t('gatunek.ryzyko')} /></p>
        <div className="mt-2"><PhotoCredits breeds={list} /></div>
      </Section>
      <JsonLd nodes={[breadcrumbNode(crumbs, siteOrigin), itemListNode(sp.breedsLabel, items.map((i) => ({ name: i.name, path: i.path })), siteOrigin)]} />
    </>
  );
}
