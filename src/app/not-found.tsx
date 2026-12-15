import type { Metadata } from 'next';
import { getTexts } from '@/server/site-values';
import Link from 'next/link';
import { Logo } from '@/components/brand/logo';
import { SiteShell } from '@/components/site/site-shell';
import { ButtonLink } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Nie ma takiej strony | SpokojnyOgon', robots: { index: false } };

const LINKS = [
  ['/ranking/', 'Ranking polis'],
  ['/ubezpieczenie-psa/', 'Rasy psów'],
  ['/ubezpieczenie-kota/', 'Rasy kotów'],
  ['/choroby/', 'Choroby i koszty leczenia'],
] as const;

export default async function NotFound() {
  const t = await getTexts();
  return (
    <SiteShell><div className="kontener py-14 md:py-20">
      <Logo form="znak" width={120} label="" />
      <h1 className="mt-8">{t('brakStrony.tytul')}</h1>
      <p className="lead mt-4">{t('brakStrony.opis')}</p>
      <div className="mt-6"><ButtonLink href="/">{t('brakStrony.przycisk')}</ButtonLink></div>
      <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2">{LINKS.map(([href, label]) => <li key={href}><Link className="link" href={href}>{label}</Link></li>)}</ul>
    </div></SiteShell>
  );
}
