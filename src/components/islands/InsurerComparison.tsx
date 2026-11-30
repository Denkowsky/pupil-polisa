import { useId, useMemo, useState } from 'preact/hooks';
import { ArrowUpRight, Check, ChevronDown, FileText, Lock, X } from 'lucide-preact';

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
  /** Ścieżka do profilu z analizą OWU (/ubezpieczyciel/[slug]/). */
  profileUrl: string;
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

function Coverage({ value, label }: { value: boolean; label: string }) {
  return (
    <li class={`flex items-center gap-2 ${value ? 'text-ink' : 'text-muted'}`}>
      {value ? (
        <Check class="size-4 shrink-0 text-brand" aria-hidden="true" />
      ) : (
        <X class="size-4 shrink-0" aria-hidden="true" />
      )}
      <span>
        <span class="sr-only">{value ? 'Obejmuje: ' : 'Nie obejmuje: '}</span>
        {label}
      </span>
    </li>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt class="text-[11px] leading-tight font-bold tracking-wide break-words text-muted uppercase">{label}</dt>
      <dd class="num mt-0.5 text-[14px] font-black text-ink">{value}</dd>
    </div>
  );
}

/** Etykiety nad kartą: wyróżnienie zależne od sortowania + cechy zakresu. */
function badgesFor(row: InsurerRow, isFirst: boolean, sort: SortKey): { text: string; strong: boolean }[] {
  const out: { text: string; strong: boolean }[] = [];
  if (isFirst) {
    const label =
      sort === 'premium' ? 'Najniższa składka w zestawieniu' : sort === 'waiting' ? 'Najkrótsza karencja' : 'Najwyższa suma w zestawieniu';
    out.push({ text: label, strong: true });
  }
  if (row.deductible.type === 'none') out.push({ text: 'Bez udziału własnego', strong: false });
  if (row.coversChronicConditions) out.push({ text: 'Choroby przewlekłe', strong: false });
  if (row.coversCongenitalConditions) out.push({ text: 'Wady wrodzone', strong: false });
  return out;
}

function OfferCard({ row, isFirst, sort }: { row: InsurerRow; isFirst: boolean; sort: SortKey }) {
  const seller = row.distributor ?? row.insurerName;
  const badges = badgesFor(row, isFirst, sort);
  return (
    <article
      id={row.slug}
      aria-label={row.productName}
      class={`flex h-full flex-col rounded-[var(--radius-card)] bg-white p-5 shadow-[var(--shadow-card)] ${
        isFirst ? 'border-2 border-brand' : 'border border-rule'
      }`}
    >
      {badges.length > 0 ? (
        <ul class="flex min-h-7 flex-wrap gap-1.5" aria-label="Wyróżnienia">
          {badges.map((b) => (
            <li key={b.text} class={b.strong ? 'pill-highlight' : 'pill'}>
              {b.text}
            </li>
          ))}
        </ul>
      ) : (
        <div class="min-h-7" aria-hidden="true" />
      )}

      <div class="mt-3 flex items-center gap-3">
        <span
          class="inline-flex size-12 shrink-0 items-center justify-center rounded-[var(--radius-panel)] border border-rule bg-white text-[13px] font-black text-brand"
          aria-hidden="true"
        >
          {seller.replace(/[^A-Za-zĄĆĘŁŃÓŚŹŻąćęłńóśźż]/g, '').slice(0, 2).toUpperCase()}
        </span>
        <div class="min-w-0">
          <h3 class="text-[16px] leading-snug font-bold text-ink">{row.productName}</h3>
          <p class="truncate text-[13px] text-muted">
            {row.insurerName}
            {row.distributor && ` · przez ${row.distributor}`}
          </p>
        </div>
      </div>

      <div class="mt-4 flex flex-wrap items-end justify-between gap-x-3 gap-y-1 rounded-[var(--radius-panel)] bg-tint px-4 py-3">
        <span class="text-[13px] font-bold text-soft">Suma ubezpieczenia</span>
        <span class="num text-[1.6rem] leading-none font-black whitespace-nowrap text-ink">
          do {pln.format(row.sumInsuredPLN.max)}
          <span class="ml-1 text-base">zł</span>
        </span>
      </div>

      <dl class="mt-4 grid grid-cols-3 gap-2 [&>div]:min-w-0">
        <Stat label="Składka od" value={row.premiumFromPLN !== undefined ? `${pln.format(row.premiumFromPLN)} zł` : '—'} />
        <Stat label="Udział własny" value={deductibleLabel(row.deductible)} />
        <Stat label="Karencja" value={days(row.waitingPeriodDays.illness)} />
      </dl>

      <a
        href={row.affiliateUrl}
        rel="sponsored nofollow noopener"
        target="_blank"
        class="btn-primary mt-5 h-12 w-full text-[15px]"
      >
        Sprawdź ofertę
        <ArrowUpRight class="size-4" aria-hidden="true" />
        <span class="sr-only">{`${row.productName} (otwiera się w nowej karcie)`}</span>
      </a>
      <p class="mt-2 mb-4 flex items-start justify-center gap-1.5 text-center text-[12px] leading-snug text-muted">
        <Lock class="mt-0.5 size-3 shrink-0" aria-hidden="true" />
        Polisę kupisz na stronie: {seller}. Decyzję podejmuje ubezpieczyciel.
      </p>
      <a href={row.profileUrl} class="mb-4 inline-flex items-center justify-center gap-1 text-[14px] font-bold text-brand hover:underline">
        Analiza OWU →<span class="sr-only">{`: ${row.productName}`}</span>
      </a>

      <details class="group mt-auto border-t border-rule pt-3">
        <summary class="flex cursor-pointer list-none items-center justify-between text-[14px] font-bold text-ink hover:text-brand [&::-webkit-details-marker]:hidden">
          Szczegóły zakresu
          <ChevronDown class="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
        </summary>
        <div class="pt-3 text-[13px]">
          <ul class="space-y-1.5">
            <Coverage value={row.coversChronicConditions} label="Choroby przewlekłe" />
            <Coverage value={row.coversCongenitalConditions} label="Wady wrodzone" />
          </ul>
          <dl class="mt-3 grid grid-cols-2 gap-3">
            <Stat label="Karencja: wypadek" value={days(row.waitingPeriodDays.accident)} />
            {row.waitingPeriodDays.orthopedic !== undefined && (
              <Stat label="Karencja: ortopedia" value={days(row.waitingPeriodDays.orthopedic)} />
            )}
            <Stat label="Wiek max przyjęcia" value={row.maxEntryAgeYears !== undefined ? years(row.maxEntryAgeYears) : '—'} />
            <Stat label="Limit na leki" value={row.medicationLimitPLN !== undefined ? formatPLN(row.medicationLimitPLN) : '—'} />
          </dl>
          <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted">
            <span>
              {row.verified && row.checkedAtLabel ? `Wg OWU, stan na ${row.checkedAtLabel}` : 'Parametry w trakcie weryfikacji z OWU'}
            </span>
            {row.owuUrl && (
              <a href={row.owuUrl} rel="nofollow noopener" target="_blank" class="link inline-flex items-center gap-1">
                <FileText class="size-3.5" aria-hidden="true" />
                OWU
                <span class="sr-only">{`${row.productName} (otwiera się w nowej karcie)`}</span>
              </a>
            )}
          </div>
        </div>
      </details>
    </article>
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
    { id: 'chronic', label: 'Choroby przewlekłe', checked: chronicOnly, set: setChronicOnly },
    { id: 'deductible', label: 'Bez udziału własnego', checked: noDeductibleOnly, set: setNoDeductibleOnly },
    { id: 'congenital', label: 'Wady wrodzone', checked: congenitalOnly, set: setCongenitalOnly },
  ] as const;

  return (
    <div>
      <div class="card flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <fieldset class="min-w-0">
          <legend class="sr-only">Pokaż tylko polisy, które obejmują</legend>
          <div class="flex flex-wrap items-center gap-2">
            <span class="mr-1 text-[14px] font-bold text-ink" aria-hidden="true">
              Pokaż tylko:
            </span>
            {filters.map((f) => (
              <label
                key={f.id}
                for={`${uid}-${f.id}`}
                class={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-[14px] font-bold select-none transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand motion-reduce:transition-none ${
                  f.checked ? 'border-brand bg-brand text-white' : 'border-rule bg-white text-ink hover:border-brand'
                }`}
              >
                <input
                  id={`${uid}-${f.id}`}
                  type="checkbox"
                  class="sr-only"
                  checked={f.checked}
                  onChange={(e) => f.set(e.currentTarget.checked)}
                />
                {f.checked ? <Check class="size-4" aria-hidden="true" /> : null}
                {f.label}
              </label>
            ))}
          </div>
        </fieldset>

        <div class="flex items-center gap-2">
          <label for={`${uid}-sort`} class="text-[14px] font-bold whitespace-nowrap text-ink">
            Sortuj:
          </label>
          <select
            id={`${uid}-sort`}
            value={sort}
            onChange={(e) => setSort(e.currentTarget.value as SortKey)}
            class="h-10 rounded-full border border-rule bg-white px-4 text-[14px] text-ink"
          >
            {(Object.keys(SORTS) as SortKey[]).map((k) => (
              <option key={k} value={k}>
                {SORTS[k].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p class="mt-4 text-[14px] text-soft" role="status" aria-live="polite" aria-atomic="true">
        <span class="num font-black text-ink">{visible.length}</span> {offersLabel(visible.length)} z{' '}
        <span class="num">{rows.length}</span>
        {activeFilters > 0 && ` · aktywne filtry: ${activeFilters}`}
      </p>

      {visible.length === 0 ? (
        <div class="card mt-4 px-6 py-10 text-center">
          <p class="font-bold text-ink">Żadna polisa dla {speciesGenitive} nie spełnia wszystkich kryteriów.</p>
          <button type="button" onClick={reset} class="btn-secondary mt-4 h-10">
            Wyczyść filtry
          </button>
        </div>
      ) : (
        <ul class="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((r, i) => (
            <li key={r.slug} class="min-w-0">
              <OfferCard row={r} isFirst={i === 0} sort={sort} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
