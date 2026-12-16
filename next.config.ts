import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Panel pokazuje naszą stronę w ramce (Heatmapa). Inne serwisy nie mogą jej osadzać.
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
];

const config: NextConfig = {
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
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }, { key: 'Cache-Control', value: 'private, no-store' }, { key: 'X-Frame-Options', value: 'DENY' }],
    })),
  ],
  // Dotychczasowa mapa strony zgłoszona w wyszukiwarkach.
  redirects: async () => [
    { source: '/sitemap-index.xml', destination: '/sitemap.xml', permanent: true },
    { source: '/sitemap-0.xml', destination: '/sitemap.xml', permanent: true },
  ],
};

export default config;
