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
      <legend class="mb-2 text-xs font-medium tracking-wide text-slate-500 uppercase">{legend}</legend>
      <div class="grid auto-cols-fr grid-flow-col gap-px overflow-hidden rounded-md border border-slate-200 bg-slate-200">
        {options.map((o) => {
          const checked = o.value === value;
          return (
            <label
              key={o.value}
              class={`relative cursor-pointer px-3 py-2.5 text-center text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-accent motion-reduce:transition-none ${
                checked ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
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
              <span class="block font-medium">{o.label}</span>
              <span class={`block text-xs ${checked ? 'text-slate-300' : 'text-slate-500'}`}>{o.hint}</span>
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

  return (
    <div class="grid overflow-hidden rounded-lg border border-slate-200 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {/* Parametry */}
      <form class="space-y-6 border-b border-slate-200 p-5 sm:p-6 lg:border-r lg:border-b-0" onSubmit={(e) => e.preventDefault()}>
        <Segmented legend={`Wiek ${speciesGenitive}`} name={`${uid}-age`} value={age} options={ageOptions} onChange={setAge} />
        <Segmented legend="Poziom ochrony" name={`${uid}-cover`} value={cover} options={coverOptions} onChange={setCover} />

        <div>
          <label for={`${uid}-condition`} class="mb-2 block text-xs font-medium tracking-wide text-slate-500 uppercase">
            Scenariusz leczenia
          </label>
          <select
            id={`${uid}-condition`}
            value={String(conditionIndex)}
            onChange={(e) => setConditionIndex(Number(e.currentTarget.value))}
            class="w-full rounded-md border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900"
          >
            {conditions.map((c, i) => (
              <option key={c.name} value={String(i)}>
                {c.name}
              </option>
            ))}
          </select>
          <p class="mt-2 text-xs text-slate-500">
            Koszt leczenia w Polsce:{' '}
            <span class="num text-slate-700">
              {pln.format(condition.avgTreatmentCostPLN.min)}–{formatPLN(condition.avgTreatmentCostPLN.max)}
            </span>
            {annualNote}. Do wyliczeń przyjmujemy środek widełek.
          </p>
        </div>
      </form>

      {/* Wynik */}
      <div class="bg-slate-50 p-5 sm:p-6">
        <p class="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {summary}
        </p>

        <div class="flex items-baseline justify-between gap-4 border-b border-slate-200 pb-4">
          <span class="text-sm text-slate-600">Bilans w roku leczenia</span>
          <span
            class={`num text-3xl ${!result.covered ? 'text-slate-900' : positive ? 'text-accent' : 'text-slate-900'}`}
            aria-hidden="true"
          >
            {result.covered ? `${positive ? '+' : '−'}${formatPLN(Math.abs(result.netSavings))}` : formatPLN(0)}
          </span>
        </div>

        <dl class="divide-y divide-slate-200 text-sm">
          <div class="flex justify-between gap-4 py-3">
            <dt class="text-slate-600">Koszt leczenia{annualNote}</dt>
            <dd class="num text-slate-900">{formatPLN(result.treatmentCost)}</dd>
          </div>
          <div class="flex justify-between gap-4 py-3">
            <dt class="text-slate-600">
              Zwrot z polisy <span class="text-slate-400">({Math.round(ASSUMPTIONS.reimbursementRate * 100)}%)</span>
            </dt>
            <dd class="num text-slate-900">{formatPLN(result.refund)}</dd>
          </div>
          <div class="flex justify-between gap-4 py-3">
            <dt class="text-slate-600">
              Udział własny <span class="text-slate-400">({100 - Math.round(ASSUMPTIONS.reimbursementRate * 100)}%)</span>
            </dt>
            <dd class="num text-slate-900">{formatPLN(result.ownShare)}</dd>
          </div>
          {result.aboveLimit > 0 && (
            <div class="flex justify-between gap-4 py-3">
              <dt class="text-slate-600">Ponad limit sumy ubezpieczenia</dt>
              <dd class="num text-slate-900">{formatPLN(result.aboveLimit)}</dd>
            </div>
          )}
          <div class="flex justify-between gap-4 py-3">
            <dt class="text-slate-600">
              Składka roczna <span class="num text-slate-400">({formatPLN(result.monthlyPremium)}/mies.)</span>
            </dt>
            <dd class="num text-slate-900">{formatPLN(result.annualPremium)}</dd>
          </div>
          <div class="flex justify-between gap-4 py-3 font-medium">
            <dt class="text-slate-900">Łącznie płacisz z polisą</dt>
            <dd class="num text-slate-900">{formatPLN(result.outOfPocketWithPolicy)}</dd>
          </div>
          <div class="flex justify-between gap-4 py-3">
            <dt class="text-slate-600">Bez polisy</dt>
            <dd class="num text-slate-900">{formatPLN(result.treatmentCost)}</dd>
          </div>
        </dl>

        {!result.covered ? (
          <p class="mt-4 flex gap-2 rounded-md border border-slate-200 bg-white p-3 text-sm text-slate-700">
            <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            To schorzenie jest często wyłączone w OWU. Zwrot jest możliwy tylko w polisie obejmującej wady wrodzone lub
            choroby przewlekłe.
          </p>
        ) : (
          result.refund > 0 && (
            <p class="mt-4 text-sm text-slate-600">
              Jedna wypłata pokrywa{' '}
              <span class="num text-slate-900">{decimal.format(result.yearsOfPremiumsCovered)}</span>{' '}
              roku składek.
            </p>
          )
        )}

        <details class="mt-4 text-xs text-slate-500">
          <summary class="inline-flex cursor-pointer items-center gap-1 hover:text-slate-700">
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
