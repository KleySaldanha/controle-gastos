import type { Category, Entry, FinanceDocument } from '@/types/domain';

// Entradas em reais, soma em centavos inteiros e conversão apenas no retorno.
export function sumMoney(values: number[]) {
  return values.reduce((sum, value) => sum + Math.round(value * 100), 0) / 100;
}

export function filteredEntries(entries: Entry[], year: number, month: number, pending = false) {
  return entries.filter(
    (entry) =>
      !!entry.pending === pending &&
      (!entry.movement || entry.movement === 'deposit') &&
      entry.year === year &&
      (month === -1 || entry.month === month),
  );
}

export function salaryAt(salary: FinanceDocument['salary'], year: number, month: number) {
  const values = salary[String(year)] ?? {};
  return month === -1 ? sumMoney(Object.values(values)) : sumMoney([values[String(month)] ?? 0]);
}

function otherIncome(data: FinanceDocument, year: number, month: number, received: boolean) {
  const matches = (data.incomes ?? []).filter(
    (item) => item.year === year && (month === -1 || item.month === month) && item.received === received,
  );
  return sumMoney(matches.map((item) => item.value));
}

export function baseSalary(data: FinanceDocument, year: number, month: number, pending = false) {
  const values = Object.entries(data.salary[year] ?? {}).filter(
    ([m]) => (month === -1 || Number(m) === month) && !!data.salaryPending?.[year]?.[m] === pending,
  );
  return sumMoney(values.map(([, value]) => value));
}

export function receivedSalary(data: FinanceDocument, year: number, month: number) {
  const salaries = (data.incomes ?? []).filter(
    (i) => i.category === 'Salário' && i.received && i.year === year && (month === -1 || i.month === month),
  );
  return sumMoney([baseSalary(data, year, month), ...salaries.map((i) => i.value)]);
}

export function incomeAt(data: FinanceDocument, year: number, month: number) {
  return sumMoney([baseSalary(data, year, month), otherIncome(data, year, month, true)]);
}

export function pendingAt(data: FinanceDocument, year: number, month: number) {
  return sumMoney([baseSalary(data, year, month, true), otherIncome(data, year, month, false)]);
}

export function incomeGroups(data: FinanceDocument, year: number, field: 'category' | 'source') {
  const groups = new Map<string, { name: string; values: number[] }>();
  for (const item of data.incomes ?? []) {
    if (!item.received || item.year !== year || (field === 'category' && item.category === 'Salário'))
      continue;
    const name =
      item[field].trim().replace(/\s+/g, ' ') ||
      (field === 'category' ? 'Sem categoria' : 'Sem fonte informada');
    const key = name.toLocaleLowerCase('pt-BR');
    const group = groups.get(key) ?? { name, values: Array(12).fill(0) };
    group.values[item.month] = sumMoney([group.values[item.month], item.value]);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export function monthlyIncomeAverage(data: FinanceDocument, year: number, today = new Date()) {
  if (year > today.getFullYear()) return null;
  const count = year === today.getFullYear() ? today.getMonth() + 1 : 12;
  const cents = Array.from({ length: count }, (_, i) => Math.round(incomeAt(data, year, i) * 100));
  return { count, value: Math.round(cents.reduce((sum, c) => sum + c, 0) / count) / 100 };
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
