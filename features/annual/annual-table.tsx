'use client';
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { MONTHS } from '@/features/finance/constants';
import {
  categoryTotal,
  currency,
  expenseTotal,
  filteredEntries,
  incomeAt,
  incomeGroups,
  monthlyIncomeAverage,
  pendingAt,
  receivedSalary,
  sumMoney,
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
  const planned = MONTHS.map((_, i) => filteredEntries(data.entries, year, i, true));
  const payable = planned.map((list) => expenseTotal(list, categories));
  const salary = MONTHS.map((_, i) => receivedSalary(data, year, i));
  const received = MONTHS.map((_, i) => incomeAt(data, year, i));
  const pending = MONTHS.map((_, i) => pendingAt(data, year, i));
  const average = monthlyIncomeAverage(data, year);
  const costs = entries.map((list) => expenseTotal(list, categories));
  const net = received.map((s, i) => sumMoney([s, -costs[i]]));
  const projected = net.map((value, i) => sumMoney([value, pending[i], -payable[i]]));
  const total = sumMoney;
  const summary = [
    { name: 'Recebimentos', values: received },
    { name: 'Despesas', values: costs },
    { name: 'Saldo', values: net },
  ];
  const forecast = [
    { name: 'A receber', values: pending },
    { name: 'A pagar', values: payable },
    { name: 'Saldo projetado', values: projected },
  ];
  const rows = [
    summary[0],
    { name: '↳ Salário', values: salary },
    ...incomeGroups(data, year, 'category').map((group) => ({ ...group, name: '↳ Receita · ' + group.name })),
    summary[1],
    summary[2],
    ...forecast,
    ...categories.flatMap((c) => [
      { name: c.name, values: entries.map((list) => categoryTotal(list, c.id)) },
      ...(c.isExpense && planned.some((list) => list.some((e) => e.catId === c.id))
        ? [{ name: '↳ A pagar · ' + c.name, values: planned.map((list) => categoryTotal(list, c.id)) }]
        : []),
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
        {summary.map((r) => (
          <div key={r.name}>
            <small>
              {r.name} em {year}
            </small>
            <b className={total(r.values) < 0 ? 'negative' : ''}>{currency(total(r.values))}</b>
          </div>
        ))}
      </div>
      <div className="annual-summary">
        {forecast.map((r) => (
          <div key={r.name}>
            <small>{r.name} em {year}</small>
            <b className={total(r.values) < 0 ? 'negative' : ''}>{currency(total(r.values))}</b>
          </div>
        ))}
      </div>
      <p className="hint">
        O saldo projetado soma os valores a receber ao saldo realizado e desconta os valores a pagar.
      </p>
      {average && (
        <p className="hint">
          Média mensal recebida · {currency(average.value)} em {average.count}{' '}
          {average.count === 1 ? 'mês' : 'meses'} desde janeiro, incluindo meses sem renda.
        </p>
      )}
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
                  <span style={{ overflowWrap: 'anywhere' }}>{r.name}</span>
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
