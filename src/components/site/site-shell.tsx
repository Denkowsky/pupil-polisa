import { JsonLd } from '@/components/json-ld';
import { SiteFooter } from '@/components/site/footer';
import { SiteHeader } from '@/components/site/header';
import { siteOrigin } from '@/config/site';
import { organizationNode, websiteNode } from '@/lib/schema';

/** Rama strony publicznej. Panel ma własną, dlatego nagłówek i stopka nie są w głównym układzie. */
export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="tresc" tabIndex={-1} className="outline-none">{children}</main>
      <SiteFooter />
      <JsonLd nodes={[organizationNode(siteOrigin), websiteNode(siteOrigin)]} />
    </>
  );
}
