import type { Metadata } from 'next';
import Link from 'next/link';
import { JsonLd } from '@/components/json-ld';
import { SITE, indexingEnabled, siteOrigin } from '@/config/site';
import { CONDITIONS_HUB_PATH } from '@/lib/conditions';
import { COMPARISONS_HUB_PATH, INSURERS_HUB_PATH, RANKING_PATH } from '@/lib/insurers';
import { organizationNode, websiteNode } from '@/lib/schema';
import { speciesHubPath } from '@/lib/species';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: siteOrigin,
  title: SITE.name,
  description: SITE.defaultDescription,
  robots: indexingEnabled ? undefined : { index: false, follow: false },
};

const nav = [
  { href: '/', label: 'Strona główna' },
  { href: RANKING_PATH, label: 'Ranking' },
  { href: speciesHubPath('dog'), label: 'Psy' },
  { href: speciesHubPath('cat'), label: 'Koty' },
  { href: CONDITIONS_HUB_PATH, label: 'Choroby' },
  { href: INSURERS_HUB_PATH, label: 'Ubezpieczyciele' },
  { href: COMPARISONS_HUB_PATH, label: 'Porównania' },
  { href: '/metodologia/', label: 'Metodologia' },
  { href: '/polityka-prywatnosci/', label: 'Polityka prywatności' },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={SITE.lang}>
      <body>
        <a href="#tresc" className="btn btn-akcja sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-2 focus-visible:left-2 focus-visible:z-10">
          Przejdź do treści
        </a>
        <header className="kontener border-b border-linia py-3">
          <nav aria-label="Główna nawigacja">
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[14px]">
              {nav.map((item) => (
                <li key={item.href}>
                  <Link className="link" href={item.href}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        </header>
        <main id="tresc">{children}</main>
        <JsonLd nodes={[organizationNode(siteOrigin), websiteNode(siteOrigin)]} />
      </body>
    </html>
  );
}
