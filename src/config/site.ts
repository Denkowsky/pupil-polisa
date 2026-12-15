/** Adres produkcyjny bez końcowego ukośnika. */
const siteUrl = (process.env.SITE_URL || 'https://spokojnyogon.pl').replace(/\/+$/, '');

export const SITE = {
  name: 'SpokojnyOgon',
  url: siteUrl,
  locale: 'pl_PL',
  lang: 'pl',
  tagline: 'Porównaj polisy dla psa i kota w 2 minuty.',
  defaultDescription:
    'Porównaj polisy dla psa i kota w 2 minuty: zakres, limity, karencje i cenę w jednym miejscu. Bezpłatnie i z jawną informacją o prowizji.',
} as const;

/**
 * Indeksowanie włączamy świadomie: wymaga SITE_INDEXING_ENABLED=true oraz adresu HTTPS.
 * Podglądy i środowiska lokalne pozostają poza wyszukiwarkami.
 */
export const indexingEnabled = process.env.SITE_INDEXING_ENABLED === 'true' && siteUrl.startsWith('https://');

export const siteOrigin = new URL(`${siteUrl}/`);
