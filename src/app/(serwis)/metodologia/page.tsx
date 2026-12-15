import Link from 'next/link';
import { getTexts } from '@/server/site-values';
import { RichText } from '@/components/ui/rich-text';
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
  const t = await getTexts();
  const insurers = [...(await getInsurers())].sort((a, b) => a.data.productName.localeCompare(b.data.productName, 'pl'));
  const breeds = getBreeds();
  const updated = new Date(Math.max(...breeds.map((b) => b.data.updatedAt.getTime())));
  const refund = Math.round(ASSUMPTIONS.reimbursementRate * 100);
  const email = LEGAL.administrator.email as string;
  const crumbs = [{ name: 'Strona główna', path: '/' }, { name: 'Jak liczymy ranking', path: PATH }];

  return (
    <>
      <PageHeader crumbs={crumbs} title={(await findPage(PATH))!.h1} lead={t('metodologia.start.lead')}>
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
          { id: 'ocena', title: t('metodologia.start.ocenaTytul'), content: <div className="mt-4 [&_p]:mt-0"><ScoringMethod /><p className="mt-4! max-w-[800px]">{t('metodologia.start.ocenaUwaga')}</p></div> },
          {
            id: 'polisy',
            title: t('metodologia.dane.polisyTytul'),
            content: (
              <>
                <div className="mb-6"><RichText text={t('metodologia.dane.polisy')} /></div>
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
            title: t('metodologia.dane.kosztyTytul'),
            content: <RichText text={t('metodologia.dane.koszty')} />,
          },
          {
            id: 'ryzyko',
            title: t('metodologia.dane.ryzykoTytul'),
            content: (
              <>
                <RichText text={t('metodologia.dane.ryzyko')} />
                <ul>{[1, 2, 3, 4, 5].map((n) => <li key={n}>{n}: {RISK_LABELS[n]!.toLowerCase()}</li>)}</ul>
                <RichText text={t('metodologia.dane.ryzykoUwaga')} />
              </>
            ),
          },
          {
            id: 'kalkulator',
            title: t('metodologia.zasady.kalkulatorTytul'),
            content: (
              <RichText
                text={t('metodologia.zasady.kalkulator', {
                  mnoznik_mlody: decimal(ASSUMPTIONS.ageMultiplier.young),
                  mnoznik_dorosly: decimal(ASSUMPTIONS.ageMultiplier.adult),
                  mnoznik_senior: decimal(ASSUMPTIONS.ageMultiplier.senior),
                  zwrot: refund,
                  udzial: 100 - refund,
                  limit_podstawowy: formatPLN(ASSUMPTIONS.annualLimitPLN.basic),
                  limit_rozszerzony: formatPLN(ASSUMPTIONS.annualLimitPLN.extended),
                })}
              />
            ),
          },
          {
            id: 'niezaleznosc',
            title: t('metodologia.zasady.zarobkiTytul'),
            content: <RichText text={t('metodologia.zasady.zarobki', { prowizja: COMMISSION_NOTE, zasada_prowizji: AFFILIATE_ACTIVE ? 'Pokazujemy też oferty, od których nie mamy prowizji.' : 'Prowizja nie zmieni ceny polisy.' })} />,
          },
          {
            id: 'bledy',
            title: t('metodologia.zasady.bledyTytul'),
            content: (
              <>
                <RichText text={t('metodologia.zasady.bledy')} />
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
