import 'server-only';
import type { Metadata } from 'next';
import { cache } from 'react';
import { SITE } from '@/config/site';
import { maxTreatmentCost } from '@/lib/breeds';
import { CONDITIONS_HUB_PATH, conditionOgPath, conditionPath, summarizeCosts } from '@/lib/conditions';
import { getBreeds, getConditions, getInsurers } from '@/lib/content';
import { formatPLN, formatPLNRange } from '@/lib/format';
import {
  COMPARISONS_HUB_PATH,
  INSURERS_HUB_PATH,
  PRODUCT_TYPE_LABELS,
  RANKING_OG_PATH,
  RANKING_PATH,
  allPairs,
  comparisonOgPath,
  comparisonPath,
  deductibleText,
  differenceSummary,
  insurerOgPath,
  insurerPath,
  sumText,
} from '@/lib/insurers';
import { BLOG_PATH, blogOgPath, blogPath } from '@/lib/blog';
import { livePosts } from '@/server/public-blog';
import { getTexts } from '@/server/site-values';
import { DEFAULT_OG_PATH, SPECIES, SPECIES_LIST, breedOgPath, breedPath, speciesHubPath } from '@/lib/species';

/** Jeden publiczny adres serwisu z jego metadanymi. */
export interface PageInfo {
  path: string;
  title: string;
  description: string;
  h1: string;
  updatedAt?: Date;
  /** Obraz do udostępniania, 1200 × 630. Bez własnego strona dostaje obraz domyślny. */
  image?: { path: string; alt: string };
}

/** Opis do wyników wyszukiwania: całe zdania, a gdy pierwsze jest za długie, całe słowa. */
export function clip(text: string, max = 160): string {
  if (text.length <= max) return text.trim();
  const head = text.slice(0, max + 1);
  const sentence = Math.max(head.lastIndexOf('. '), head.lastIndexOf('? '));
  return sentence > max / 2 ? head.slice(0, sentence + 1) : `${head.slice(0, head.lastIndexOf(' ')).replace(/[\s,:;–—-]+$/, '')}…`;
}

/**
 * Spis wszystkich publicznych stron: źródło metadanych, mapy strony i testu zgodności adresów.
 * Dodanie rasy, choroby albo polisy automatycznie dodaje tu jej strony.
 */
export const getPages = cache(async (): Promise<PageInfo[]> => {
  const breeds = getBreeds();
  const conditions = getConditions();
  const insurers = await getInsurers();
  const t = await getTexts();
  const pairs = allPairs(insurers);

  return [
    {
      path: '/',
      title: t('glowna.start.tytul'),
      description: t('glowna.start.opis'),
      h1: t('glowna.start.h1'),
    },
    ...SPECIES_LIST.map((species): PageInfo => {
      const sp = SPECIES[species];
      const count = breeds.filter((b) => b.data.species === species).length;
      return {
        path: speciesHubPath(species),
        title: t('gatunek.tytul', { gatunek: sp.genitive, gatunki: sp.genitivePlural }),
        description: t('gatunek.opis', { rasy: count, gatunek: sp.genitive, gatunki: sp.genitivePlural }),
        h1: t('gatunek.h1', { gatunek: sp.genitive, gatunki: sp.genitivePlural }),
      };
    }),
    ...breeds.map((breed): PageInfo => { const d = breed.data; return ({
      path: breedPath(d.species, d.slug),
      title: d.seo.title ?? `Ubezpieczenie ${d.nameGenitive} — koszt polisy i choroby rasy`,
      description:
        d.seo.description ??
        `Polisa dla rasy ${d.name}: ${formatPLNRange(d.estimatedMonthlyPremiumPLN)}/mies., ryzyko ${d.riskScore}/5. Koszty leczenia w PLN i wyłączenia w OWU.`,
      h1: `Ubezpieczenie ${d.nameGenitive}`,
      image: { path: breedOgPath(d.species, d.slug), alt: `${d.name}: polisa ${formatPLNRange(d.estimatedMonthlyPremiumPLN)} miesięcznie, leczenie do ${formatPLN(maxTreatmentCost(breed).value)}` },
      updatedAt: d.updatedAt,
    }); }),
    {
      path: CONDITIONS_HUB_PATH,
      title: t('choroby.tytul'),
      description: t('choroby.opis', { choroby: conditions.length }),
      h1: t('choroby.h1'),
    },
    ...conditions.map((condition): PageInfo => {
      const d = condition.data;
      const cost = summarizeCosts(condition);
      const shortName = d.name.replace(/\s*\(.*\)$/, '');
      return {
        path: conditionPath(d.slug),
        title: d.seo.title ?? `${shortName} — koszt leczenia i ubezpieczenie`,
        description:
          d.seo.description ??
          `${d.name}: koszty leczenia w Polsce od ${formatPLN(cost.oneOff.min)} do ${formatPLN(cost.firstYearMax)} w pierwszym roku. Rasy narażone i zapisy OWU.`,
        h1: `${d.name}: koszt leczenia i ubezpieczenie`,
        image: { path: conditionOgPath(d.slug), alt: `${d.name}: pierwszy rok leczenia do ${formatPLN(cost.firstYearMax)}` },
        updatedAt: d.updatedAt,
      };
    }),
    {
      path: INSURERS_HUB_PATH,
      title: t('ubezpieczyciele.tytul'),
      description: t('ubezpieczyciele.opis', { oferty: insurers.length }),
      h1: t('ubezpieczyciele.h1'),
    },
    ...insurers.map(({ data: d }): PageInfo => ({
      path: insurerPath(d.slug),
      title: `${d.productName} — opinia, warunki OWU i haczyki`,
      description: clip(`${d.productName} (${d.insurerName}): ${PRODUCT_TYPE_LABELS[d.productType].toLowerCase()}, suma ${sumText(d.sumInsuredPLN)}, udział własny ${deductibleText(d.deductible).toLowerCase()}. Zalety, ograniczenia OWU i porównania.`),
      h1: d.productName,
      image: { path: insurerOgPath(d.slug), alt: `${d.productName}: suma ${sumText(d.sumInsuredPLN)}, udział własny ${deductibleText(d.deductible).toLowerCase()}` },
      ...(d.verification.checkedAt ? { updatedAt: d.verification.checkedAt } : {}),
    })),
    {
      path: COMPARISONS_HUB_PATH,
      title: t('porownania.tytul'),
      description: t('porownania.opis', { porownania: pairs.length }),
      h1: t('porownania.h1'),
    },
    ...pairs.map(([{ data: a }, { data: b }]): PageInfo => {
      const heading = `${a.productName} vs ${b.productName} — porównanie warunków i limitów`;
      return {
        path: comparisonPath(a.slug, b.slug),
        title: heading,
        description: clip(`${a.productName} czy ${b.productName}? Porównanie 1:1: składka, suma ubezpieczenia, udział własny, karencje, choroby przewlekłe i OC. ${differenceSummary(a, b)[0] ?? ''}`),
        h1: heading,
        image: { path: comparisonOgPath(a.slug, b.slug), alt: `Porównanie: ${a.productName} i ${b.productName}` },
      };
    }),
    {
      path: RANKING_PATH,
      title: t('ranking.start.tytul', { rok: new Date().getFullYear() }),
      description: t('ranking.start.opis', { oferty: insurers.length, rok: new Date().getFullYear() }),
      h1: t('ranking.start.h1', { rok: new Date().getFullYear() }),
      image: { path: RANKING_OG_PATH, alt: 'Ranking ubezpieczeń dla psa i kota w SpokojnyOgon' },
    },
    { path: BLOG_PATH, title: t('poradnik.tytul'), description: t('poradnik.opis'), h1: t('poradnik.h1') },
    ...(await livePosts()).map((p): PageInfo => ({
      path: blogPath(p.slug),
      title: p.seoTitle || p.title,
      description: p.seoDescription || clip(p.description),
      h1: p.title,
      updatedAt: new Date(p.updatedAt),
      image: { path: blogOgPath(p.slug), alt: `Poradnik: ${p.title}` },
    })),
    {
      path: '/metodologia/',
      title: t('metodologia.start.tytul'),
      description: t('metodologia.start.opis'),
      h1: t('metodologia.start.h1'),
    },
    {
      path: '/polityka-prywatnosci/',
      title: t('prywatnosc.start.tytul'),
      description: t('prywatnosc.start.opis', { serwis: SITE.name }),
      h1: t('prywatnosc.start.h1'),
    },
  ];
});

export async function findPage(path: string): Promise<PageInfo | undefined> {
  return (await getPages()).find((page) => page.path === path);
}

/** Sufiks marki tylko wtedy, gdy cały tytuł mieści się w ok. 60 znakach widocznych w wynikach wyszukiwania. */
function titleWithBrand(title: string): string {
  const full = `${title} | ${SITE.name}`;
  return full.length <= 60 ? full : title;
}

export async function pageMetadata(path: string): Promise<Metadata> {
  const page = await findPage(path);
  if (!page) return {};
  const title = titleWithBrand(page.title);
  const image = page.image ?? { path: DEFAULT_OG_PATH, alt: SITE.tagline };
  const images = [{ url: image.path, width: 1200, height: 630, alt: image.alt }];
  return {
    title,
    description: page.description,
    alternates: { canonical: page.path },
    openGraph: { title, description: page.description, url: page.path, siteName: SITE.name, locale: SITE.locale, type: 'website', images },
    twitter: { card: 'summary_large_image', title, description: page.description, images },
  };
}
