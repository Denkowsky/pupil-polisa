import { after } from 'next/server';
import { siteOrigin } from '@/config/site';
import { isBot, isPlacement, placementOf, publicPath } from '@/lib/click-tracking';
import { getInsurers } from '@/lib/content';
import { recordClick } from '@/server/analytics';

const noStore = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };

/** Nasza strona z nagłówka Referer. Adresy innych serwisów pomijamy. */
function sourcePath(request: Request): string | null {
  const referer = request.headers.get('referer');
  if (!referer || !URL.canParse(referer)) return null;
  const from = new URL(referer);
  return from.host === request.headers.get('host') || from.origin === siteOrigin.origin ? publicPath(from.pathname) : null;
}

export async function GET(request: Request, { params }: RouteContext<'/go/[slug]'>): Promise<Response> {
  const { slug } = await params;
  const offer = (await getInsurers()).find((o) => o.id === slug);
  // Wycofana oferta: zamiast błędu pokazujemy aktualny ranking.
  if (!offer) return new Response(null, { status: 302, headers: { ...noStore, Location: '/ranking/' } });

  const prefetch = /prefetch|prerender/.test(`${request.headers.get('sec-purpose')} ${request.headers.get('purpose')}`);
  if (process.env.DATABASE_URL && request.method === 'GET' && !prefetch && !isBot(request.headers.get('user-agent'))) {
    const source = sourcePath(request);
    const wanted = new URL(request.url).searchParams.get('z');
    const placement = isPlacement(wanted) ? wanted : placementOf(source);
    // Zapis nie opóźnia przejścia, a jego błąd go nie blokuje.
    after(() => recordClick(request, slug, placement, source).catch(() => console.error('[pomiar] Nie udało się zapisać przejścia do oferty.')));
  }
  return new Response(null, { status: 302, headers: { ...noStore, Location: offer.data.affiliateUrl } });
}
