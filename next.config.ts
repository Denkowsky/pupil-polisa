import type { NextConfig } from 'next';

/** Strona nie ładuje niczego z obcych serwerów. `unsafe-inline` zostaje, bo Next wstawia skrypty startowe w statyczny HTML. */
const contentPolicy = (frames: string) =>
  [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${frames}`,
  ].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentPolicy("'self'") },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Panel pokazuje naszą stronę w ramce (Heatmapa). Inne serwisy nie mogą jej osadzać.
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
];

/** Po publikacji jeden adres: www i techniczny adres Vercela prowadzą na domenę główną. API pomijamy, bo harmonogram Vercela nie podąża za przekierowaniami. */
const mainHost = new URL(process.env.SITE_URL || 'https://spokojnyogon.pl').host;
const oneAddress = process.env.VERCEL_ENV === 'production' && process.env.SITE_INDEXING_ENABLED === 'true';
const hostRedirects = oneAddress ? [{ source: '/:path((?!api/|_next/).*)', missing: [{ type: 'host' as const, value: mainHost.replaceAll('.', '\\.') }], destination: `https://${mainHost}/:path`, permanent: true }] : [];

const config: NextConfig = {
  images: {
    formats: ['image/avif', 'image/webp'],
    // Zdjęcia ras zmieniają się rzadko, a pliki z panelu mają niepowtarzalne adresy.
    minimumCacheTTL: 2_678_400,
  },
  // Adresy kończą się ukośnikiem, tak jak w dotychczasowej wersji serwisu (canonical i linki z Google).
  trailingSlash: true,
  poweredByHeader: false,
  // Pliki czytane z dysku także po wdrożeniu, gdy serwer odświeża stronę po zmianie w panelu.
  outputFileTracingIncludes: { '/*': ['./src/content/**/*.json', './public/brand/*.svg', './node_modules/@fontsource/{inter,plus-jakarta-sans}/files/*-latin*-{500,800}-normal.woff'] },
  headers: async () => [
    { source: '/:path*', headers: securityHeaders },
    // Panel i jego API nie trafiają do wyszukiwarek ani do pamięci podręcznej.
    ...['/admin/:path*', '/api/:path*'].map((source) => ({
      source,
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }, { key: 'Cache-Control', value: 'private, no-store' }, { key: 'X-Frame-Options', value: 'DENY' }, { key: 'Content-Security-Policy', value: contentPolicy("'none'") }],
    })),
  ],
  // Dotychczasowa mapa strony zgłoszona w wyszukiwarkach.
  redirects: async () => [
    ...hostRedirects,
    { source: '/sitemap-index.xml', destination: '/sitemap.xml', permanent: true },
    { source: '/sitemap-0.xml', destination: '/sitemap.xml', permanent: true },
  ],
};

export default config;
