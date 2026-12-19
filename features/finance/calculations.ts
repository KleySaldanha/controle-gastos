import type { Category, Entry, FinanceDocument } from '@/types/domain';

// Entradas em reais, soma em centavos inteiros e conversão apenas no retorno.
export function sumMoney(values: number[]) {
  return values.reduce((sum, value) => sum + Math.round(value * 100), 0) / 100;
}

export function filteredEntries(entries: Entry[], year: number, month: number) {
  return entries.filter(
    (entry) =>
      (!entry.movement || entry.movement === 'deposit') &&
      entry.year === year &&
      (month === -1 || entry.month === month),
  );
}

export function salaryAt(salary: FinanceDocument['salary'], year: number, month: number) {
  const values = salary[String(year)] ?? {};
  return month === -1 ? sumMoney(Object.values(values)) : sumMoney([values[String(month)] ?? 0]);
}

export function categoryTotal(entries: Entry[], categoryId: string) {
  return sumMoney(entries.filter((entry) => entry.catId === categoryId).map((entry) => entry.value));
}

export function expenseTotal(entries: Entry[], categories: Category[]) {
  return sumMoney(
    categories
      .filter((category) => category.isExpense)
      .map((category) => categoryTotal(entries, category.id)),
  );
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
