import type { Metadata } from 'next';
import { JsonLd } from '@/components/json-ld';
import { SiteFooter } from '@/components/site/footer';
import { SiteHeader } from '@/components/site/header';
import { SITE, indexingEnabled, siteOrigin } from '@/config/site';
import { organizationNode, websiteNode } from '@/lib/schema';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: siteOrigin,
  title: SITE.name,
  description: SITE.defaultDescription,
  robots: indexingEnabled ? undefined : { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={SITE.lang}>
      <body>
        <a href="#tresc" className="btn btn-akcja sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-2 focus-visible:left-2 focus-visible:z-10">
          Przejdź do treści
        </a>
        <SiteHeader />
        <main id="tresc" tabIndex={-1} className="outline-none">{children}</main>
        <SiteFooter />
        <JsonLd nodes={[organizationNode(siteOrigin), websiteNode(siteOrigin)]} />
      </body>
    </html>
  );
}
