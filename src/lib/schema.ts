import { blogOgPath, type PostSummary } from '@/lib/blog';
import type { InsurerEntry } from '@/lib/content';
import { SITE } from '@/config/site';

/** Typ węzła JSON-LD — celowo luźny, schema.org ma setki typów. */
export type JsonLdNode = { '@type': string; '@id'?: string; [key: string]: unknown };

export interface Crumb {
  name: string;
  path: string;
}

export function absoluteUrl(path: string, site: URL): string {
  return new URL(path, site).href;
}

export function organizationNode(site: URL): JsonLdNode {
  return {
    '@type': 'Organization',
    '@id': absoluteUrl('/#organization', site),
    name: SITE.name,
    url: site.href,
    logo: absoluteUrl('/brand/znak-plakietka.svg', site),
  };
}

export function websiteNode(site: URL): JsonLdNode {
  return {
    '@type': 'WebSite',
    '@id': absoluteUrl('/#website', site),
    url: site.href,
    name: SITE.name,
    inLanguage: 'pl-PL',
    publisher: { '@id': absoluteUrl('/#organization', site) },
  };
}

/** Strona z treścią redakcyjną: rasa, choroba, oferta, porównanie. */
export function webPageNode(page: { path: string; title: string; description: string; updatedAt?: Date }, site: URL, about?: unknown): JsonLdNode {
  const url = absoluteUrl(page.path, site);
  return {
    '@type': 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name: page.title,
    description: page.description,
    inLanguage: 'pl-PL',
    isPartOf: { '@id': absoluteUrl('/#website', site) },
    ...(page.updatedAt ? { dateModified: page.updatedAt.toISOString() } : {}),
    ...(about ? { about } : {}),
  };
}

/** Wpis z Poradnika. Autorem jest redakcja serwisu, bo wpisy nie mają osobnych autorów. */
export function blogPostNode(post: PostSummary, path: string, site: URL): JsonLdNode {
  const url = absoluteUrl(path, site);
  return {
    '@type': 'BlogPosting',
    '@id': `${url}#wpis`,
    mainEntityOfPage: url,
    headline: post.title,
    description: post.description,
    inLanguage: 'pl-PL',
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    image: absoluteUrl(post.cover?.src ?? blogOgPath(post.slug), site),
    author: { '@id': absoluteUrl('/#organization', site) },
    publisher: { '@id': absoluteUrl('/#organization', site) },
    ...(post.tags.length > 0 ? { keywords: post.tags.join(', ') } : {}),
  };
}

export function itemListNode(name: string, items: { name: string; path: string }[], site: URL): JsonLdNode {
  return {
    '@type': 'ItemList',
    name,
    itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, url: absoluteUrl(item.path, site) })),
  };
}

export function breadcrumbNode(crumbs: Crumb[], site: URL): JsonLdNode {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: absoluteUrl(c.path, site),
    })),
  };
}

export function faqNode(faq: { question: string; answer: string }[]): JsonLdNode {
  return {
    '@type': 'FAQPage',
    mainEntity: faq.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };
}

export function insurerProductsNode(
  insurers: InsurerEntry[],
  species: 'dog' | 'cat',
  pageUrl: string,
): JsonLdNode {
  return {
    '@type': 'ItemList',
    name: `Ubezpieczenia kosztów leczenia — ${species === 'dog' ? 'psy' : 'koty'}`,
    itemListElement: insurers.map((ins, i) => {
      const { data } = ins;
      const premium = data.monthlyPremiumFromPLN[species];
      const product: JsonLdNode = {
        '@type': 'FinancialProduct',
        '@id': `${pageUrl}#${data.slug}`,
        name: data.productName,
        category: 'Ubezpieczenie kosztów leczenia weterynaryjnego',
        provider: { '@type': 'Organization', name: data.insurerName },
        areaServed: { '@type': 'Country', name: 'Polska' },
        ...(data.owuUrl ? { termsOfService: data.owuUrl } : {}),
        ...(premium !== undefined
          ? {
              offers: {
                '@type': 'Offer',
                priceCurrency: 'PLN',
                priceSpecification: {
                  '@type': 'UnitPriceSpecification',
                  minPrice: premium,
                  priceCurrency: 'PLN',
                  unitText: 'miesięcznie',
                },
              },
            }
          : {}),
      };
      return { '@type': 'ListItem', position: i + 1, item: product };
    }),
  };
}

/** Serializacja bezpieczna dla <script>: neutralizuje "</script>" i separatory linii JS. */
export function serializeJsonLd(nodes: JsonLdNode[]): string {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes })
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
