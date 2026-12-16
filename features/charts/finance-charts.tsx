'use client';

import dynamic from 'next/dynamic';
import type { EChartsOption } from 'echarts';
import type { Category, FinanceDocument } from '@/types/domain';
import { MONTHS } from '@/features/finance/constants';
import { categoryTotal, expenseTotal, salaryAt } from '@/features/finance/calculations';

const Chart = dynamic(() => import('./render-chart'), { ssr: false, loading: () => <div className="grid h-72 place-items-center text-sm text-[var(--muted)]">Carregando gráfico...</div> });

export function FinanceCharts({ data, categories, year, month }: { data: FinanceDocument; categories: Category[]; year: number; month: number }) {
  const entries = data.entries.filter((entry) => entry.year === year && (month === -1 || entry.month === month));
  const totalByCategory = categories.map((category) => categoryTotal(entries, category.id));
  const monthly = (categoryId: string) => MONTHS.map((_, index) => categoryTotal(data.entries.filter((entry) => entry.year === year && entry.month === index), categoryId));
  const salaries = MONTHS.map((_, index) => salaryAt(data.salary, year, index));
  const expenses = MONTHS.map((_, index) => expenseTotal(data.entries.filter((entry) => entry.year === year && entry.month === index), categories));
  const invested = monthly('invest'); const accumulated = invested.map((_, index) => invested.slice(0, index + 1).reduce((sum, value) => sum + value, 0));
  const growth = accumulated.map((value, index) => index === 0 || accumulated[index - 1] === 0 ? null : Number(((value - accumulated[index - 1]) / accumulated[index - 1] * 100).toFixed(1)));
  const labels = MONTHS.map((name) => name.slice(0, 3));
  const base = { backgroundColor: 'transparent', textStyle: { fontFamily: 'Arial, Helvetica, sans-serif' }, tooltip: { trigger: 'axis' as const }, grid: { left: 54, right: 18, top: 25, bottom: 42 }, xAxis: { type: 'category' as const, data: labels }, yAxis: { type: 'value' as const, axisLabel: { formatter: (value: number) => value >= 1000 ? `R$${(value / 1000).toFixed(0)}k` : `R$${value}` } } };
  const pie: EChartsOption = { tooltip: { trigger: 'item' }, legend: { bottom: 0 }, series: [{ type: 'pie', radius: ['45%', '70%'], label: { formatter: '{b}\n{d}%' }, data: categories.map((category, index) => ({ name: category.name, value: totalByCategory[index], itemStyle: { color: category.color } })) }] };
  const byCategory: EChartsOption = { ...base, legend: { bottom: 0 }, series: categories.map((category) => ({ name: category.name, type: 'line', smooth: true, data: monthly(category.id), itemStyle: { color: category.color }, lineStyle: { color: category.color } })) };
  const salaryVsExpenses: EChartsOption = { ...base, legend: { bottom: 0 }, series: [{ name: 'Salário', type: 'bar', data: salaries, itemStyle: { color: '#1D9E75' } }, { name: 'Gastos', type: 'bar', data: expenses, itemStyle: { color: '#D85A30' } }] };
  const liquid: EChartsOption = { ...base, series: [{ name: 'Líquido', type: 'bar', data: salaries.map((value, index) => ({ value: value - expenses[index], itemStyle: { color: value - expenses[index] >= 0 ? '#639922' : '#E24B4A' } })) }] };
  const investment: EChartsOption = { ...base, legend: { bottom: 0 }, yAxis: [{ type: 'value', name: 'R$', axisLabel: { formatter: (value: number) => value >= 1000 ? `R$${(value / 1000).toFixed(0)}k` : `R$${value}` } }, { type: 'value', name: '%', position: 'right', axisLabel: { formatter: '{value}%' } }], series: [{ name: 'Acumulado', type: 'line', smooth: true, data: accumulated, itemStyle: { color: '#1D9E75' }, areaStyle: { color: '#1D9E7530' } }, { name: 'Crescimento mensal', type: 'line', yAxisIndex: 1, smooth: true, data: growth, itemStyle: { color: '#185FA5' }, lineStyle: { type: 'dashed' } }] };
  return <section className="mt-6 grid gap-4 lg:grid-cols-2"><ChartCard title={`Distribuição ${month === -1 ? 'anual' : 'mensal'}`} option={pie} /><ChartCard title="Evolução anual por categoria" option={byCategory} /><ChartCard title="Salário x gastos" option={salaryVsExpenses} /><ChartCard title="Líquido mensal" option={liquid} /><ChartCard title="Evolução dos investimentos" option={investment} wide /></section>;
}

function ChartCard({ title, option, wide }: { title: string; option: EChartsOption; wide?: boolean }) { return <article className={`rounded-xl border border-[var(--border)] bg-white p-4 ${wide ? 'lg:col-span-2' : ''}`}><h2 className="mb-2 text-sm font-semibold">{title}</h2><Chart option={option} /></article>; }
