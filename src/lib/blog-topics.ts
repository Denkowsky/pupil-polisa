/** Adresy i tematy Poradnika, osobno od `blog.ts`, żeby biblioteka walidacji nie trafiała do skryptów strony publicznej. */
export const BLOG_PATH = '/blog/';
export const blogPath = (slug: string): string => `${BLOG_PATH}${slug}/`;
export const blogOgPath = (slug: string): string => `/og/poradnik-${slug}.png`;

export const TOPICS = { wybor: 'Wybór polisy', owu: 'OWU i szkody', koszty: 'Koszty leczenia', zdrowie: 'Zdrowie' } as const;
export type Topic = keyof typeof TOPICS;
