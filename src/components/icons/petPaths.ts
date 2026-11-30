/**
 * Autorski zestaw ikon i ilustracji zwierząt (editorial line-art).
 * Jedno źródło ścieżek dla komponentów Astro, wysp Preact i generatora OG.
 * Ikony 24×24 rysowane obrysem 1.5; elementy oznaczone `fill` są wypełnione kolorem obrysu.
 */

export interface PetShape {
  /** Ścieżki rysowane obrysem. */
  strokes: string[];
  /** Ścieżki wypełnione (oczy, nos, opuszki). */
  fills: string[];
}

/** Głowa psa z opadającymi uszami. */
export const DOG: PetShape = {
  strokes: [
    // czaszka i kufa
    'M7.3 7.6c1.3-1.5 2.9-2.2 4.7-2.2s3.4.7 4.7 2.2c.9 1.1 1.4 2.6 1.4 4.3 0 1.6-.4 2.9-1.1 3.9-.9 1.6-2.7 2.9-5 2.9s-4.1-1.3-5-2.9c-.7-1-1.1-2.3-1.1-3.9 0-1.7.5-3.2 1.4-4.3Z',
    // uszy
    'M7.3 7.6C5.4 6.7 3.3 7.7 3.4 10.4c.1 2.1 1 3.8 2.6 4.4.7.3 1.3-.4 1.3-1.1',
    'M16.7 7.6c1.9-.9 4 .1 3.9 2.8-.1 2.1-1 3.8-2.6 4.4-.7.3-1.3-.4-1.3-1.1',
    // pyszczek
    'M12 15.1v1.3m-1.6.5c.5.5 1 .7 1.6.7s1.1-.2 1.6-.7',
  ],
  fills: [
    'M10.2 11.1a.85.85 0 1 1-1.7 0 .85.85 0 0 1 1.7 0Z',
    'M15.5 11.1a.85.85 0 1 1-1.7 0 .85.85 0 0 1 1.7 0Z',
    'M10.7 13.6c0-.5.6-.8 1.3-.8s1.3.3 1.3.8-.6 1.2-1.3 1.2-1.3-.7-1.3-1.2Z',
  ],
};

/** Głowa kota ze szpiczastymi uszami i wąsami. */
export const CAT: PetShape = {
  strokes: [
    'M5.6 9.6 5.2 4.3l4.1 2.4c.9-.3 1.8-.4 2.7-.4s1.8.1 2.7.4l4.1-2.4-.4 5.3c.6 1 .9 2.1.9 3.3 0 3.8-3.3 6.4-7.3 6.4s-7.3-2.6-7.3-6.4c0-1.2.3-2.3.9-3.3Z',
    // pyszczek
    'M12 14.4v.9m0 0c-.4.6-1 .8-1.6.6m1.6-.6c.4.6 1 .8 1.6.6',
    // wąsy
    'M8.6 14.2 5 13.6m3.6 1.6L5.2 16m10.2-1.8 3.6-.6m-3.6 1.6 3.4.8',
  ],
  fills: [
    'M10.1 11.2a.8.8 0 1 1-1.6 0 .8.8 0 0 1 1.6 0Z',
    'M15.5 11.2a.8.8 0 1 1-1.6 0 .8.8 0 0 1 1.6 0Z',
    'M11.2 13.3h1.6l-.8.9-.8-.9Z',
  ],
};

/** Ślad łapy (24×24, wypełniony). */
export const PAW_FILLS: string[] = [
  'M12 12.2c2.4 0 4.6 2.2 4.6 4.3 0 1.4-1 2.1-2.2 2.1-.9 0-1.5-.4-2.4-.4s-1.5.4-2.4.4c-1.2 0-2.2-.7-2.2-2.1 0-2.1 2.2-4.3 4.6-4.3Z',
  'M6.9 11.6a1.7 2 0 1 1 0-.01Z',
  'M17.1 11.6a1.7 2 0 1 1 0-.01Z',
  'M10.2 8.2a1.7 2.1 0 1 1 0-.01Z',
  'M13.8 8.2a1.7 2.1 0 1 1 0-.01Z',
];

/** Sygnet: tarcza z łapą (32×32). Tarcza obrysem, łapa wypełniona. */
export const MARK = {
  shield: 'M16 3.6 6.5 7.3v6.9c0 6.1 4 11.3 9.5 13.6 5.5-2.3 9.5-7.5 9.5-13.6V7.3L16 3.6Z',
  paw: [
    'M16 15.6c2.2 0 4.1 1.9 4.1 3.8 0 1.2-.9 1.9-1.9 1.9-.8 0-1.3-.4-2.2-.4s-1.4.4-2.2.4c-1 0-1.9-.7-1.9-1.9 0-1.9 1.9-3.8 4.1-3.8Z',
    'M11.6 15.2a1.45 1.75 0 1 1 0-.01Z',
    'M20.4 15.2a1.45 1.75 0 1 1 0-.01Z',
    'M14.1 12.1a1.45 1.8 0 1 1 0-.01Z',
    'M17.9 12.1a1.45 1.8 0 1 1 0-.01Z',
  ],
};

export type SizeCategory = 'small' | 'medium' | 'large' | 'giant';
export const SIZE_ORDER: SizeCategory[] = ['small', 'medium', 'large', 'giant'];
export const SIZE_LABELS: Record<SizeCategory, string> = {
  small: 'mały',
  medium: 'średni',
  large: 'duży',
  giant: 'olbrzymi',
};
/** Skala sylwetki w szeregu wielkości (px dla ikony 24×24). */
export const SIZE_PX: Record<SizeCategory, number> = { small: 14, medium: 18, large: 22, giant: 26 };

/** Składa pełny dokument SVG (np. dla satori lub data URI). */
export function petSvg(shape: PetShape, opts: { size: number; stroke: string; strokeWidth?: number }): string {
  const sw = opts.strokeWidth ?? 1.5;
  const strokes = shape.strokes
    .map((d) => `<path d="${d}" fill="none" stroke="${opts.stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`)
    .join('');
  const fills = shape.fills.map((d) => `<path d="${d}" fill="${opts.stroke}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${opts.size}" height="${opts.size}" viewBox="0 0 24 24">${strokes}${fills}</svg>`;
}

export function markSvg(opts: { size: number; bg: string; fg: string }): string {
  const paw = MARK.paw.map((d) => `<path d="${d}" fill="${opts.fg}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${opts.size}" height="${opts.size}" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="${opts.bg}"/><path d="${MARK.shield}" fill="none" stroke="${opts.fg}" stroke-width="1.6" stroke-linejoin="round"/>${paw}</svg>`;
}
