import test from 'node:test';
import assert from 'node:assert/strict';
import { categoryTotal, expenseTotal, salaryAt, sumMoney } from '../features/finance/calculations.ts';

test('Dez e vinte centavos não causam déficit falso em orçamento de trinta centavos', () => {
  const salary = salaryAt({ 2026: { 0: 0.3 } }, 2026, 0);
  const entries = [
    { catId: 'A', value: 0.1 },
    { catId: 'B', value: 0.2 },
  ];
  const costs = expenseTotal(
    entries,
    ['A', 'B'].map((id) => ({ id, isExpense: true })),
  );
  assert.equal(costs, salary);
  assert.equal(sumMoney([salary, -costs]), 0);
  assert.equal(categoryTotal([...entries, { catId: 'A', value: 0.2 }], 'A'), 0.3);
});
test('Totais anuais e saldos negativos preservam os centavos', () => {
  const months = Array(12).fill(0.1);
  assert.equal(salaryAt({ 2026: { ...months } }, 2026, -1), 1.2);
  assert.equal(sumMoney([sumMoney(months), -1.21]), -0.01);
});
