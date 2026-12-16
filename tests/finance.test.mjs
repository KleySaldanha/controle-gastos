import test from 'node:test';
import assert from 'node:assert/strict';
import { filteredEntries, salaryAt, expenseTotal, percentage, categoryTotal } from '../features/finance/calculations.ts';

const entries = [
  { year: 2026, month: 0, catId: 'fixed', value: 50 },
  { year: 2026, month: 1, catId: 'fixed', value: 30 },
  { year: 2026, month: 1, catId: 'invest', value: 100 },
  { year: 2025, month: 0, catId: 'fixed', value: 10 },
];
test('janeiro e ano completo', () => {
  assert.deepEqual(filteredEntries(entries, 2026, 0), [entries[0]]);
  assert.equal(filteredEntries(entries, 2026, -1).length, 3);
});
test('salário mensal, anual e ausente', () => {
  const salary = { 2026: { 0: 1200, 1: 1500 } };
  assert.equal(salaryAt(salary, 2026, 0), 1200);
  assert.equal(salaryAt(salary, 2026, -1), 2700);
  assert.equal(salaryAt(salary, 2025, 0), 0);
});
test('investimentos ficam fora das despesas', () => {
  const year = filteredEntries(entries, 2026, -1);
  assert.equal(categoryTotal(year, 'invest'), 100);
  assert.equal(expenseTotal(year, [{ id: 'fixed', isExpense: true }, { id: 'invest', isExpense: false }]), 80);
});
test('percentuais com e sem base', () => {
  assert.equal(percentage(25, 100), 25);
  assert.equal(percentage(25, 0), 0);
});
