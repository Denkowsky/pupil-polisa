// @ts-check
import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

/**
 * Adres produkcyjny (canonical, sitemap, JSON-LD, OG). Po podpięciu domeny .pl ustaw w Cloudflare Pages
 * zmienną środowiskową SITE_URL (np. https://twojadomena.pl) i zrób redeploy — bez zmian w kodzie.
 */
const SITE_URL = (process.env.SITE_URL || 'https://pupil-polisa.pages.dev').replace(/\/+$/, '');

export default defineConfig({
  site: SITE_URL,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  integrations: [
    preact({ compat: false }),
    sitemap({
      filter: (page) => !page.endsWith('/404/'),
      changefreq: 'weekly',
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
    // Natywny moduł renderujący PNG — nie bundlować.
    ssr: { external: ['@resvg/resvg-js'] },
    optimizeDeps: { exclude: ['@resvg/resvg-js'] },
  },
});
