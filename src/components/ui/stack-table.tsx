import type { ReactNode } from 'react';

interface Props {
  caption: string;
  columns: string[];
  rows: { key: string; header: ReactNode; cells: ReactNode[] }[];
  className?: string;
}

/**
 * Tabela, która na telefonie układa wiersze jeden pod drugim zamiast przewijać się w bok.
 * Role podajemy wprost, bo display: block odbiera je elementom tabeli w części przeglądarek.
 */
export function StackTable({ caption, columns, rows, className = '' }: Props) {
  return (
    <div className="tabela-ramka">
      <table role="table" className={`tabela tabela-skladana ${className}`}>
        <caption className="sr-only">{caption}</caption>
        <thead role="rowgroup"><tr role="row">{columns.map((c) => <th key={c} role="columnheader" scope="col">{c}</th>)}</tr></thead>
        <tbody role="rowgroup">
          {rows.map((row) => (
            <tr key={row.key} role="row">
              <th role="rowheader" scope="row">{row.header}</th>
              {row.cells.map((cell, i) => <td key={columns[i + 1]} role="cell" data-etykieta={columns[i + 1]}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
