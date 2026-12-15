import { readImage } from '@/server/media-repository';

const NAME = /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.webp$/;

/** Pliki biblioteki. Zawartość pod danym adresem nigdy się nie zmienia, więc przeglądarka i CDN mogą ją trzymać na stałe. */
export async function GET(_request: Request, { params }: RouteContext<'/media/[file]'>): Promise<Response> {
  const id = NAME.exec((await params).file)?.[1];
  const data = id && process.env.DATABASE_URL ? await readImage(id) : undefined;
  if (!data) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return new Response(new Uint8Array(data), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable' } });
}
