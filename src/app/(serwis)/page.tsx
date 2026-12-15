import { FileSearch, Scale, Wallet } from 'lucide-react';
import Link from 'next/link';
import { JsonLd } from '@/components/json-ld';
import { PolicySearch } from '@/components/home/policy-search';
import { BreedCard, PhotoCredits } from '@/components/site/breed-card';
import { Accordion } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { Card, CardLink } from '@/components/ui/card';
import { COMMISSION_NOTE } from '@/config/affiliate';
import { maxTreatmentCost } from '@/lib/breeds';
import { SPECIES_LABELS, conditionPath, summarizeCosts } from '@/lib/conditions';
import { getBreeds, getConditions, getInsurers } from '@/lib/content';
import { formatPLN, plural } from '@/lib/format';
import { insurerPath, rankInsurers, sumText } from '@/lib/insurers';
import { findPage, pageMetadata } from '@/lib/pages';
import { faqNode } from '@/lib/schema';
import { getSearchIndex } from '@/lib/searchIndex';
import { SPECIES, SPECIES_LIST, speciesHubPath } from '@/lib/species';

export const generateMetadata = () => pageMetadata('/');

const SHORTCUTS = [
  { href: '/ubezpieczenie-psa/labrador-retriever/', label: 'Polisa dla labradora' },
  { href: '/ubezpieczenie-kota/maine-coon/', label: 'Polisa dla maine coona' },
  { href: '/ranking/?gatunek=pies&wiek=9', label: 'Pies senior' },
  { href: '/choroby/dysplazja-stawow-biodrowych/', label: 'Dysplazja bioder' },
  { href: '/choroby/', label: 'Ile kosztuje weterynarz' },
];

const REASONS = [
  { icon: Wallet, title: 'Koszty leczenia w złotówkach', text: 'Przy każdej rasie widzisz, ile kosztuje leczenie jej typowych chorób, a nie tylko ile wynosi składka.' },
  { icon: FileSearch, title: 'Wyłączenia podane wprost', text: 'Wypisujemy zapisy OWU, które najczęściej blokują wypłatę: wady wrodzone, karencje i limity na leki.' },
  { icon: Scale, title: 'Jawna kolejność', text: `Ranking układamy z parametrów OWU. ${COMMISSION_NOTE}` },
];

const FAQ = [
  {
    question: 'Czy SpokojnyOgon jest ubezpieczycielem albo agentem?',
    answer: 'Nie. Porównujemy parametry polis i koszty leczenia. Nie zawieramy umów i nie doradzamy indywidualnie. Polisę kupujesz bezpośrednio na stronie ubezpieczyciela lub pośrednika.',
  },
  {
    question: 'Skąd pochodzą koszty leczenia podane przy rasach?',
    answer: 'To orientacyjne widełki dla polskich przychodni i klinik weterynaryjnych, obejmujące diagnostykę, zabieg i opiekę po zabiegu. Zasady opisujemy na stronie „Jak liczymy ranking”.',
  },
  {
    question: 'Jak ustalacie kolejność ofert w rankingu?',
    answer: `Z parametrów zapisanych w OWU: najpierw suma ubezpieczenia, potem ochrona chorób przewlekłych i wad wrodzonych oraz długość karencji. ${COMMISSION_NOTE}`,
  },
  {
    question: 'Czy muszę podać swoje dane, żeby zobaczyć porównanie?',
    answer: 'Nie. Wystarczy gatunek i wiek zwierzęcia. Dane osobowe podajesz dopiero ubezpieczycielowi, jeśli zdecydujesz się na zakup polisy.',
  },
];

const count = (n: number, forms: readonly [string, string, string]) => `${n} ${plural(n, forms)}`;

export default async function HomePage() {
  const breeds = getBreeds();
  const conditions = getConditions();
  const insurers = rankInsurers(await getInsurers());
  const featured = SPECIES_LIST.map((species) => ({
    species,
    breeds: breeds
      .filter((b) => b.data.species === species && b.data.photo)
      .sort((a, b) => b.data.riskScore - a.data.riskScore || maxTreatmentCost(b).value - maxTreatmentCost(a).value)
      .slice(0, 3),
  }));
  const costly = [...conditions].sort((a, b) => summarizeCosts(b).firstYearMax - summarizeCosts(a).firstYearMax).slice(0, 4);
  const options = getSearchIndex().map((b) => ({ name: b.name, species: b.species, slug: b.path.split('/').at(-2)! }));

  return (
    <>
      <section aria-labelledby="hero-h" className="na-ciemnym bg-szary text-white">
        <div className="kontener pt-10 pb-12 md:pt-12 md:pb-14">
          <h1 id="hero-h">{(await findPage('/'))!.h1}</h1>
          <p className="mt-4 text-jasny md:mt-5">Porównaj zakres, limity i cenę w jednym miejscu. Bezpłatnie.</p>
          <p className="mt-1 mb-5 font-semibold">
            {count(insurers.length, ['oferta', 'oferty', 'ofert'])}, {count(breeds.length, ['rasa', 'rasy', 'ras'])} i {count(conditions.length, ['choroba', 'choroby', 'chorób'])} z kosztami leczenia
          </p>
          <PolicySearch breeds={options} />
          <nav aria-label="Na skróty" className="mt-4 flex flex-wrap gap-2">
            {SHORTCUTS.map((s) => <Link key={s.href} className="skrot" href={s.href}>{s.label}</Link>)}
          </nav>
        </div>
      </section>

      <section aria-labelledby="oferty-h" className="sekcja">
        <div className="kontener">
          <h2 id="oferty-h">Jakie oferty porównujemy?</h2>
          <p className="lead mt-2">Wszystkie w jednym zestawieniu, z sumą ubezpieczenia i wyłączeniami.</p>
          <ul className="mt-6 grid gap-x-5 border-t border-linia md:grid-cols-2">
            {insurers.map(({ data: d }) => (
              <li key={d.slug} className="flex items-center justify-between gap-4 border-b border-linia py-3.5">
                <div className="min-w-0"><Link className="link font-semibold" href={insurerPath(d.slug)}>{d.productName}</Link><p className="drobny">{d.insurerName}</p></div>
                <Badge>{d.sumInsuredPLN?.unlimitedOption ? 'także bez limitu' : sumText(d.sumInsuredPLN)}</Badge>
              </li>
            ))}
          </ul>
          <ButtonLink variant="drugi" className="mt-6" href="/ranking/">Zobacz ranking</ButtonLink>
        </div>
      </section>

      <section aria-labelledby="rasy-h" className="sekcja sekcja-mgla">
        <div className="kontener">
          <h2 id="rasy-h">Ile kosztuje polisa dla Twojej rasy?</h2>
          <p className="lead mt-2">Zaczynamy od ras o najwyższym ryzyku kosztownego leczenia.</p>
          {featured.map(({ species, breeds: list }) => (
            <div key={species} className="mt-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <p className="font-display text-[20px] leading-[26px] font-bold">{SPECIES[species].breedsLabel}</p>
                <Link className="link text-[16px]" href={speciesHubPath(species)}>Wszystkie {SPECIES[species].breedsLabel.toLowerCase()} ({breeds.filter((b) => b.data.species === species).length})</Link>
              </div>
              <ul className="grid gap-5 sm:grid-cols-2 md:grid-cols-3">{list.map((b) => <li key={b.id}><BreedCard breed={b} /></li>)}</ul>
            </div>
          ))}
          <div className="mt-4"><PhotoCredits breeds={featured.flatMap((f) => f.breeds)} /></div>
        </div>
      </section>

      <section aria-labelledby="koszty-h" className="sekcja">
        <div className="kontener">
          <h2 id="koszty-h">Ile może kosztować leczenie?</h2>
          <p className="lead mt-2">Orientacyjny koszt pierwszego roku w polskich klinikach.</p>
          <ul className="mt-6 grid gap-5 sm:grid-cols-2">
            {costly.map((c) => (
              <li key={c.id}>
                <CardLink tone="morela" className="flex h-full flex-col justify-between gap-3" href={conditionPath(c.data.slug)}>
                  <div><h3>{c.data.name}</h3><p className="mt-1 text-[14px] leading-5">{SPECIES_LABELS[c.data.species]}</p></div>
                  <p className="cena">do {formatPLN(summarizeCosts(c).firstYearMax)}</p>
                </CardLink>
              </li>
            ))}
          </ul>
          <ButtonLink variant="drugi" className="mt-6" href="/choroby/">Wszystkie choroby</ButtonLink>
        </div>
      </section>

      <section aria-labelledby="zasady-h" className="sekcja sekcja-mgla">
        <div className="kontener">
          <h2 id="zasady-h">Jak porównujemy?</h2>
          <ul className="mt-6 grid gap-5 md:grid-cols-3">
            {REASONS.map(({ icon: Icon, title, text }) => (
              <li key={title}><Card className="h-full"><Icon size={26} className="text-szary" aria-hidden /><h3 className="mt-3">{title}</h3><p className="mt-1.5 text-[16px] leading-[26px]">{text}</p></Card></li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="pytania-h" className="sekcja">
        <div className="kontener">
          <h2 id="pytania-h" className="mb-5">Częste pytania</h2>
          <Accordion label="Częste pytania" items={FAQ} />
          <p className="mt-5 text-[16px]"><Link className="link" href="/metodologia/">Jak liczymy ranking</Link></p>
        </div>
      </section>
      <JsonLd nodes={[faqNode(FAQ)]} />
    </>
  );
}
