import { useId, useMemo, useState } from 'preact/hooks';
import { Info, TriangleAlert } from 'lucide-preact';
import {
  ASSUMPTIONS,
  calculate,
  type AgeBand,
  type CalculatorCondition,
  type CoverLevel,
} from '@/lib/calculator';

interface Props {
  breedName: string;
  /** "psa" / "kota" */
  speciesGenitive: string;
  species: 'dog' | 'cat';
  premiumRangePLN: { min: number; max: number };
  /** Posortowane malejąco wg kosztu — pierwsze jest domyślne. */
  conditions: CalculatorCondition[];
}

const pln = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 0 });
const formatPLN = (n: number) => `${pln.format(n)} zł`;
const decimal = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 1, minimumFractionDigits: 1 });

function Segmented<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
}: {
  legend: string;
  name: string;
  value: T;
  options: readonly { value: T; label: string; hint: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend class="mb-2.5 text-[15px] font-bold text-ink">{legend}</legend>
      <div class="flex flex-wrap gap-2">
        {options.map((o) => {
          const checked = o.value === value;
          return (
            <label
              key={o.value}
              class={`relative flex min-w-[6.5rem] flex-1 cursor-pointer flex-col items-center rounded-full border px-4 py-2 text-center transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand motion-reduce:transition-none ${
                checked ? 'border-brand bg-brand text-white' : 'border-rule bg-tint text-ink hover:border-brand'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={checked}
                onChange={() => onChange(o.value)}
                class="sr-only"
              />
              <span class="text-[14px] leading-tight font-bold">{o.label}</span>
              <span class={`text-[12px] leading-tight ${checked ? 'text-white/80' : 'text-muted'}`}>{o.hint}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function CostCalculator({ breedName, speciesGenitive, species, premiumRangePLN, conditions }: Props) {
  const uid = useId();
  const [age, setAge] = useState<AgeBand>('adult');
  const [cover, setCover] = useState<CoverLevel>('extended');
  const [conditionIndex, setConditionIndex] = useState(0);

  const condition = conditions[conditionIndex] ?? conditions[0];
  const result = useMemo(
    () => (condition ? calculate({ premiumRangePLN, condition, age, cover }) : undefined),
    [premiumRangePLN, condition, age, cover],
  );

  if (!condition || !result) return null;

  const ageOptions = [
    { value: 'young', label: species === 'dog' ? 'Szczenię' : 'Kocię', hint: 'do 1 roku' },
    { value: 'adult', label: 'Dorosły', hint: '1–7 lat' },
    { value: 'senior', label: 'Senior', hint: '8+ lat' },
  ] as const satisfies readonly { value: AgeBand; label: string; hint: string }[];

  const coverOptions = [
    { value: 'basic', label: 'Podstawowy', hint: `limit ${formatPLN(ASSUMPTIONS.annualLimitPLN.basic)}` },
    { value: 'extended', label: 'Rozszerzony', hint: `limit ${formatPLN(ASSUMPTIONS.annualLimitPLN.extended)}` },
  ] as const satisfies readonly { value: CoverLevel; label: string; hint: string }[];

  const annualNote = condition.costBasis === 'annual' ? ' rocznie' : '';
  const positive = result.netSavings > 0;

  const summary = !result.covered
    ? `Scenariusz „${condition.name}”: w wariancie podstawowym leczenie zwykle nie jest objęte ochroną, cały koszt pokrywasz samodzielnie.`
    : positive
      ? `Scenariusz „${condition.name}”: polisa zwraca ${formatPLN(result.refund)}, o ${formatPLN(result.netSavings)} więcej niż roczna składka.`
      : `Scenariusz „${condition.name}”: zwrot ${formatPLN(result.refund)} nie przekracza rocznej składki ${formatPLN(result.annualPremium)}.`;

  const sign = result.covered ? (positive ? '+' : '−') : '';
  const headline = result.covered ? formatPLN(Math.abs(result.netSavings)) : formatPLN(0);

  return (
    <div class="card grid overflow-hidden lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* Parametry */}
      <form class="space-y-6 p-5 sm:p-7" onSubmit={(e) => e.preventDefault()}>
        <Segmented legend={`Wiek ${speciesGenitive}`} name={`${uid}-age`} value={age} options={ageOptions} onChange={setAge} />
        <Segmented legend="Poziom ochrony" name={`${uid}-cover`} value={cover} options={coverOptions} onChange={setCover} />

        <div>
          <label for={`${uid}-condition`} class="mb-2.5 block text-[15px] font-bold text-ink">
            Scenariusz leczenia
          </label>
          <select
            id={`${uid}-condition`}
            value={String(conditionIndex)}
            onChange={(e) => setConditionIndex(Number(e.currentTarget.value))}
            class="h-12 w-full rounded-full border border-rule bg-white px-4 text-[15px] text-ink"
          >
            {conditions.map((c, i) => (
              <option key={c.name} value={String(i)}>
                {c.name}
              </option>
            ))}
          </select>
          <p class="mt-2 text-[13px] text-muted">
            Koszt leczenia w Polsce:{' '}
            <span class="num font-bold text-soft">
              {pln.format(condition.avgTreatmentCostPLN.min)}–{formatPLN(condition.avgTreatmentCostPLN.max)}
            </span>
            {annualNote}. Do wyliczeń przyjmujemy środek widełek.
          </p>
        </div>
      </form>

      {/* Wynik */}
      <div class="border-t border-rule bg-sheet p-5 sm:p-7 lg:border-t-0 lg:border-l">
        <p class="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {summary}
        </p>

        <p class="text-[12px] font-bold tracking-[0.1em] text-soft uppercase">Bilans w roku leczenia</p>
        <p class={`num mt-1 font-serif text-[2.6rem] leading-none font-black sm:text-[3rem] ${positive && result.covered ? 'text-brand' : 'text-ink'}`} aria-hidden="true">
          {sign}
          {headline}
        </p>

        <dl class="mt-5 grid grid-cols-3 gap-3 border-y border-rule py-4">
          <div>
            <dt class="text-[12px] text-muted">Zwrot z polisy</dt>
            <dd class="num text-[15px] font-black text-ink">{formatPLN(result.refund)}</dd>
          </div>
          <div>
            <dt class="text-[12px] text-muted">Składka roczna</dt>
            <dd class="num text-[15px] font-black text-ink">{formatPLN(result.annualPremium)}</dd>
          </div>
          <div>
            <dt class="text-[12px] text-muted">Koszt leczenia{annualNote}</dt>
            <dd class="num text-[15px] font-black text-ink">{formatPLN(result.treatmentCost)}</dd>
          </div>
        </dl>

        <div class="mt-4 rounded-[var(--radius-panel)] bg-tint p-4">
          <dl class="space-y-2 text-[14px]">
            <div class="flex justify-between gap-4">
              <dt class="text-soft">
                Udział własny <span class="text-muted">({100 - Math.round(ASSUMPTIONS.reimbursementRate * 100)}%)</span>
              </dt>
              <dd class="num font-bold text-ink">{formatPLN(result.ownShare)}</dd>
            </div>
            {result.aboveLimit > 0 && (
              <div class="flex justify-between gap-4">
                <dt class="text-soft">Ponad limit sumy ubezpieczenia</dt>
                <dd class="num font-bold text-ink">{formatPLN(result.aboveLimit)}</dd>
              </div>
            )}
            <div class="flex justify-between gap-4">
              <dt class="text-soft">
                Składka <span class="num text-muted">({formatPLN(result.monthlyPremium)}/mies.)</span>
              </dt>
              <dd class="num font-bold text-ink">{formatPLN(result.annualPremium)}</dd>
            </div>
            <div class="flex justify-between gap-4 border-t border-rule pt-2 text-[15px]">
              <dt class="font-bold text-ink">Łącznie płacisz z polisą</dt>
              <dd class="num font-black text-ink">{formatPLN(result.outOfPocketWithPolicy)}</dd>
            </div>
            <div class="flex justify-between gap-4">
              <dt class="text-soft">Bez polisy</dt>
              <dd class="num font-bold text-ink">{formatPLN(result.treatmentCost)}</dd>
            </div>
          </dl>
        </div>

        {!result.covered ? (
          <p class="mt-4 flex gap-2 rounded-[var(--radius-panel)] border border-rule bg-white p-3 text-[14px] text-soft">
            <TriangleAlert class="mt-0.5 size-4 shrink-0 text-ink" aria-hidden="true" />
            To schorzenie jest często wyłączone w OWU. Zwrot jest możliwy tylko w polisie obejmującej wady wrodzone lub
            choroby przewlekłe.
          </p>
        ) : (
          result.refund > 0 && (
            <p class="mt-4 text-[14px] text-soft">
              Jedna wypłata pokrywa{' '}
              <span class="num font-black text-ink">{decimal.format(result.yearsOfPremiumsCovered)}</span>{' '}
              roku składek.
            </p>
          )
        )}

        <details class="mt-4 text-[13px] text-muted">
          <summary class="inline-flex cursor-pointer items-center gap-1 hover:text-ink">
            <Info class="size-3.5" aria-hidden="true" />
            Założenia kalkulatora
          </summary>
          <ul class="mt-2 list-disc space-y-1 pl-5 leading-relaxed">
            <li>
              Składka: wariant podstawowy = dolna granica widełek dla rasy {breedName}, rozszerzony = górna. Mnożnik wieku:
              <span class="num"> ×{ASSUMPTIONS.ageMultiplier.young}</span> (młode),
              <span class="num"> ×{ASSUMPTIONS.ageMultiplier.adult}</span> (dorosłe),
              <span class="num"> ×{ASSUMPTIONS.ageMultiplier.senior}</span> (senior).
            </li>
            <li>Zwrot 80% kosztów po udziale własnym 20%, do rocznego limitu sumy ubezpieczenia.</li>
            <li>Wariant podstawowy nie obejmuje schorzeń oznaczonych jako często wyłączone w OWU.</li>
            <li>To szacunek, nie oferta. Taryfę konkretnego ubezpieczyciela sprawdzisz w jego kalkulatorze.</li>
          </ul>
        </details>
      </div>
    </div>
  );
}
