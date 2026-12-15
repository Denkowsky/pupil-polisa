import Link from 'next/link';
import { JsonLd } from '@/components/json-ld';
import { ScoringMethod } from '@/components/ranking/scoring-method';
import { Article } from '@/components/site/article';
import { PageHeader, Stats } from '@/components/site/page-header';
import { StackTable } from '@/components/ui/stack-table';
import { AFFILIATE_ACTIVE, COMMISSION_NOTE } from '@/config/affiliate';
import { LEGAL } from '@/config/legal';
import { siteOrigin } from '@/config/site';
import { ASSUMPTIONS } from '@/lib/calculator';
import { getBreeds, getInsurers } from '@/lib/content';
import { RISK_LABELS, formatDate, formatPLN, plural } from '@/lib/format';
import { findPage, pageMetadata } from '@/lib/pages';
import { breadcrumbNode } from '@/lib/schema';

const PATH = '/metodologia/';
export const generateMetadata = () => pageMetadata(PATH);

const decimal = (n: number) => String(n).replace('.', ',');

export default async function MethodologyPage() {
  const insurers = [...(await getInsurers())].sort((a, b) => a.data.productName.localeCompare(b.data.productName, 'pl'));
  const breeds = getBreeds();
  const updated = new Date(Math.max(...breeds.map((b) => b.data.updatedAt.getTime())));
  const refund = Math.round(ASSUMPTIONS.reimbursementRate * 100);
  const email = LEGAL.administrator.email as string;
  const crumbs = [{ name: 'Strona główna', path: '/' }, { name: 'Jak liczymy ranking', path: PATH }];

  return (
    <>
      <PageHeader crumbs={crumbs} title={(await findPage(PATH))!.h1} lead="Piszemy, skąd mamy liczby, jak powstaje ranking i gdzie kończy się dokładność naszych danych.">
        <Stats
          items={[
            { label: 'Oferty sprawdzone w OWU', value: `${insurers.filter((i) => i.data.verification.status === 'verified').length} z ${insurers.length}` },
            { label: 'Rasy w bazie', value: breeds.length },
            { label: 'Ostatnia zmiana danych ras', value: <time dateTime={updated.toISOString().slice(0, 10)}>{formatDate(updated)}</time> },
          ]}
        />
      </PageHeader>
      <Article
        sections={[
          { id: 'ocena', title: 'Jak liczymy ranking', content: <div className="mt-4 [&_p]:mt-0"><ScoringMethod /><p className="mt-4! max-w-[800px]">Polisy i abonamenty weterynaryjne układamy w osobnych listach, bo to różne produkty.</p></div> },
          {
            id: 'polisy',
            title: 'Dane o polisach',
            content: (
              <>
                <p>Sumę ubezpieczenia, udział własny, karencje, limit wieku i zakres ochrony przepisujemy z ogólnych warunków ubezpieczenia (OWU), kart produktu i stron ubezpieczycieli.</p>
                <p className="mb-6">Ofertę oznaczamy jako sprawdzoną dopiero wtedy, gdy każdy parametr potwierdzimy w aktualnym dokumencie. Do tego czasu przy ofercie piszemy, co jest jeszcze do potwierdzenia.</p>
                <StackTable
                  caption="Stan sprawdzenia ofert w OWU"
                  columns={['Oferta', 'Stan', 'Źródła']}
                  rows={insurers.map(({ data: d }) => {
                    const v = d.verification;
                    return {
                      key: d.slug,
                      header: <>{d.productName}<span className="drobny block font-normal">{d.insurerName}</span></>,
                      cells: [
                        v.status === 'verified' && v.checkedAt ? `Sprawdzona ${formatDate(v.checkedAt)}` : `Do potwierdzenia: ${v.pendingFields.length} ${plural(v.pendingFields.length, ['parametr', 'parametry', 'parametrów'])}`,
                        <span key="zrodla" className="inline-flex flex-wrap gap-x-3">
                          {v.sources.map((src, i) => <a key={src} className="link" href={src} target="_blank" rel="nofollow noopener">{new URL(src).hostname.replace(/^www\./, '')}{v.sources.length > 1 && ` (${i + 1})`}<span className="sr-only"> (nowa karta)</span></a>)}
                        </span>,
                      ],
                    };
                  })}
                />
              </>
            ),
          },
          {
            id: 'koszty',
            title: 'Koszty leczenia',
            content: (
              <>
                <p>Podajemy przedział dla całego leczenia: diagnostyki, zabiegu lub terapii i opieki po zabiegu w polskich przychodniach i klinikach. Dolna granica to prostsze przypadki i mniejsze miejscowości, górna to kliniki specjalistyczne w dużych miastach i powikłania.</p>
                <ul>
                  <li><strong className="font-semibold">Jednorazowo:</strong> jeden zabieg albo zamknięte leczenie, np. operacja.</li>
                  <li><strong className="font-semibold">Rocznie:</strong> rok leczenia choroby przewlekłej, czyli leki, kontrole i dieta lecznicza.</li>
                </ul>
                <p>Kwoty są orientacyjne. Rachunek w Twojej klinice może być inny. Datę ostatniej zmiany znajdziesz przy każdej rasie i chorobie.</p>
              </>
            ),
          },
          {
            id: 'ryzyko',
            title: 'Skala ryzyka od 1 do 5',
            content: (
              <>
                <p>To nasza ocena redakcyjna. Łączy częstość chorób typowych dla rasy, koszt ich leczenia i to, jak często ubezpieczyciele wyłączają je z ochrony. Ubezpieczyciele nie używają jej do liczenia składek.</p>
                <ul>{[1, 2, 3, 4, 5].map((n) => <li key={n}>{n}: {RISK_LABELS[n]!.toLowerCase()}</li>)}</ul>
                <p>Składka przy rasie to orientacyjny przedział dla polisy kosztów leczenia, a nie oferta. Dokładną kwotę poda ubezpieczyciel.</p>
              </>
            ),
          },
          {
            id: 'kalkulator',
            title: 'Kalkulator na stronie rasy',
            content: (
              <>
                <p>Kalkulator zestawia roczną składkę z kosztem leczenia jednej choroby typowej dla rasy. Liczy od środka przedziału kosztów i przyjmuje stałe założenia:</p>
                <ul>
                  <li>Składka w wariancie podstawowym to dolna granica przedziału dla rasy, w rozszerzonym górna. Mnożnik wieku: {decimal(ASSUMPTIONS.ageMultiplier.young)} do 1 roku, {decimal(ASSUMPTIONS.ageMultiplier.adult)} od 1 do 7 lat, {decimal(ASSUMPTIONS.ageMultiplier.senior)} od 8 lat.</li>
                  <li>Polisa zwraca {refund}% kosztów, a {100 - refund}% to udział własny.</li>
                  <li>Roczny limit zwrotu to {formatPLN(ASSUMPTIONS.annualLimitPLN.basic)} w wariancie podstawowym i {formatPLN(ASSUMPTIONS.annualLimitPLN.extended)} w rozszerzonym.</li>
                  <li>Wariant podstawowy nie obejmuje chorób, które OWU często wyłączają.</li>
                </ul>
                <p>Wynik dotyczy roku, w którym zwierzę zachoruje. Nie uwzględnia lat bez leczenia ani zmiany składki z wiekiem.</p>
              </>
            ),
          },
          {
            id: 'niezaleznosc',
            title: 'Na czym zarabiamy',
            content: (
              <>
                <p>{COMMISSION_NOTE}</p>
                <ul>
                  <li>Nie przyjmujemy opłat za miejsce w zestawieniu ani za treść opisu oferty.</li>
                  <li>{AFFILIATE_ACTIVE ? 'Pokazujemy też oferty, od których nie mamy prowizji.' : 'Prowizja nie zmieni ceny polisy.'}</li>
                  <li>Wyłączenia i ograniczenia opisujemy tak samo u wszystkich ubezpieczycieli.</li>
                  <li>Nie jesteśmy ubezpieczycielem ani agentem. Umowę zawierasz bezpośrednio z ubezpieczycielem albo pośrednikiem.</li>
                </ul>
              </>
            ),
          },
          {
            id: 'bledy',
            title: 'Aktualizacje i błędy',
            content: (
              <>
                <p>Ubezpieczyciele zmieniają OWU i składki. Gdy dowiadujemy się o zmianie dokumentu, sprawdzamy parametry oferty od nowa.</p>
                <p>
                  {email
                    ? <>Widzisz nieaktualną liczbę? Napisz na <a className="link" href={`mailto:${email}`}>{email}</a>, najlepiej z linkiem do dokumentu.</>
                    : <>Widzisz nieaktualną liczbę? Daj nam znać. Kontakt znajdziesz w <Link className="link" href="/polityka-prywatnosci/">polityce prywatności</Link>.</>}
                </p>
              </>
            ),
          },
        ]}
      />
      <JsonLd nodes={[breadcrumbNode(crumbs, siteOrigin)]} />
    </>
  );
}
