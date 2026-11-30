import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from 'astro';
import { getCollection } from 'astro:content';
import { maxTreatmentCost } from '@/lib/breeds';
import { SPECIES_LABELS, conditionOgPath, summarizeCosts } from '@/lib/conditions';
import { RISK_LABELS } from '@/lib/format';
import { PRODUCT_TYPE_LABELS, RANKING_OG_PATH, allPairs, compareInsurers, comparisonOgPath, deductibleText, insurerOgPath, premiumFrom, speciesText } from '@/lib/insurers';
import { renderOgPng, type OgData } from '@/lib/og';
import { SPECIES, breedOgPath, DEFAULT_OG_PATH } from '@/lib/species';

/** "/og/ubezpieczenie-psa-buldog-francuski.png" → "ubezpieczenie-psa-buldog-francuski" */
const param = (path: string) => path.replace(/^\/og\//, '').replace(/\.png$/, '');

export const getStaticPaths = (async () => {
  const [breeds, conditions, insurers] = await Promise.all([getCollection('breeds'), getCollection('conditions'), getCollection('insurers')]);

  const breedImages = breeds.map((b) => {
    const max = maxTreatmentCost(b);
    const data: OgData = {
      kind: 'breed',
      species: b.data.species,
      eyebrow: `Ubezpieczenie ${SPECIES[b.data.species].genitive}`,
      title: b.data.name,
      riskScore: b.data.riskScore,
      riskLabel: `Ryzyko ${(RISK_LABELS[b.data.riskScore] ?? '').toLowerCase()}`,
      maxTreatmentCostPLN: max.value,
      maxTreatmentCondition: max.condition.name.replace(/\s*\(.*\)$/, ''),
      premiumRangePLN: b.data.estimatedMonthlyPremiumPLN,
    };
    return { params: { image: param(breedOgPath(b.data.species, b.data.slug)) }, props: { data } };
  });

  const generic: OgData = {
    kind: 'generic',
    eyebrow: 'Ubezpieczenia psów i kotów',
    title: 'Ile kosztuje polisa i co realnie pokryje',
    subtitle: 'Składki według rasy, koszty leczenia w PLN i wyłączenia z OWU.',
  };

  const conditionImages = conditions.map((c) => {
    const cost = summarizeCosts(c);
    const data: OgData = {
      kind: 'condition',
      species: c.data.species,
      eyebrow: `Choroby i koszty leczenia · ${SPECIES_LABELS[c.data.species]}`,
      title: c.data.name,
      firstYearMaxPLN: cost.firstYearMax,
      oneOffRangePLN: cost.oneOff,
      usuallyCovered: c.data.insuranceCoverage.usuallyCovered,
    };
    return { params: { image: param(conditionOgPath(c.data.slug)) }, props: { data } };
  });

  const insurerImages = insurers.map(({ data: d }) => {
    const p = premiumFrom(d);
    const data: OgData = {
      kind: 'insurer',
      eyebrow: `Analiza OWU · ${speciesText(d.species)}`,
      title: d.productName,
      subtitle: `${PRODUCT_TYPE_LABELS[d.productType]} · ${d.insurerName}`,
      ...(p !== undefined ? { premiumFromPLN: p } : {}),
      sumMaxPLN: d.sumInsuredPLN.max,
      deductible: deductibleText(d.deductible),
    };
    return { params: { image: param(insurerOgPath(d.slug)) }, props: { data } };
  });

  const compareImages = allPairs(insurers).map(([a, b]) => {
    const rows = compareInsurers(a.data, b.data);
    const data: OgData = {
      kind: 'compare',
      eyebrow: 'Porównanie ubezpieczeń 1:1',
      a: { name: a.data.productName, sub: speciesText(a.data.species), wins: rows.filter((r) => r.winner === 'a').length },
      b: { name: b.data.productName, sub: speciesText(b.data.species), wins: rows.filter((r) => r.winner === 'b').length },
    };
    return { params: { image: param(comparisonOgPath(a.data.slug, b.data.slug)) }, props: { data } };
  });

  const ranking: OgData = {
    kind: 'generic',
    eyebrow: `Ranking ${new Date().getFullYear()} · ${insurers.length} ofert`,
    title: 'Ranking ubezpieczeń zdrowotnych dla psa i kota',
    subtitle: 'Polisy kosztów leczenia i abonamenty weterynaryjne, parametr po parametrze z OWU.',
  };

  return [
    { params: { image: param(DEFAULT_OG_PATH) }, props: { data: generic } },
    { params: { image: param(RANKING_OG_PATH) }, props: { data: ranking } }, ...breedImages, ...conditionImages, ...insurerImages, ...compareImages];
}) satisfies GetStaticPaths;

type Props = InferGetStaticPropsType<typeof getStaticPaths>;

export const GET: APIRoute<Props> = async ({ props }) => {
  const png = await renderOgPng(props.data);
  return new Response(png.buffer as ArrayBuffer, {
    headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000, immutable' },
  });
};
