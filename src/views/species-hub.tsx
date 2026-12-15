import Link from 'next/link';
import { BreedBrowser } from '@/components/breed/breed-browser';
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
        lead={`Wybierz rasę, a zobaczysz koszty leczenia jej typowych chorób, zapisy OWU, na które warto uważać, i oferty dla ${sp.genitive}.`}
      >
        <Stats
          items={[
            { label: 'Rasy w bazie', value: list.length },
            { label: 'Składka miesięcznie', value: formatPLNRange(premium), note: 'orientacyjnie, zależnie od rasy' },
            { label: 'Najdroższe leczenie do', value: formatPLN(maxTreatmentCost(costliest).value), note: `${costliest.data.name}: ${maxTreatmentCost(costliest).condition.name}` },
          ]}
        />
      </PageHeader>
      <Section id="rasy" tone="mgla" title={`Znajdź rasę ${sp.genitive}`}>
        <BreedBrowser items={items} species={species} />
        <p className="mt-6 max-w-[800px] text-[16px] leading-6">Ryzyko łączy częstość chorób rasy, koszt ich leczenia i to, jak często OWU je wyłączają. <Link className="link" href="/metodologia/#ryzyko">Jak je oceniamy</Link></p>
        <div className="mt-2"><PhotoCredits breeds={list} /></div>
      </Section>
      <JsonLd nodes={[breadcrumbNode(crumbs, siteOrigin), itemListNode(sp.breedsLabel, items.map((i) => ({ name: i.name, path: i.path })), siteOrigin)]} />
    </>
  );
}
