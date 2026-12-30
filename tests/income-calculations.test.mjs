import test from 'node:test';
import assert from 'node:assert/strict';
import {
  incomeAt,
  pendingAt,
  monthlyIncomeAverage,
  incomeGroups,
  sumMoney,
  salaryAt,
  receivedSalary,
  baseSalary,
  percentLabel,
  expenseTotal,
  filteredEntries,
  categoryTotal,
} from '../features/finance/calculations.ts';
import { DEFAULT_CATEGORIES as categories } from '../features/finance/constants.ts';

const extra = {
  id: '1',
  category: 'Serviços',
  source: 'Empresa A',
  desc: 'Projeto',
  month: 0,
  year: 2026,
  value: 500,
  received: true,
};
const base = {
  salary: { 2026: { 0: 3000 }, 2025: { 0: 100 } },
  entries: [
    { year: 2026, month: 0, catId: 'fixed', value: 900 },
    { year: 2026, month: 0, catId: 'reserve', value: 300, movement: 'deposit' },
    { year: 2026, month: 0, catId: 'invest', value: 200, movement: 'deposit' },
    { year: 2026, month: 0, catId: 'invest', value: 120, movement: 'withdraw' },
    { year: 2026, month: 0, catId: 'invest', value: 250, movement: 'closing' },
    { year: 2026, month: 1, catId: 'invest', value: 100, movement: 'deposit' },
  ],
};

test('Documento legado mantém salário, despesas e saldo. Resgates e fechamentos não viram receitas', () => {
  const january = filteredEntries(base.entries, 2026, 0);
  const costs = expenseTotal(january, categories);
  assert.equal(incomeAt(base, 2026, 0), 3000);
  assert.equal(pendingAt(base, 2026, -1), 0);
  assert.equal(costs, 1200);
  assert.equal(sumMoney([incomeAt(base, 2026, 0), -costs]), 1800);
  assert.equal(percentLabel(costs, 3000), '40,0%');
  assert.equal(categoryTotal(january, 'invest'), 200);
  assert.equal(categoryTotal(filteredEntries(base.entries, 2026, -1), 'invest'), 300);
  const data = { ...base, incomes: [extra, { ...extra, id: '2', value: 100, received: false }] };
  assert.equal(salaryAt(data.salary, 2026, 0), 3000);
  assert.equal(incomeAt(data, 2026, 0), 3500);
  assert.equal(pendingAt(data, 2026, 0), 100);
  assert.equal(sumMoney([incomeAt(data, 2026, 0), -costs]), 2300);
  assert.equal(percentLabel(costs, 3500), '34,3%');
  assert.equal(percentLabel(900, costs), '75,0%');
});

test('Recebimento confirmado uma única vez, edição, déficit, exclusão e salário ausente', () => {
  const data = { entries: [], salary: {}, incomes: [{ ...extra, received: false }] };
  assert.equal(incomeAt(data, 2026, -1), 0);
  assert.equal(pendingAt(data, 2026, -1), 500);
  data.incomes[0].received = true;
  assert.equal(pendingAt(data, 2026, -1), 0);
  assert.equal(incomeAt(data, 2026, -1), 500);
  data.incomes[0].value = 19.9;
  assert.equal(sumMoney([incomeAt(data, 2026, 0), -20]), -0.1);
  data.incomes.pop();
  assert.equal(incomeAt(data, 2026, -1), 0);
});

test('Meses e anos isolados, fontes e categorias personalizadas agrupadas em centavos', () => {
  const data = {
    entries: [],
    salary: { 2026: { 11: 0.1 } },
    incomes: [
      { ...extra, value: 0.1 },
      { ...extra, id: '2', category: ' serviços ', source: 'empresa  a', value: 0.2 },
      { ...extra, id: '3', category: 'Venda', value: 0.2, month: 11 },
      { ...extra, id: '4', year: 2025 },
      { ...extra, id: '5', received: false, source: 'B' },
    ],
  };
  assert.equal(incomeAt(data, 2026, 0), 0.3);
  assert.equal(incomeAt(data, 2026, 11), 0.3);
  assert.equal(incomeAt(data, 2026, -1), 0.6);
  assert.equal(incomeAt(data, 2025, -1), 500);
  assert.equal(pendingAt(data, 2026, 11), 0);
  assert.equal(pendingAt(data, 2026, -1), 500);
  const [a] = incomeGroups(data, 2026, 'source');
  assert.equal(a.name, 'Empresa A');
  assert.equal(sumMoney(a.values), 0.5);
  assert.equal(incomeGroups(data, 2026, 'source').length, 1);
  assert.deepEqual(
    incomeGroups(data, 2026, 'category').map((r) => sumMoney(r.values)),
    [0.3, 0.2],
  );
});

test('Média mensal considera meses decorridos, inclusive sem renda, e exclui meses futuros e previstos', () => {
  const data = {
    salary: { 2026: { 0: 1000, 11: 500 } },
    entries: [],
    incomes: [extra, { ...extra, id: '2', received: false }],
  };
  assert.deepEqual(monthlyIncomeAverage(data, 2026, new Date(2026, 0, 1)), { count: 1, value: 1500 });
  assert.deepEqual(monthlyIncomeAverage(data, 2026, new Date(2026, 2, 15)), { count: 3, value: 500 });
  assert.deepEqual(monthlyIncomeAverage(data, 2026, new Date(2027, 0, 1)), { count: 12, value: 166.67 });
  assert.equal(monthlyIncomeAverage(data, 2026, new Date(2025, 11, 31)), null);
});

test('Salários previstos ficam fora do saldo e os recebidos aparecem uma vez no ano', () => {
  const data = {
    salary: { 2026: { 0: 3000, 1: 3200 } },
    salaryPending: { 2026: { 1: true } },
    incomes: [true, false].map((received, i) => ({
      ...extra,
      category: 'Salário',
      year: 2026,
      month: i + 2,
      value: 3400.25,
      received,
    })),
  };
  assert.equal(baseSalary(data, 2026, -1), 3000);
  assert.equal(receivedSalary(data, 2026, -1), 6400.25);
  assert.equal(incomeAt(data, 2026, -1), 6400.25);
  assert.equal(incomeAt(data, 2026, 1), 0);
  assert.equal(pendingAt(data, 2026, -1), 6600.25);
  assert.deepEqual(incomeGroups(data, 2026, 'category'), []);
});
