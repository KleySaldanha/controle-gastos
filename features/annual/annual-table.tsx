import { MONTHS } from '@/features/finance/constants';
import { categoryTotal, currency, expenseTotal, salaryAt } from '@/features/finance/calculations';
import type { Category, FinanceDocument } from '@/types/domain';

export function AnnualTable({ data, categories, year }: { data: FinanceDocument; categories: Category[]; year: number }) {
  const entriesForMonth = (month: number) => data.entries.filter((entry) => entry.year === year && entry.month === month);
  const values = (fn: (month: number) => number) => MONTHS.map((_, month) => fn(month)); const sum = (items: number[]) => items.reduce((total, item) => total + item, 0);
  const row = (label: string, amounts: number[], color?: string, key = label) => <tr key={key} className="border-t border-[var(--border)]"><th className="sticky left-0 bg-white px-3 py-2 text-left text-sm font-medium" style={{ color }}>{label}</th>{amounts.map((amount, index) => <td key={index} className="px-3 py-2 text-right text-sm" style={{ color }}>{amount === 0 ? '—' : currency(amount)}</td>)}<td className="px-3 py-2 text-right text-sm font-semibold" style={{ color }}>{currency(sum(amounts))}</td></tr>;
  const salary = values((month) => salaryAt(data.salary, year, month)); const expenses = values((month) => expenseTotal(entriesForMonth(month), categories));
  return <section className="mt-6 overflow-x-auto rounded-xl border border-[var(--border)] bg-white"><table className="min-w-[900px] w-full border-collapse"><thead><tr className="bg-slate-50"><th className="sticky left-0 bg-slate-50 px-3 py-3 text-left text-xs font-semibold uppercase text-[var(--muted)]">Categoria</th>{MONTHS.map((name) => <th key={name} className="px-3 py-3 text-right text-xs font-semibold uppercase text-[var(--muted)]">{name.slice(0, 3)}</th>)}<th className="px-3 py-3 text-right text-xs font-semibold uppercase text-[var(--muted)]">Total</th></tr></thead><tbody>{row('Salário líquido', salary)}{categories.flatMap(category => [
    row(category.name, values(month => categoryTotal(entriesForMonth(month), category.id)), category.color, category.id),
    ...category.subcats.map(subcat => row(
      '↳ ' + subcat,
      values(month => categoryTotal(entriesForMonth(month).filter(entry => entry.subcat === subcat), category.id)),
      undefined, category.id + '/' + subcat
    )),
  ])}{row('Total gastos', expenses)}{row('Líquido', salary.map((value, index) => value - expenses[index]))}</tbody></table></section>;
}
