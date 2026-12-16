/** Miejsca, z których ktoś może przejść do ubezpieczyciela. */
export const PLACEMENTS = {
  home: 'Strona główna',
  ranking: 'Ranking',
  hub: 'Lista ras',
  breed: 'Strona rasy',
  condition: 'Strona choroby',
  insurer: 'Opis oferty',
  comparison: 'Porównanie 1:1',
  article: 'Poradnik',
  advisor: 'AI Doradca',
  other: 'Inne',
} as const;
export type Placement = keyof typeof PLACEMENTS;

export const isPlacement = (value: string | null | undefined): value is Placement => !!value && Object.hasOwn(PLACEMENTS, value);

/** Adres pośredni: serwer dolicza przejście i od razu przekierowuje do ubezpieczyciela. Działa bez JavaScriptu. */
export const outboundPath = (slug: string, placement?: Placement): string => `/go/${slug}/${placement ? `?z=${placement}` : ''}`;

/** Ścieżka naszej strony bez parametrów (mogą zawierać wybory użytkownika) albo `null`, gdy to nie jest publiczna strona. */
export function publicPath(value: string): string | null {
  const path = value.split(/[?#]/)[0]!.toLowerCase().replace(/\/*$/, '/');
  return /^\/[a-z0-9/_-]{0,160}$/.test(path) && !/^\/(admin|api|go|media|og|biblioteka)\//.test(path) ? path : null;
}

export function placementOf(path: string | null): Placement {
  if (path === null) return 'other';
  if (path === '/') return 'home';
  const [section, page] = path.split('/').filter(Boolean);
  switch (section) {
    case 'ranking': return 'ranking';
    case 'ubezpieczenie-psa':
    case 'ubezpieczenie-kota': return page ? 'breed' : 'hub';
    case 'choroby': return 'condition';
    case 'ubezpieczyciel':
    case 'ubezpieczyciele': return 'insurer';
    case 'porownanie': return 'comparison';
    case 'blog': return 'article';
    default: return 'other';
  }
}

/** Roboty i podglądy linków nie są przejściami. */
export const isBot = (userAgent: string | null): boolean => !userAgent || /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|headless|lighthouse|curl|wget|python|axios|node/i.test(userAgent);
