/**
 * Dziś żaden link do oferty nie jest afiliacyjny, więc nie oznaczamy go jako partnerski i nie piszemy o prowizji.
 * Po podpisaniu pierwszej umowy zmień na true: zmienią się teksty, atrybuty linków i informacja w stopce.
 */
export const AFFILIATE_ACTIVE: boolean = false;

export const OFFER_LINK_REL = AFFILIATE_ACTIVE ? 'sponsored nofollow noopener' : 'nofollow noopener';

export const COMMISSION_NOTE = AFFILIATE_ACTIVE
  ? 'Zarabiamy prowizję od części ofert. Kolejność w rankingu od niej nie zależy.'
  : 'Dziś nie zarabiamy na linkach do ofert. Gdy to się zmieni, oznaczymy je, a kolejność w rankingu nadal nie będzie zależeć od prowizji.';
