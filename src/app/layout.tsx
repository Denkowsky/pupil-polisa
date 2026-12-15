import type { Metadata } from 'next';
import { SITE, indexingEnabled, siteOrigin } from '@/config/site';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: siteOrigin,
  title: SITE.name,
  description: SITE.defaultDescription,
  robots: indexingEnabled ? undefined : { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={SITE.lang} data-scroll-behavior="smooth">
      <body>
        <a href="#tresc" className="btn btn-akcja sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-2 focus-visible:left-2 focus-visible:z-10">
          Przejdź do treści
        </a>
        {children}
      </body>
    </html>
  );
}
