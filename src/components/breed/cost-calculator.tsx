'use client';
import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { ChoicePills } from '@/components/ui/choice';
import { SelectField } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { ASSUMPTIONS, calculate, type AgeBand, type CalculatorCondition, type CoverLevel } from '@/lib/calculator';
import { formatPLN, formatPLNRange } from '@/lib/format';
import { SPECIES, type Species } from '@/lib/species';

interface Props {
  breedName: string;
  species: Species;
  premiumRangePLN: { min: number; max: number };
  /** Od najdroższej: pierwsza jest wybrana na starcie. */
  conditions: CalculatorCondition[];
}

const years = new Intl.NumberFormat('pl-PL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function CostCalculator({ breedName, species, premiumRangePLN, conditions }: Props) {
  const [age, setAge] = useState<AgeBand>('adult');
  const [cover, setCover] = useState<CoverLevel>('extended');
  const [index, setIndex] = useState(0);
  const condition = conditions[index] ?? conditions[0];
  if (!condition) return null;

  const r = calculate({ premiumRangePLN, condition, age, cover });
  const yearly = condition.costBasis === 'annual';
  const ownPercent = 100 - Math.round(ASSUMPTIONS.reimbursementRate * 100);
  const verdict = !r.covered
    ? 'W wariancie podstawowym to leczenie zwykle jest wyłączone, więc cały koszt pokrywasz samodzielnie.'
    : r.netSavings > 0
      ? `Zwrot z polisy jest o ${formatPLN(r.netSavings)} wyższy niż roczna składka. Jedna wypłata pokrywa składki za ${years.format(r.yearsOfPremiumsCovered)} roku.`
      : `Zwrot z polisy jest o ${formatPLN(-r.netSavings)} niższy niż roczna składka.`;

  const rows: [string, string][] = [
    [yearly ? 'Koszt leczenia w roku' : 'Koszt leczenia', formatPLN(r.treatmentCost)],
    ['Zwrot z polisy', formatPLN(r.refund)],
    [`Udział własny (${ownPercent}%)`, r.covered ? formatPLN(r.ownShare) : 'nie dotyczy'],
    ...(r.aboveLimit > 0 ? [['Ponad roczny limit', formatPLN(r.aboveLimit)] as [string, string]] : []),
    [`Składka za rok (${formatPLN(r.monthlyPremium)} miesięcznie)`, formatPLN(r.annualPremium)],
  ];

  return (
    <Card className="grid gap-8 md:grid-cols-2 md:gap-10">
      <div className="grid content-start gap-5">
        <ChoicePills
          legend={`Wiek ${SPECIES[species].genitive}`}
          name="kalkulator-wiek"
          value={age}
          onChange={(v) => setAge(v as AgeBand)}
          options={[{ value: 'young', label: 'Do 1 roku' }, { value: 'adult', label: '1–7 lat' }, { value: 'senior', label: '8 lat i więcej' }]}
        />
        <ChoicePills
          legend="Zakres polisy"
          name="kalkulator-zakres"
          value={cover}
          onChange={(v) => setCover(v as CoverLevel)}
          options={[
            { value: 'basic', label: `Podstawowy, do ${formatPLN(ASSUMPTIONS.annualLimitPLN.basic)}` },
            { value: 'extended', label: `Rozszerzony, do ${formatPLN(ASSUMPTIONS.annualLimitPLN.extended)}` },
          ]}
        />
        <SelectField
          label="Choroba"
          value={String(index)}
          onChange={(e) => setIndex(Number(e.target.value))}
          hint={`Koszt leczenia: ${formatPLNRange(condition.avgTreatmentCostPLN)}${yearly ? ' rocznie' : ''}. Liczymy od środka przedziału.`}
        >
          {conditions.map((c, i) => <option key={c.name} value={i}>{c.name}</option>)}
        </SelectField>
      </div>

      <div>
        <h3>Rok, w którym {species === 'dog' ? 'pies' : 'kot'} zachoruje</h3>
        <dl className="mt-3 border-t border-linia text-[16px] leading-6">
          {rows.map(([label, value]) => (
            <div key={label} className="flex min-w-0 justify-between gap-4 border-b border-linia py-2.5"><dt className="min-w-0 text-lupek">{label}</dt><dd className="shrink-0 font-semibold">{value}</dd></div>
          ))}
        </dl>
        <dl className="mt-4 grid grid-cols-2 gap-4">
          <div><dt className="text-[14px] leading-5 text-lupek">Płacisz z polisą</dt><dd className="cena">{formatPLN(r.outOfPocketWithPolicy)}</dd></div>
          <div><dt className="text-[14px] leading-5 text-lupek">Płacisz bez polisy</dt><dd className="cena">{formatPLN(r.treatmentCost)}</dd></div>
        </dl>
        <div className="mt-4"><Notice live>{verdict}</Notice></div>
      </div>

      <details className="text-[16px] leading-6 md:col-span-2">
        <summary className="inline-flex min-h-11 items-center text-szary underline underline-offset-[3px]">Założenia kalkulatora</summary>
        <ul className="mt-2 grid max-w-[800px] list-disc gap-1.5 pl-5">
          <li>Składka: wariant podstawowy to dolna granica przedziału dla rasy {breedName}, rozszerzony to górna. Mnożnik wieku: {String(ASSUMPTIONS.ageMultiplier.young).replace('.', ',')} do 1 roku, {ASSUMPTIONS.ageMultiplier.adult} od 1 do 7 lat, {String(ASSUMPTIONS.ageMultiplier.senior).replace('.', ',')} od 8 lat.</li>
          <li>Polisa zwraca {100 - ownPercent}% kosztów, do rocznego limitu sumy ubezpieczenia.</li>
          <li>Wariant podstawowy nie obejmuje chorób często wyłączanych w OWU.</li>
          <li>To szacunek, nie oferta. Dokładną składkę poda ubezpieczyciel.</li>
        </ul>
      </details>
    </Card>
  );
}
