'use client';
import dynamic from 'next/dynamic';
import type { EChartsOption, SeriesOption } from 'echarts';
import type { Category, FinanceDocument } from '@/types/domain';
import { MONTHS } from '@/features/finance/constants';
import {
  categoryTotal,
  currency,
  expenseTotal,
  filteredEntries,
  percentLabel,
  baseSalary,
  receivedSalary,
  incomeAt,
  pendingAt,
  incomeGroups,
  monthlyIncomeAverage,
  sumMoney,
} from '@/features/finance/calculations';
import { usePreference } from '@/features/ui/controls';
const Chart = dynamic(() => import('./render-chart'), {
  ssr: false,
  loading: () => <p role="status">Carregando gráfico…</p>,
});
type Line = { name: string; color: string; data: (number | null)[]; percent?: boolean; bar?: boolean };
export function Plot({ title, lines, wide = false }: { title: string; lines: Line[]; wide?: boolean }) {
  const [dark] = usePreference('dark');
  const ink = dark ? '#cadbd8' : '#495b5a';
  const dual = lines.some((l) => l.percent);
  const format = (value: number) =>
    value.toLocaleString('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
  const series: SeriesOption[] = lines.map((l, i) => ({
    name: l.name,
    data: l.data,
    type: l.bar ? 'bar' : 'line',
    yAxisIndex: l.percent ? 1 : 0,
    symbol: ['circle', 'rect', 'triangle', 'diamond', 'roundRect'][i % 5],
    symbolSize: 6,
    lineStyle: { width: 2, type: l.percent ? 'dashed' : 'solid' },
    barMaxWidth: 19,
    itemStyle: {
      color: (params: { value: unknown }) =>
        typeof params.value === 'number' && params.value < 0 ? (dark ? '#ff968b' : '#bd3934') : l.color,
    },
    tooltip: {
      valueFormatter: (v) => (l.percent ? String(v).replace('.', ',') + '%' : currency(Number(v))),
    },
  }));
  const option: EChartsOption = {
    animation: false,
    textStyle: { fontFamily: 'Manrope Variable', color: ink },
    grid: { left: 6, right: 8, top: 24, bottom: 12, containLabel: true },
    tooltip: { trigger: 'axis', renderMode: 'richText', confine: true },
    xAxis: {
      type: 'category',
      data: MONTHS.map((m) => m.slice(0, 3)),
      axisLabel: { color: ink, hideOverlap: true },
    },
    yAxis: [
      {
        type: 'value',
        axisLabel: { color: ink, formatter: format },
        splitLine: { lineStyle: { color: dark ? '#354641' : '#e5ebe8' } },
      },
      ...(dual
        ? [
            {
              type: 'value' as const,
              axisLabel: { color: ink, formatter: '{value}%' },
              splitLine: { show: false },
            },
          ]
        : []),
    ],
    series,
  };
  return (
    <article className={'card plot ' + (wide ? 'wide' : '')}>
      <h2>{title}</h2>
      <div className="legend">
        {lines.map((l, i) => (
          <span key={i}>
            <i style={{ background: l.color }} />
            {l.name}
          </span>
        ))}
      </div>
      <div aria-hidden>
        <Chart option={option} />
      </div>
      <details>
        <summary>Consultar valores por mês</summary>
        <div className="scrolltable" tabIndex={0} role="region" aria-label={title}>
          <table>
            <thead>
              <tr>
                <th>Mês</th>
                {lines.map((l, i) => (
                  <th key={i}>{l.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MONTHS.map((m, i) => (
                <tr key={m}>
                  <th scope="row">{m}</th>
                  {lines.map((l, j) => (
                    <td key={j}>
                      {l.data[i] === null
                        ? '—'
                        : l.percent
                          ? l.data[i].toLocaleString('pt-BR') + '%'
                          : currency(l.data[i])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </article>
  );
}
export function FinanceCharts({
  data,
  categories,
  year,
  month,
}: {
  data: FinanceDocument;
  categories: Category[];
  year: number;
  month: number;
}) {
  const [dark] = usePreference('dark');
  const green = dark ? '#52d5ab' : '#09745b',
    orange = dark ? '#ffa57e' : '#c54b24',
    blue = dark ? '#87bffa' : '#285bb4';
  const monthly = MONTHS.map((_, i) => filteredEntries(data.entries, year, i));
  const salary = MONTHS.map((_, i) => receivedSalary(data, year, i));
  const received = MONTHS.map((_, i) => incomeAt(data, year, i));
  const pending = MONTHS.map((_, i) => pendingAt(data, year, i));
  const totalIncome = incomeAt(data, year, month);
  const average = monthlyIncomeAverage(data, year);
  const sources = [
    { name: 'Salário mensal', value: baseSalary(data, year, month), color: green },
    ...incomeGroups(data, year, 'source').map(({ name, values }) => ({
      name,
      value: month === -1 ? sumMoney(values) : values[month],
      color: blue,
    })),
  ]
    .filter((source) => source.value > 0)
    .sort((a, b) => b.value - a.value);
  const expenses = monthly.map((list) => expenseTotal(list, categories));
  const lines = categories.map((c) => ({
    name: c.name,
    color: c.id === 'invest' ? blue : c.color,
    data: monthly.map((list) => categoryTotal(list, c.id)),
  }));
  const selected = filteredEntries(data.entries, year, month);
  const totals = categories
    .map((c) => ({ c, value: categoryTotal(selected, c.id) }))
    .sort((a, b) => b.value - a.value);
  const sum = sumMoney(totals.map((t) => t.value));
  const invested = monthly.map((list) => categoryTotal(list, 'invest'));
  const acc = invested.map((_, i) => sumMoney(invested.slice(0, i + 1)));
  const growth = acc.map((v, i) =>
    !acc[i - 1] ? null : Number(((sumMoney([v, -acc[i - 1]]) / acc[i - 1]) * 100).toFixed(1)),
  );
  return (
    <div className="plots">
      <article className="card">
        <h2>Alocações · {month === -1 ? year : MONTHS[month]}</h2>
        <p className="hint">
          Total alocado de {currency(sum)}, incluindo investimentos. As séries mensais mostram {year}.
        </p>
        {sum ? (
          totals.map(({ c, value }) => (
            <div className="bar-row" key={c.id}>
              <div className="line">
                <span>{c.name}</span>
                <b>
                  {currency(value)} · {percentLabel(value, sum)}
                </b>
              </div>
              <div>
                <i
                  style={{
                    background: c.id === 'invest' ? blue : c.color,
                    width: (100 * value) / sum + '%',
                  }}
                />
              </div>
            </div>
          ))
        ) : (
          <p>Sem lançamentos neste período.</p>
        )}
      </article>
      <article className="card">
        <h2>Recebimentos por fonte pagadora · {month === -1 ? year : MONTHS[month]}</h2>
        <p className="hint">
          Recebido no período · {currency(totalIncome)}. A receber · {currency(pendingAt(data, year, month))}.
        </p>
        {sources.length ? (
          sources.map(({ name, value, color }, index) => (
            <div className="bar-row" key={index}>
              <div className="line">
                <span style={{ overflowWrap: 'anywhere' }}>{name}</span>
                <b>
                  {currency(value)} · {percentLabel(value, totalIncome)}
                </b>
              </div>
              <div>
                <i style={{ background: color, width: (100 * value) / totalIncome + '%' }} />
              </div>
            </div>
          ))
        ) : (
          <p>Nenhum recebimento confirmado neste período.</p>
        )}
        <p className="hint">
          {average ? (
            <>
              Média mensal recebida em {year} · {currency(average.value)} em {average.count}{' '}
              {average.count === 1 ? 'mês' : 'meses'} desde janeiro, incluindo meses sem renda.
            </>
          ) : (
            'Média indisponível para anos futuros.'
          )}
        </p>
      </article>
      <Plot title="Evolução por categoria" lines={lines} />
      <Plot
        title="Evolução da renda"
        lines={[
          { name: 'Recebimentos', data: received, color: green },
          { name: 'Salário', data: salary, color: blue },
          {
            name: 'Outras receitas recebidas',
            data: received.map((v, i) => sumMoney([v, -salary[i]])),
            color: orange,
          },
          { name: 'A receber', data: pending, color: dark ? '#bfabff' : '#7446b8', bar: true },
        ]}
      />
      <Plot
        title="Recebimentos e despesas"
        lines={[
          { name: 'Recebimentos', data: received, color: green, bar: true },
          { name: 'Despesas', data: expenses, color: orange, bar: true },
        ]}
      />
      <Plot
        title="Saldo mensal"
        lines={[
          {
            name: 'Saldo em reais',
            data: received.map((s, i) => sumMoney([s, -expenses[i]])),
            color: green,
            bar: true,
          },
        ]}
      />
      <Plot
        title="Alocações na categoria Investimentos"
        wide
        lines={[
          { name: 'Acumulado', data: acc, color: blue },
          { name: 'Variação do acumulado', data: growth, color: green, percent: true },
        ]}
      />
    </div>
  );
}
