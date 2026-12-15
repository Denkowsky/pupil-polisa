import { RANKING_CRITERIA } from '@/lib/insurers';
import { getTexts } from '@/server/site-values';
import { SCORE_CRITERIA } from '@/lib/score';

export async function ScoringMethod() {
  const t = await getTexts();
  return (
    <div className="grid gap-5">
      <p className="max-w-[800px]">{t('metodologia.start.ocena')}</p>
      <div className="-mx-1">
        <table className="tabela max-sm:text-[14px] max-sm:leading-5 max-sm:[&_td]:px-1.5 max-sm:[&_th]:px-1.5">
          <thead><tr><th scope="col">Parametr</th><th scope="col">Punkty</th><th scope="col">Zasada</th></tr></thead>
          <tbody>{SCORE_CRITERIA.map((c) => <tr key={c.label}><th scope="row">{c.label}</th><td>{c.weight}</td><td>{c.rule}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="max-w-[800px]">
        Ocenę pokazujemy dopiero wtedy, gdy całą ofertę sprawdzimy w aktualnym OWU. Do tego czasu o kolejności decydują: {RANKING_CRITERIA.join(', potem ')}.
      </p>
    </div>
  );
}
