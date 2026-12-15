import { Check, TriangleAlert } from 'lucide-react';
import { CardLink } from '@/components/ui/card';
import { SPECIES_LABELS, conditionPath, summarizeCosts } from '@/lib/conditions';
import type { ConditionEntry } from '@/lib/content';
import { formatPLN } from '@/lib/format';

/** Wyłączenie z ochrony odróżnia ikona i słowo; czerwień jest tu dozwolona, bo to ostrzeżenie. */
export function CoverageNote({ covered, className = '' }: { covered: boolean; className?: string }) {
  const Icon = covered ? Check : TriangleAlert;
  return (
    <span className={`inline-flex items-start gap-1.5 ${className}`}>
      <Icon size={18} className={`mt-[3px] shrink-0 ${covered ? 'text-szary' : 'text-czerwien'}`} aria-hidden />
      <span className="self-baseline">{covered ? 'Zwykle w zakresie polisy' : 'Często wyłączone w OWU'}</span>
    </span>
  );
}

export function ConditionCard({ condition, heading: Heading = 'h3' }: { condition: ConditionEntry; heading?: 'h3' | 'h4' }) {
  const d = condition.data;
  return (
    <CardLink className="flex h-full flex-col justify-between gap-4" href={conditionPath(d.slug)}>
      <div>
        <Heading className="font-display text-[20px] leading-[26px] font-bold">{d.name}</Heading>
        <p className="mt-1 text-[14px] leading-5 text-lupek">{SPECIES_LABELS[d.species]}</p>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <CoverageNote className="text-[16px] leading-6" covered={d.insuranceCoverage.usuallyCovered} />
        <p><span className="drobny block">Pierwszy rok leczenia</span><span className="cena">do {formatPLN(summarizeCosts(condition).firstYearMax)}</span></p>
      </div>
    </CardLink>
  );
}
