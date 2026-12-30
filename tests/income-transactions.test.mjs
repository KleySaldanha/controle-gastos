import test from 'node:test';
import assert from 'node:assert/strict';
import { applyChange, FinanceConflict, IncomeError } from '../features/finance/finance-changes.ts';
import { DEFAULT_CATEGORIES, INCOME_CATEGORIES } from '../features/finance/constants.ts';

const legacy = { entries: [], salary: { 2026: { 0: 2500 } }, categories: [] };
const first = {
  id: 'a',
  category: 'Aluguel',
  source: 'Casa',
  desc: '',
  year: 2026,
  month: 0,
  value: 970.55,
  received: true,
};
const second = { ...first, id: 'b', source: 'Loja', received: false };
const patch = (data, change) => applyChange(data, change, DEFAULT_CATEGORIES, INCOME_CATEGORIES);
const save = (data, change) => ({ ...data, ...patch(data, change) });
const add = (...items) => ({ kind: 'income-add', items });
const edit = (before, changes) => ({ kind: 'income-edit', before, income: { ...before, ...changes } });
const remove = (before) => ({ kind: 'income-delete', before });
const extras = (before, categories) => ({ kind: 'income-categories', before, categories });

test('Recebimentos preservam salário, categorias vazias e documentos sem o novo campo', () => {
  assert.deepEqual(patch(legacy, add({ ...first, series: undefined })), { incomes: [first] });
  const data = save(legacy, add(first));
  assert.deepEqual(save(data, remove(first)), { ...legacy, incomes: [] });
  const other = save(data, add(second));
  assert.deepEqual(save(other, edit(second, { received: true })), {
    ...legacy,
    incomes: [first, { ...second, received: true }],
  });
  assert.deepEqual(patch(other, { kind: 'salary', year: 2026, months: [1], before: {}, value: 2400 }), {
    salary: { 2026: { 0: 2500, 1: 2400 } },
  });
  assert.ok(!('incomes' in legacy));
});

test('Duas abas podem lançar itens distintos sem sobrescrever revisões concorrentes', () => {
  const changed = save(save(legacy, add(first)), edit(first, { value: 1000 }));
  const result = save(changed, add(second));
  assert.deepEqual(result.incomes, [{ ...first, value: 1000 }, second]);
  for (const change of [
    edit(first, { source: 'Apto' }),
    remove(first),
    add(first),
    edit(second, { id: 'troca' }),
  ])
    assert.throws(() => save(result, change), FinanceConflict);
  assert.throws(() => save(save(result, remove(second)), edit(second, { value: 700 })), FinanceConflict);
});

test('Lote recorrente é atômico, aceita virada de ano e uma ocorrência por série e mês', () => {
  const dec = { ...first, month: 11, series: 'mensal' };
  const jan = { ...second, year: 2027, month: 0, series: 'mensal' };
  const data = save(legacy, add(dec, jan));
  assert.deepEqual(data.incomes, [dec, jan]);
  const anual = { ...first, id: 'c', series: 'anual' };
  const anual2 = { ...anual, id: 'd', year: 2027 };
  assert.deepEqual(save(data, add(anual, anual2)).incomes, [dec, jan, anual, anual2]);
  assert.throws(() => save(data, add(anual, jan)), FinanceConflict);
  assert.throws(() => save(legacy, add(dec, dec)), FinanceConflict);
  assert.throws(() => save(legacy, add(dec, { ...dec, id: 'x' })), IncomeError);
  assert.throws(() => save(data, edit(jan, { month: 11, year: 2026 })), IncomeError);
  assert.throws(() => save(data, edit(jan, { series: 'outra' })), FinanceConflict);
  assert.throws(() => save(data, add(anual, { ...jan, id: 'x', value: 0 })), IncomeError);
  assert.deepEqual(data.incomes, [dec, jan]);
  const batch = Array.from({ length: 121 }, (_, i) => ({ ...anual, id: String(i), year: 2026 + i }));
  assert.equal(save(legacy, add(...batch.slice(0, 120))).incomes.length, 120);
  assert.throws(() => save(legacy, add(...batch)), IncomeError);
  const full = save(legacy, add(...batch.slice(0, 120)));
  assert.throws(() => save(full, add(batch[120])), IncomeError);
});

test('Validação de recebimentos aceita centavos e rejeita dados inválidos', () => {
  for (const invalid of [
    { source: ' ' },
    { id: '' },
    { year: 2026.5 },
    { month: -1 },
    { month: 12 },
    { month: 0.5 },
    { desc: null },
    { received: 1 },
    { value: 0 },
    { value: -1 },
    { value: NaN },
    { value: Infinity },
    { value: 0.001 },
    { value: Number.MAX_SAFE_INTEGER },
    { series: '' },
  ])
    assert.throws(() => save(legacy, add({ ...first, ...invalid })), IncomeError);
  for (const value of [0.01, 0.29, 19.99])
    assert.equal(save(legacy, add({ ...first, value })).incomes[0].value, value);
  assert.throws(() => save(legacy, add()), IncomeError);
});

test('Renomear categoria inclui recebimentos de outra aba e impede exclusão com histórico', () => {
  const names = ['Clientes', 'Vendas'];
  const base = save(legacy, extras([], names));
  const a = { ...first, category: 'Vendas' };
  const b = { ...second, category: 'Vendas', year: 2027 };
  const data = save(base, add(a, b));
  const renamed = save(data, extras(names, ['Clientes', 'Serviços']));
  assert.deepEqual(renamed.incomes, [
    { ...a, category: 'Serviços' },
    { ...b, category: 'Serviços' },
  ]);
  assert.throws(() => save(data, extras(names, ['Clientes'])), IncomeError);
  assert.throws(() => save(renamed, extras(names, [])), FinanceConflict);
  assert.throws(() => save(renamed, edit(a, { value: 100 })), FinanceConflict);
  assert.throws(() => save(renamed, add({ ...a, id: 'x' })), FinanceConflict);
  assert.deepEqual(patch(data, extras(names, ['Vendas'])), { incomeCategories: ['Vendas'] });
  for (const categories of [[''], ['vendas', 'Vendas'], ['Aluguel'], [' trabalho '], ['TRABALHO   EXTRA']])
    assert.throws(() => save(legacy, extras([], categories)), IncomeError);
});

test('Excluir um salário não apaga os demais meses nem substitui uma alteração concorrente', () => {
  const data = { entries: [], salary: { 2026: { 0: 100, 1: 200 }, 2027: { 0: 300 } } };
  const change = { kind: 'salary-delete', year: 2026, month: 0, before: 100 };
  assert.deepEqual(applyChange(data, change, []), { salary: { 2026: { 1: 200 }, 2027: { 0: 300 } } });
  assert.throws(() => applyChange(data, { ...change, before: 20 }, []), FinanceConflict);
  assert.deepEqual(applyChange(data, { ...change, before: 300, year: 2027 }, []), {
    salary: { 2026: { 0: 100, 1: 200 } },
  });
});

test('Situação do salário antigo por mês protege contra edição e exclusão desatualizadas', () => {
  const change = { kind: 'salary', year: 2026, months: [0], value: 2500, before: { 0: 2500 }, pending: true };
  const pending = save(legacy, change);
  assert.equal(pending.salaryPending[2026][0], true);
  assert.throws(() => save(pending, change), FinanceConflict);
  const del = { kind: 'salary-delete', year: 2026, month: 0, before: 2500 };
  assert.throws(() => save(pending, del), FinanceConflict);
  assert.deepEqual(save(pending, { ...del, pending: true }).salaryPending[2026], {});
  assert.deepEqual(
    save(pending, { ...change, pending: false, beforePending: { 0: true } }).salaryPending[2026],
    {},
  );
});
test('Salário principal é único por mês inclusive em séries e pelo atalho anual', () => {
  const item = { ...first, category: 'Salário', received: false };
  const feb = { ...item, id: 'feb', month: 1 };
  assert.throws(() => save(legacy, add(feb, item)), IncomeError);
  const data = save(legacy, add(feb));
  assert.throws(() => save(data, edit(feb, { month: 0 })), IncomeError);
  assert.throws(
    () => save(data, { kind: 'salary', year: 2026, months: [0, 1], value: 2500, before: { 0: 2500 } }),
    IncomeError,
  );
  assert.equal(save(data, edit(feb, { received: true })).incomes[0].received, true);
  assert.equal(save(data, add({ ...item, category: 'Outro salário' })).incomes.length, 2);
});
