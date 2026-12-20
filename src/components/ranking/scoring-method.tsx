import { RANKING_CRITERIA } from '@/lib/insurers';
import { getTexts } from '@/server/site-values';
import { SCORE_CRITERIA } from '@/lib/score';
import { StackTable } from '@/components/ui/stack-table';

export async function ScoringMethod() {
  const t = await getTexts();
  return (
    <div className="grid gap-5">
      <p className="max-w-[800px]">{t('metodologia.start.ocena')}</p>
      <StackTable
        caption="Jak liczymy ocenę zakresu"
        columns={['Parametr', 'Punkty', 'Zasada']}
        rows={SCORE_CRITERIA.map((c) => ({
          key: c.label,
          header: c.label,
          cells: [String(c.weight), c.rule],
        }))}
      />
      <p className="max-w-[800px]">
        Ocenę pokazujemy dopiero wtedy, gdy całą ofertę sprawdzimy w aktualnym OWU. Do tego czasu o kolejności decydują: {RANKING_CRITERIA.join(', potem ')}.
      </p>
    </div>
  );
}
