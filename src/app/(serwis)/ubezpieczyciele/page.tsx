import Link from 'next/link';
import { JsonLd } from '@/components/json-ld';
import { PageHeader, Section } from '@/components/site/page-header';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { CardLink } from '@/components/ui/card';
import { siteOrigin } from '@/config/site';
import { getInsurers } from '@/lib/content';
import { COMPARISONS_HUB_PATH, INSURERS_HUB_PATH, deductibleText, insurerPath, entryLimit, premiumText, speciesText, sumText } from '@/lib/insurers';
import { OFFER_GROUPS } from '@/lib/offers';
import { findPage, pageMetadata } from '@/lib/pages';
import { breadcrumbNode, itemListNode } from '@/lib/schema';

export const generateMetadata = () => pageMetadata(INSURERS_HUB_PATH);

export default async function InsurersPage() {
  const byName = [...(await getInsurers())].sort((a, b) => a.data.productName.localeCompare(b.data.productName, 'pl'));
  const groups = OFFER_GROUPS.map((g) => ({ ...g, items: byName.filter((i) => i.data.productType === g.type) })).filter((g) => g.items.length > 0);
  const crumbs = [{ name: 'Strona główna', path: '/' }, { name: 'Ubezpieczyciele', path: INSURERS_HUB_PATH }];
  return (
    <>
      <PageHeader crumbs={crumbs} title={(await findPage(INSURERS_HUB_PATH))!.h1} lead="Każdą ofertę rozpisujemy na parametry z karty produktu i OWU: co pokrywa, czego nie obejmuje i komu pasuje. Kolejność jest alfabetyczna.">
        <div className="mt-6 flex flex-wrap gap-2">
          <ButtonLink href="/ranking/">Zobacz ranking</ButtonLink>
          <ButtonLink variant="drugi" href={COMPARISONS_HUB_PATH}>Porównaj dwie oferty</ButtonLink>
        </div>
      </PageHeader>
      {groups.map((group, i) => (
        <Section key={group.type} id={group.id} tone={i % 2 ? 'mleko' : 'mgla'} title={group.title} lead={group.lead}>
          <ul className="grid gap-5 md:grid-cols-2">
            {group.items.map(({ data: d }) => {
              const age = entryLimit(d);
              return (
                <li key={d.slug}>
                  <CardLink href={insurerPath(d.slug)} className="flex h-full flex-col">
                    <div><Badge>{speciesText(d.species)}</Badge></div>
                    <h3 className="mt-3">{d.productName}</h3>
                    <p className="drobny">{d.insurerName}</p>
                    <p className="mt-3 mb-4 text-[16px] leading-[26px]">{d.bestFor}</p>
                    <dl className="mt-auto grid grid-cols-2 gap-x-5 gap-y-3 border-t border-linia pt-4">
                      {[
                        ['Suma ubezpieczenia', sumText(d.sumInsuredPLN)],
                        ['Składka miesięcznie', premiumText(d) ?? 'po wycenie'],
                        ['Udział własny', deductibleText(d.deductible)],
                        ['Przyjmuje zwierzęta', age !== undefined ? `przed ${age}. urodzinami` : 'brak w danych'],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <dt className="drobny">{label}</dt>
                          <dd className="text-[16px] leading-6 font-semibold">{value}{label === 'Składka miesięcznie' && d.notes.monthlyPremiumFromPLN && <span className="drobny block font-normal">{d.notes.monthlyPremiumFromPLN}</span>}</dd>
                        </div>
                      ))}
                    </dl>
                  </CardLink>
                </li>
              );
            })}
          </ul>
        </Section>
      ))}
      <div className="kontener py-10"><p>Nie wiesz, od czego zacząć? <Link className="link" href="/">Podaj rasę i wiek zwierzęcia</Link>, a pokażemy pasujące oferty.</p></div>
      <JsonLd nodes={[breadcrumbNode(crumbs, siteOrigin), itemListNode('Ubezpieczenia psów i kotów w Polsce', groups.flatMap((g) => g.items).map((i) => ({ name: i.data.productName, path: insurerPath(i.id) })), siteOrigin)]} />
    </>
  );
}
