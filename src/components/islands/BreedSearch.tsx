import { useId, useMemo, useRef, useState } from 'preact/hooks';
import { ArrowRight, Search } from 'lucide-preact';
import { searchBreeds, type SearchableBreed } from '@/lib/search';
import { CatIcon, DogIcon, SpeciesIcon } from '@/components/icons/pets';

type SpeciesFilter = 'all' | 'dog' | 'cat';

interface Props {
  breeds: SearchableBreed[];
  /** Gdy ustawione (strony hubów), wyszukiwarka jest zawężona do gatunku i nie pokazuje przełącznika. */
  fixedSpecies?: 'dog' | 'cat';
  /** Ukrywa przełącznik gatunku, gdy strona ma własny filtr (np. siatka ras na stronie głównej). */
  hideSpeciesFilter?: boolean;
  label?: string;
  placeholder?: string;
}

const pln = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 0 });

function resultsLabel(n: number): string {
  if (n === 0) return 'Brak wyników';
  if (n === 1) return '1 wynik';
  const last = n % 10;
  const lastTwo = n % 100;
  return `${n} ${last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? 'wyniki' : 'wyników'}`;
}

const FILTERS: { value: SpeciesFilter; label: string }[] = [
  { value: 'all', label: 'Wszystkie' },
  { value: 'dog', label: 'Psy' },
  { value: 'cat', label: 'Koty' },
];

export default function BreedSearch({
  breeds,
  fixedSpecies,
  hideSpeciesFilter = false,
  label = 'Znajdź rasę',
  placeholder = 'np. buldog, maltańczyk, maine coon',
}: Props) {
  const uid = useId();
  const listboxId = `${uid}-listbox`;
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [species, setSpecies] = useState<SpeciesFilter>(fixedSpecies ?? 'all');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const results = useMemo(() => {
    const pool = species === 'all' ? breeds : breeds.filter((b) => b.species === species);
    return searchBreeds(pool, query);
  }, [breeds, species, query]);

  const hasQuery = query.trim().length > 0;
  const expanded = open && hasQuery;
  const optionId = (i: number) => `${uid}-opt-${i}`;

  const go = (item: SearchableBreed | undefined) => {
    if (item) window.location.assign(item.path);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setOpen(true);
        if (results.length) setActive((i) => (i + 1) % results.length);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setOpen(true);
        if (results.length) setActive((i) => (i <= 0 ? results.length - 1 : i - 1));
        break;
      case 'Home':
        if (expanded && results.length) {
          e.preventDefault();
          setActive(0);
        }
        break;
      case 'End':
        if (expanded && results.length) {
          e.preventDefault();
          setActive(results.length - 1);
        }
        break;
      case 'Enter':
        if (expanded && results.length) {
          e.preventDefault();
          go(results[active >= 0 ? active : 0]);
        }
        break;
      case 'Escape':
        if (expanded) {
          e.preventDefault();
          setOpen(false);
          setActive(-1);
        } else if (query) {
          setQuery('');
        }
        break;
    }
  };

  return (
    <form
      role="search"
      class="w-full"
      onSubmit={(e) => {
        e.preventDefault();
        go(results[active >= 0 ? active : 0]);
      }}
    >
      <div class="mb-2 flex flex-wrap items-center justify-between gap-3">
        <label for={`${uid}-input`} class="text-[15px] font-bold text-ink">
          {label}
        </label>
        {!fixedSpecies && !hideSpeciesFilter && (
          <div role="radiogroup" aria-label="Gatunek" class="flex gap-1 rounded-full border border-rule bg-white p-0.5 text-xs">
            {FILTERS.map((f) => (
              <label
                key={f.value}
                class={`cursor-pointer rounded-full px-3 py-1 font-bold has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-brand ${
                  species === f.value ? 'bg-brand text-white' : 'bg-white text-soft hover:text-ink'
                }`}
              >
                <input
                  type="radio"
                  name={`${uid}-species`}
                  value={f.value}
                  checked={species === f.value}
                  onChange={() => {
                    setSpecies(f.value);
                    setActive(-1);
                  }}
                  class="sr-only"
                />
                <span class="inline-flex items-center gap-1">
                  {f.value === 'dog' && <DogIcon class="size-3.5" />}
                  {f.value === 'cat' && <CatIcon class="size-3.5" />}
                  {f.label}
                </span>
              </label>
            ))}
          </div>
        )}
      </div>

      <div class="relative">
        <Search class="pointer-events-none absolute top-1/2 left-4.5 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          ref={inputRef}
          id={`${uid}-input`}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={listboxId}
          aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
          autocomplete="off"
          autocapitalize="off"
          spellcheck={false}
          enterkeyhint="go"
          placeholder={placeholder}
          value={query}
          onInput={(e) => {
            setQuery(e.currentTarget.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          class="h-13 w-full rounded-full border border-rule bg-white pr-5 pl-11 text-base text-ink shadow-[var(--shadow-card)] placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none"
        />

        <ul
          id={listboxId}
          role="listbox"
          aria-label="Pasujące rasy"
          hidden={!expanded}
          class="absolute inset-x-0 top-full z-30 mt-2 max-h-80 overflow-y-auto rounded-[var(--radius-tile)] border border-rule bg-white p-1.5 shadow-[var(--shadow-float)]"
        >
          {results.map((r, i) => (
            <li
              key={r.path}
              id={optionId(i)}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => go(r)}
              onMouseMove={() => setActive(i)}
              class={`flex cursor-pointer items-center justify-between gap-4 rounded-[10px] px-3.5 py-2.5 text-sm ${
                i === active ? 'bg-tint' : ''
              }`}
            >
              <span>
                <span class="flex items-center gap-2.5">
                  <span
                    class={`inline-flex size-7 shrink-0 items-center justify-center rounded-lg ${
                      r.species === 'dog' ? 'bg-tint text-brand' : 'bg-amber-soft text-amber'
                    }`}
                  >
                    <SpeciesIcon species={r.species} class="size-4.5" />
                  </span>
                  <span class="font-bold text-ink">{r.name}</span>
                  <span class="sr-only">{r.species === 'dog' ? ', pies' : ', kot'}</span>
                </span>
              </span>
              <span class="flex items-center gap-2 text-xs text-muted">
                <span class="num">
                  {pln.format(r.premiumMin)}–{pln.format(r.premiumMax)}&nbsp;zł/mies.
                </span>
                <ArrowRight class={`size-3.5 ${i === active ? 'text-brand' : 'text-rule'}`} aria-hidden="true" />
              </span>
            </li>
          ))}
          {results.length === 0 && (
            <li role="presentation" class="px-3.5 py-3 text-sm text-soft">
              Nie mamy jeszcze tej rasy w bazie.
            </li>
          )}
        </ul>
      </div>

      <p class="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {hasQuery ? `${resultsLabel(results.length)}. Użyj strzałek, aby wybrać, i Enter, aby przejść.` : ''}
      </p>
    </form>
  );
}
