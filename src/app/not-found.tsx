import type { Metadata } from 'next';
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

export default function NotFound() {
  return (
    <SiteShell><div className="kontener py-14 md:py-20">
      <Logo form="znak" width={120} label="" />
      <h1 className="mt-8">Nie ma takiej strony</h1>
      <p className="lead mt-4">Adres mógł się zmienić albo zawiera literówkę. Wróć do wyszukiwarki albo wybierz jeden z działów.</p>
      <div className="mt-6"><ButtonLink href="/">Porównaj oferty</ButtonLink></div>
      <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2">{LINKS.map(([href, label]) => <li key={href}><Link className="link" href={href}>{label}</Link></li>)}</ul>
    </div></SiteShell>
  );
}
