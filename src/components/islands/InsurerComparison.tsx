import { useId, useMemo, useState } from 'preact/hooks';
import { Check, ExternalLink, FileText, X } from 'lucide-preact';

export type Deductible =
  | { type: 'none' }
  | { type: 'percent'; value: number }
  | { type: 'fixed'; valuePLN: number };

export interface InsurerRow {
  slug: string;
  insurerName: string;
  productName: string;
  distributor?: string | undefined;
  premiumFromPLN?: number | undefined;
  sumInsuredPLN: { min: number; max: number };
  deductible: Deductible;
  waitingPeriodDays: { accident: number; illness: number; orthopedic?: number | undefined };
  maxEntryAgeYears?: number | undefined;
  coversChronicConditions: boolean;
  coversCongenitalConditions: boolean;
  medicationLimitPLN?: number | undefined;
  affiliateUrl: string;
  owuUrl?: string | undefined;
  verified: boolean;
  checkedAtLabel?: string | undefined;
}

interface Props {
  rows: InsurerRow[];
  /** "psa" / "kota" — do treści komunikatów. */
  speciesGenitive: string;
}

type SortKey = 'sumInsured' | 'premium' | 'waiting';

const pln = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 0 });
const formatPLN = (n: number) => `${pln.format(n)} zł`;

function deductibleLabel(d: Deductible): string {
  switch (d.type) {
    case 'none':
      return 'Brak';
    case 'percent':
      return `${d.value}%`;
    case 'fixed':
      return formatPLN(d.valuePLN);
  }
}

function days(n: number): string {
  if (n === 0) return 'od 1. dnia';
  return `${n} ${n === 1 ? 'dzień' : 'dni'}`;
}

function years(n: number): string {
  const last = n % 10;
  const lastTwo = n % 100;
  const word = n === 1 ? 'rok' : last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? 'lata' : 'lat';
  return `${n}\u00A0${word}`;
}

function offersLabel(n: number): string {
  if (n === 1) return 'oferta';
  const last = n % 10;
  const lastTwo = n % 100;
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? 'oferty' : 'ofert';
}

const SORTS: Record<SortKey, { label: string; compare: (a: InsurerRow, b: InsurerRow) => number }> = {
  sumInsured: {
    label: 'Najwyższa suma ubezpieczenia',
    compare: (a, b) => b.sumInsuredPLN.max - a.sumInsuredPLN.max,
  },
  premium: {
    label: 'Najniższa składka',
    compare: (a, b) => (a.premiumFromPLN ?? Infinity) - (b.premiumFromPLN ?? Infinity),
  },
  waiting: {
    label: 'Najkrótsza karencja na choroby',
    compare: (a, b) => a.waitingPeriodDays.illness - b.waitingPeriodDays.illness,
  },
};

function YesNo({ value, yes, no }: { value: boolean; yes: string; no: string }) {
  return value ? (
    <span class="inline-flex items-center gap-1.5 text-accent">
      <Check class="size-4 shrink-0" aria-hidden="true" />
      {yes}
    </span>
  ) : (
    <span class="inline-flex items-center gap-1.5 text-slate-500">
      <X class="size-4 shrink-0" aria-hidden="true" />
      {no}
    </span>
  );
}

function OfferLinks({ row }: { row: InsurerRow }) {
  return (
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <a
        href={row.affiliateUrl}
        rel="sponsored nofollow noopener"
        target="_blank"
        class="inline-flex items-center gap-1.5 rounded-md bg-accent px-3.5 py-2 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:bg-accent-strong motion-reduce:transition-none"
      >
        Sprawdź ofertę
        <ExternalLink class="size-3.5" aria-hidden="true" />
        <span class="sr-only">{`${row.productName} (otwiera się w nowej karcie)`}</span>
      </a>
      {row.owuUrl && (
        <a
          href={row.owuUrl}
          rel="nofollow noopener"
          target="_blank"
          class="inline-flex items-center gap-1 text-sm text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline"
        >
          <FileText class="size-3.5" aria-hidden="true" />
          OWU
          <span class="sr-only">{`${row.productName} (otwiera się w nowej karcie)`}</span>
        </a>
      )}
    </div>
  );
}

function VerificationNote({ row }: { row: InsurerRow }) {
  return (
    <p class="mt-1 text-xs text-slate-500">
      {row.verified && row.checkedAtLabel ? `Wg OWU, stan na ${row.checkedAtLabel}` : 'Parametry w trakcie weryfikacji z OWU'}
    </p>
  );
}

export default function InsurerComparison({ rows, speciesGenitive }: Props) {
  const [chronicOnly, setChronicOnly] = useState(false);
  const [noDeductibleOnly, setNoDeductibleOnly] = useState(false);
  const [congenitalOnly, setCongenitalOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>('sumInsured');
  const uid = useId();

  const visible = useMemo(
    () =>
      rows
        .filter((r) => !chronicOnly || r.coversChronicConditions)
        .filter((r) => !noDeductibleOnly || r.deductible.type === 'none')
        .filter((r) => !congenitalOnly || r.coversCongenitalConditions)
        .sort(SORTS[sort].compare),
    [rows, chronicOnly, noDeductibleOnly, congenitalOnly, sort],
  );

  const activeFilters = Number(chronicOnly) + Number(noDeductibleOnly) + Number(congenitalOnly);
  const reset = () => {
    setChronicOnly(false);
    setNoDeductibleOnly(false);
    setCongenitalOnly(false);
  };

  const filters = [
    { id: 'chronic', label: 'Pokrywa choroby przewlekłe', checked: chronicOnly, set: setChronicOnly },
    { id: 'deductible', label: 'Brak udziału własnego', checked: noDeductibleOnly, set: setNoDeductibleOnly },
    { id: 'congenital', label: 'Pokrywa wady wrodzone', checked: congenitalOnly, set: setCongenitalOnly },
  ] as const;

  return (
    <div class="space-y-4">
      <div class="flex flex-col gap-4 border-b border-slate-200 pb-4 lg:flex-row lg:items-end lg:justify-between">
        <fieldset>
          <legend class="mb-2 text-xs font-medium tracking-wide text-slate-500 uppercase">Filtry</legend>
          <div class="flex flex-wrap gap-2">
            {filters.map((f) => (
              <label
                key={f.id}
                for={`${uid}-${f.id}`}
                class={`inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm select-none transition-colors motion-reduce:transition-none ${
                  f.checked
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                }`}
              >
                <input
                  id={`${uid}-${f.id}`}
                  type="checkbox"
                  class="size-4 accent-white"
                  checked={f.checked}
                  onChange={(e) => f.set(e.currentTarget.checked)}
                />
                {f.label}
              </label>
            ))}
          </div>
        </fieldset>

        <div class="flex items-center gap-2">
          <label for={`${uid}-sort`} class="text-sm whitespace-nowrap text-slate-500">
            Sortuj:
          </label>
          <select
            id={`${uid}-sort`}
            value={sort}
            onChange={(e) => setSort(e.currentTarget.value as SortKey)}
            class="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
          >
            {(Object.keys(SORTS) as SortKey[]).map((k) => (
              <option key={k} value={k}>
                {SORTS[k].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p class="text-sm text-slate-600" role="status" aria-live="polite" aria-atomic="true">
        <span class="num text-slate-900">{visible.length}</span> {offersLabel(visible.length)} z{' '}
        <span class="num">{rows.length}</span>
        {activeFilters > 0 && ` · aktywne filtry: ${activeFilters}`}
      </p>

      {visible.length === 0 ? (
        <div class="rounded-lg border border-dashed border-slate-300 px-6 py-10 text-center">
          <p class="font-medium text-slate-900">Żadna polisa dla {speciesGenitive} nie spełnia wszystkich kryteriów.</p>
          <button
            type="button"
            onClick={reset}
            class="mt-3 text-sm font-semibold text-accent underline-offset-2 hover:underline"
          >
            Wyczyść filtry
          </button>
        </div>
      ) : (
        <>
          {/* Desktop: tabela */}
          <div class="hidden overflow-x-auto rounded-lg border border-slate-200 lg:block">
            <table class="w-full border-collapse text-left text-sm">
              <caption class="sr-only">Porównanie ubezpieczeń kosztów leczenia {speciesGenitive}</caption>
              <thead class="bg-slate-50 text-xs font-medium tracking-wide text-slate-500 uppercase">
                <tr>
                  <th scope="col" class="px-4 py-3 font-medium">Polisa</th>
                  <th scope="col" class="px-4 py-3 text-right font-medium">Składka od</th>
                  <th scope="col" class="px-4 py-3 text-right font-medium">Suma ubezp.</th>
                  <th scope="col" class="px-4 py-3 text-right font-medium">Udział własny</th>
                  <th scope="col" class="px-4 py-3 font-medium">Karencja</th>
                  <th scope="col" class="px-4 py-3 text-right font-medium">Wiek max</th>
                  <th scope="col" class="px-4 py-3 font-medium">Zakres</th>
                  <th scope="col" class="px-4 py-3 font-medium">
                    <span class="sr-only">Linki</span>
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-200">
                {visible.map((r) => (
                  <tr key={r.slug} id={r.slug} class="align-top">
                    <th scope="row" class="px-4 py-4 font-normal">
                      <span class="block font-semibold text-slate-900">{r.productName}</span>
                      <span class="block text-xs text-slate-500">
                        {r.insurerName}
                        {r.distributor && ` · przez ${r.distributor}`}
                      </span>
                      <VerificationNote row={r} />
                    </th>
                    <td class="num px-4 py-4 text-right whitespace-nowrap">
                      {r.premiumFromPLN !== undefined ? `${formatPLN(r.premiumFromPLN)}/mc` : '—'}
                    </td>
                    <td class="num px-4 py-4 text-right whitespace-nowrap">
                      {`do ${formatPLN(r.sumInsuredPLN.max)}`}
                      {r.medicationLimitPLN !== undefined && (
                        <span class="block text-xs text-slate-500">{`leki: ${formatPLN(r.medicationLimitPLN)}`}</span>
                      )}
                    </td>
                    <td class="num px-4 py-4 text-right whitespace-nowrap">{deductibleLabel(r.deductible)}</td>
                    <td class="px-4 py-4 whitespace-nowrap text-slate-600">
                      <span class="block">
                        Wypadek: <span class="num text-slate-900">{days(r.waitingPeriodDays.accident)}</span>
                      </span>
                      <span class="block">
                        Choroba: <span class="num text-slate-900">{days(r.waitingPeriodDays.illness)}</span>
                      </span>
                      {r.waitingPeriodDays.orthopedic !== undefined && (
                        <span class="block">
                          Ortopedia: <span class="num text-slate-900">{days(r.waitingPeriodDays.orthopedic)}</span>
                        </span>
                      )}
                    </td>
                    <td class="num px-4 py-4 text-right whitespace-nowrap">
                      {r.maxEntryAgeYears !== undefined ? years(r.maxEntryAgeYears) : '—'}
                    </td>
                    <td class="space-y-1 px-4 py-4">
                      <YesNo value={r.coversChronicConditions} yes="Przewlekłe" no="Bez przewlekłych" />
                      <br />
                      <YesNo value={r.coversCongenitalConditions} yes="Wady wrodzone" no="Bez wad wrodzonych" />
                    </td>
                    <td class="px-4 py-4">
                      <OfferLinks row={r} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile: karty */}
          <ul class="space-y-3 lg:hidden">
            {visible.map((r) => (
              <li key={r.slug} class="rounded-lg border border-slate-200 p-4">
                <p class="font-semibold text-slate-900">{r.productName}</p>
                <p class="text-xs text-slate-500">
                  {r.insurerName}
                  {r.distributor && ` · przez ${r.distributor}`}
                </p>
                <dl class="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-slate-200 pt-4 text-sm">
                  <div>
                    <dt class="text-xs text-slate-500">Składka od</dt>
                    <dd class="num">{r.premiumFromPLN !== undefined ? `${formatPLN(r.premiumFromPLN)}/mc` : '—'}</dd>
                  </div>
                  <div>
                    <dt class="text-xs text-slate-500">Suma ubezpieczenia</dt>
                    <dd class="num">{`do ${formatPLN(r.sumInsuredPLN.max)}`}</dd>
                  </div>
                  <div>
                    <dt class="text-xs text-slate-500">Udział własny</dt>
                    <dd class="num">{deductibleLabel(r.deductible)}</dd>
                  </div>
                  <div>
                    <dt class="text-xs text-slate-500">Karencja (choroba)</dt>
                    <dd class="num">
                      {days(r.waitingPeriodDays.illness)}
                      {r.waitingPeriodDays.orthopedic !== undefined && (
                        <span class="block text-xs text-slate-500">{`ortopedia: ${days(r.waitingPeriodDays.orthopedic)}`}</span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt class="text-xs text-slate-500">Wiek max przyjęcia</dt>
                    <dd class="num">{r.maxEntryAgeYears !== undefined ? years(r.maxEntryAgeYears) : '—'}</dd>
                  </div>
                  <div>
                    <dt class="text-xs text-slate-500">Limit na leki</dt>
                    <dd class="num">{r.medicationLimitPLN !== undefined ? formatPLN(r.medicationLimitPLN) : '—'}</dd>
                  </div>
                </dl>
                <div class="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  <YesNo value={r.coversChronicConditions} yes="Choroby przewlekłe" no="Bez przewlekłych" />
                  <YesNo value={r.coversCongenitalConditions} yes="Wady wrodzone" no="Bez wad wrodzonych" />
                </div>
                <VerificationNote row={r} />
                <div class="mt-4">
                  <OfferLinks row={r} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
