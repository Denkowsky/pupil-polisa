import Image from 'next/image';
import type { OfferLogo } from '@/server/site-images';

/** Logo z panelu na białym tle, w polu o stałej wysokości. Bez logo nic nie pokazujemy. */
export function InsurerLogo({ logo }: { logo: OfferLogo }) {
  return (
    <span className="grid h-11 w-[88px] shrink-0 place-items-center overflow-hidden rounded-numer border border-linia bg-white p-1.5">
      <Image src={logo.src} alt={logo.alt} width={logo.width} height={logo.height} sizes="88px" className="max-h-full w-auto max-w-full object-contain" />
    </span>
  );
}
