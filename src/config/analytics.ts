/**
 * Cloudflare Web Analytics: statystyki bez plików cookie i bez pamięci przeglądarki.
 * Włączane wyłącznie, gdy w Cloudflare Pages ustawiono zmienną PUBLIC_CF_ANALYTICS_TOKEN (odczyt przy buildzie).
 */
export const CF_ANALYTICS_TOKEN = (import.meta.env.PUBLIC_CF_ANALYTICS_TOKEN ?? '').trim();
export const analyticsEnabled = CF_ANALYTICS_TOKEN.length > 0;
