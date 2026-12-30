import test from 'node:test';
import assert from 'node:assert/strict';
import { applyChange, FinanceConflict, IncomeError, portfolio } from '../features/finance/finance-changes.ts';
import { filteredEntries, expenseTotal } from '../features/finance/calculations.ts';
import { DEFAULT_CATEGORIES as categories } from '../features/finance/constants.ts';

const entry = {
  id: 1,
  year: 2026,
  month: 11,
  catId: 'fixed',
  subcat: 'Energia',
  value: 100.25,
  desc: '',
  series: 'abc',
};
const series = { kind: 'add-series', entry, ids: [1, 2, 3], step: 1 };
const save = (entries, change) => applyChange({ entries, salary: {} }, change, categories).entries;

test('Série mensal atravessa o ano e só inclui gastos realizados no saldo', () => {
  const items = save([], series);
  assert.deepEqual(
    items.map((e) => [e.year, e.month, e.pending]),
    [
      [2026, 11, false],
      [2027, 0, true],
      [2027, 1, true],
    ],
  );
  assert.equal(expenseTotal(filteredEntries(items, 2027, -1), categories), 0);
  const before = items[1];
  const confirmed = save(items, { kind: 'edit', before, entry: { ...before, pending: false } });
  assert.equal(expenseTotal(filteredEntries(confirmed, 2027, -1), categories), 100.25);
  assert.deepEqual(save(confirmed, { kind: 'delete', before: confirmed[1] }), [items[0], items[2]]);
  assert.throws(() => save(items, { kind: 'edit', before, entry: { ...before, month: 1 } }), IncomeError);
});
test('Série anual de aplicações preserva a carteira até a confirmação', () => {
  const items = save([], {
    ...series,
    step: 12,
    entry: { ...entry, movement: 'deposit', asset: 'Fundo', pending: true },
  });
  assert.deepEqual(
    items.map((e) => e.year),
    [2026, 2027, 2028],
  );
  assert.equal(portfolio(items).size, 0);
  const confirmed = save(items, { kind: 'edit', before: items[0], entry: { ...items[0], pending: false } });
  assert.equal(portfolio(confirmed).get(2026 * 12 + 11).balance, 10025);
  assert.equal(portfolio(confirmed).size, 1);
});
test('Transação da série preserva gravações concorrentes e rejeita colisões e limites inválidos', () => {
  const other = { ...entry, id: 4, series: 'other' };
  assert.deepEqual(save([other], series)[0], other);
  for (const ids of [[1], [1, 4], [1, 2, 2], Array.from({ length: 121 }, (_, i) => i + 1)])
    assert.throws(() => save([other], { ...series, ids }), FinanceConflict);
  assert.throws(() => save(save([], series), series), FinanceConflict);
});

test('A pagar respeita o período, o tipo de movimento e a categoria de despesa', () => {
  const pending = { ...entry, pending: true };
  const items = [
    entry, pending, { ...pending, month: 0 }, { ...pending, year: 2027 },
    { ...pending, movement: 'deposit', catId: 'reserve' },
    { ...pending, movement: 'deposit', catId: 'invest' },
    { ...pending, movement: 'withdraw' },
  ];
  const due = (month) => expenseTotal(filteredEntries(items, 2026, month, true), categories);
  assert.equal(due(11), 200.5);
  assert.equal(due(-1), 300.75);
  assert.equal(due(1), 0);
  assert.equal(expenseTotal(filteredEntries(items, 2026, -1), categories), 100.25);
});
