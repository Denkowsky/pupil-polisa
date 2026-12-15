import { ImageResponse } from 'next/og';
import { OG_SIZE, OgImage, getOgCards, getOgFonts } from '@/lib/og';

export const dynamic = 'force-static';
export const generateStaticParams = async () => [...(await getOgCards()).keys()].map((path) => ({ image: path.replace('/og/', '') }));

export async function GET(_request: Request, { params }: RouteContext<'/og/[image]'>) {
  const card = (await getOgCards()).get(`/og/${(await params).image}`);
  if (!card) return new Response(null, { status: 404 });
  return new ImageResponse(<OgImage {...card} />, { ...OG_SIZE, fonts: getOgFonts() });
}
