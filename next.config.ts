import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
];

const config: NextConfig = {
  // Adresy kończą się ukośnikiem, tak jak w dotychczasowej wersji serwisu (canonical i linki z Google).
  trailingSlash: true,
  poweredByHeader: false,
  headers: async () => [{ source: '/:path*', headers: securityHeaders }],
  // Dotychczasowa mapa strony zgłoszona w wyszukiwarkach.
  redirects: async () => [
    { source: '/sitemap-index.xml', destination: '/sitemap.xml', permanent: true },
    { source: '/sitemap-0.xml', destination: '/sitemap.xml', permanent: true },
  ],
};

export default config;
