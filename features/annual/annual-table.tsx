'use client';
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { MONTHS } from '@/features/finance/constants';
import {
  categoryTotal,
  currency,
  expenseTotal,
  filteredEntries,
  salaryAt,
} from '@/features/finance/calculations';
import type { Category, FinanceDocument } from '@/types/domain';

export function AnnualTable({
  data,
  categories,
  year,
}: {
  data: FinanceDocument;
  categories: Category[];
  year: number;
}) {
  const [table, setTable] = useState(false);
  const entries = MONTHS.map((_, i) => filteredEntries(data.entries, year, i));
  const salary = MONTHS.map((_, i) => salaryAt(data.salary, year, i));
  const costs = entries.map((list) => expenseTotal(list, categories));
  const net = salary.map((s, i) => s - costs[i]);
  const total = (values: number[]) => values.reduce((a, b) => a + b, 0);
  const rows = [
    { name: 'Salário', values: salary },
    { name: 'Despesas', values: costs },
    { name: 'Saldo', values: net },
    ...categories.flatMap((c) => [
      { name: c.name, values: entries.map((list) => categoryTotal(list, c.id)) },
      ...c.subcats.map((sub) => ({
        name: '↳ ' + sub,
        values: entries.map((list) =>
          categoryTotal(
            list.filter((e) => e.subcat === sub),
            c.id,
          ),
        ),
      })),
    ]),
  ];
  return (
    <section className="card annual">
      <div className="annual-summary">
        {rows.slice(0, 3).map((r) => (
          <div key={r.name}>
            <small>
              {r.name} em {year}
            </small>
            <b className={total(r.values) < 0 ? 'negative' : ''}>{currency(total(r.values))}</b>
          </div>
        ))}
      </div>
      <button className="mobile" aria-pressed={table} onClick={() => setTable(!table)}>
        {table ? 'Resumo por mês' : 'Comparar meses'}
      </button>
      {!table && (
        <div className="mobile month-list">
          {MONTHS.map((m, i) => (
            <details className="category-row" key={m}>
              <summary>
                <span className="grow">{m}</span>
                <b className={net[i] < 0 ? 'negative' : ''}>{currency(net[i])}</b>
                <ChevronDown />
              </summary>
              {rows.map((r, j) => (
                <div className="line" key={j}>
                  <span>{r.name}</span>
                  <b>{currency(r.values[i])}</b>
                </div>
              ))}
            </details>
          ))}
        </div>
      )}
      <div
        className={'scrolltable ' + (table ? '' : 'desktop-table')}
        tabIndex={0}
        role="region"
        aria-label="Comparativo anual por mês, role para os lados"
      >
        <table>
          <caption className="sr-only">Valores mensais e totais de {year} em reais</caption>
          <thead>
            <tr>
              <th scope="col">Categoria</th>
              <th scope="col">Total anual</th>
              {MONTHS.map((m) => (
                <th scope="col" key={m}>
                  {m.slice(0, 3)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, j) => (
              <tr key={j} className={r.name.startsWith('↳') ? 'subrow' : ''}>
                <th scope="row">{r.name}</th>
                <td>
                  <b>{currency(total(r.values))}</b>
                </td>
                {r.values.map((v, i) => (
                  <td key={i} className={v < 0 ? 'negative' : ''}>
                    {v === 0 ? '—' : currency(v)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
