import type { Category, Entry, FinanceDocument } from '@/types/domain';

export function filteredEntries(entries: Entry[], year: number, month: number) {
  return entries.filter((entry) => (!entry.movement || entry.movement === 'deposit') && entry.year === year && (month === -1 || entry.month === month));
}

export function salaryAt(salary: FinanceDocument['salary'], year: number, month: number) {
  const values = salary[String(year)] ?? {};
  return month === -1
    ? Object.values(values).reduce((sum, value) => sum + value, 0)
    : (values[String(month)] ?? 0);
}

export function categoryTotal(entries: Entry[], categoryId: string) {
  return entries
    .filter((entry) => entry.catId === categoryId)
    .reduce((sum, entry) => sum + entry.value, 0);
}

export function expenseTotal(entries: Entry[], categories: Category[]) {
  return categories
    .filter((category) => category.isExpense)
    .reduce((sum, category) => sum + categoryTotal(entries, category.id), 0);
}

export function percentage(value: number, total: number) {
  return total === 0 ? 0 : (value / total) * 100;
}
export function currency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function percentLabel(value: number, total: number) {
  return (
    percentage(value, total).toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }) + '%'
  );
}
