import 'server-only';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cache } from 'react';
import { COLORS } from '@/config/colors';
import { SITE } from '@/config/site';
import { SPECIES_LABELS, conditionOgPath, summarizeCosts } from '@/lib/conditions';
import { maxTreatmentCost } from '@/lib/breeds';
import { TOPICS, blogOgPath } from '@/lib/blog';
import { livePosts } from '@/server/public-blog';
import { getBreeds, getConditions, getInsurers } from '@/lib/content';
import { formatPLN, formatPLNRange } from '@/lib/format';
import { PRODUCT_TYPE_LABELS, RANKING_OG_PATH, allPairs, comparisonOgPath, deductibleText, insurerOgPath, sumText } from '@/lib/insurers';
import { DEFAULT_OG_PATH, SPECIES, breedOgPath } from '@/lib/species';

/** Obraz do udostępniania: jedna duża liczba albo hasło, zgodnie z przykładem social media w brandbooku. */
export interface OgCard { eyebrow: string; title: string; facts: [label: string, value: string][] }

export const OG_SIZE = { width: 1200, height: 630 };

export const getOgCards = cache(async (): Promise<Map<string, OgCard>> => {
  const insurers = await getInsurers();
  return new Map<string, OgCard>([
    [DEFAULT_OG_PATH, { eyebrow: 'Bezpłatna porównywarka', title: SITE.tagline.replace(/\.$/, ''), facts: [] }],
    [RANKING_OG_PATH, { eyebrow: 'Ranking', title: 'Ranking ubezpieczeń dla psa i kota', facts: [] }],
    ...getBreeds().map((b): [string, OgCard] => [
      breedOgPath(b.data.species, b.id),
      {
        eyebrow: `Ubezpieczenie ${SPECIES[b.data.species].genitive}`,
        title: b.data.name,
        facts: [['Składka miesięcznie', formatPLNRange(b.data.estimatedMonthlyPremiumPLN)], ['Leczenie do', formatPLN(maxTreatmentCost(b).value)]],
      },
    ]),
    ...getConditions().map((c): [string, OgCard] => [
      conditionOgPath(c.id),
      { eyebrow: `Koszt leczenia. ${SPECIES_LABELS[c.data.species]}`, title: c.data.name, facts: [['Pierwszy rok leczenia', `do ${formatPLN(summarizeCosts(c).firstYearMax)}`]] },
    ]),
    ...insurers.map(({ data: d }): [string, OgCard] => [
      insurerOgPath(d.slug),
      { eyebrow: PRODUCT_TYPE_LABELS[d.productType], title: d.productName, facts: [['Suma ubezpieczenia', sumText(d.sumInsuredPLN)], ['Udział własny', deductibleText(d.deductible)]] },
    ]),
    ...(await livePosts()).map((p): [string, OgCard] => [blogOgPath(p.slug), { eyebrow: `Poradnik. ${TOPICS[p.topic]}`, title: p.title, facts: [] }]),
    ...allPairs(insurers).map(([a, b]): [string, OgCard] => [
      comparisonOgPath(a.id, b.id),
      { eyebrow: 'Porównanie ofert', title: `${a.data.productName} i ${b.data.productName}`, facts: [] },
    ]),
  ]);
});

/** Satori nie czyta WOFF2 i nie łączy podzbiorów o tej samej nazwie, stąd osobne rodziny dla polskich znaków. */
const font = (family: string, pkg: string, weight: 500 | 700 | 800) =>
  (['latin', 'latin-ext'] as const).map((subset) => ({
    name: subset === 'latin' ? family : `${family} PL`,
    weight,
    style: 'normal' as const,
    data: readFileSync(join(process.cwd(), 'node_modules', '@fontsource', pkg, 'files', `${pkg}-${subset}-${weight}-normal.woff`)),
  }));
export const getOgFonts = cache(() => [...font('Jakarta', 'plus-jakarta-sans', 800), ...font('Inter', 'inter', 500)]);

const getLogo = cache(() => {
  const svg = readFileSync(join(process.cwd(), 'public', 'brand', 'logo-negatyw.svg'), 'utf8');
  const [, width, height] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)!;
  return { src: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`, ratio: Number(width) / Number(height) };
});

export function OgImage({ eyebrow, title: raw, facts }: OgCard) {
  // Krótkie słowo nie zostaje na końcu wiersza.
  const title = raw.replace(/ ([ioazwu]) /gi, ' $1\u00a0');
  const logo = getLogo();
  const titleSize = title.length > 44 ? 60 : title.length > 24 ? 72 : 92;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '100%', height: '100%', padding: '64px 72px', background: COLORS.szary.hex, color: '#FFFFFF', fontFamily: 'Inter, Inter PL', fontWeight: 500 }}>
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
      <img src={logo.src} width={Math.round(84 * logo.ratio)} height={84} />
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', fontSize: 30, color: COLORS.jasny.hex }}>{eyebrow}</div>
        <div style={{ display: 'flex', marginTop: 12, fontFamily: 'Jakarta, Jakarta PL', fontWeight: 800, fontSize: titleSize, lineHeight: 1.1, letterSpacing: '-0.01em', maxWidth: 1040 }}>{title}</div>
      </div>
      {facts.length > 0 ? (
        <div style={{ display: 'flex', gap: 72 }}>
          {facts.map(([label, value]) => (
            <div key={label} style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', fontSize: 26, color: COLORS.jasny.hex }}>{label}</div>
              <div style={{ display: 'flex', marginTop: 4, fontFamily: 'Jakarta, Jakarta PL', fontWeight: 800, fontSize: 52, color: COLORS.rudy.hex }}>{value}</div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ display: 'flex', fontSize: 30, color: COLORS.jasny.hex }}>{new URL(SITE.url).hostname}</div>
      )}
    </div>
  );
}
