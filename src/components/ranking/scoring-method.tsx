import { RANKING_CRITERIA } from '@/lib/insurers';
import { SCORE_CRITERIA } from '@/lib/score';

export function ScoringMethod() {
  return (
    <div className="grid gap-5">
      <p className="max-w-[800px]">
        Ocena zakresu ma od 0 do 100 punktów. Liczymy ją z parametrów zapisanych w OWU. Nie wpływa na nią ani cena, którą widzisz osobno, ani prowizja.
      </p>
      <div className="-mx-1">
        <table className="tabela max-sm:text-[14px] max-sm:leading-5 max-sm:[&_td]:px-1.5 max-sm:[&_th]:px-1.5">
          <thead><tr><th scope="col">Parametr</th><th scope="col">Punkty</th><th scope="col">Zasada</th></tr></thead>
          <tbody>{SCORE_CRITERIA.map((c) => <tr key={c.label}><th scope="row">{c.label}</th><td>{c.weight}</td><td>{c.rule}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="max-w-[800px]">
        Ocenę pokazujemy dopiero wtedy, gdy wszystkie punktowane parametry potwierdzimy w aktualnym OWU. Do tego czasu o kolejności decydują: {RANKING_CRITERIA.join(', potem ')}.
      </p>
    </div>
  );
}
