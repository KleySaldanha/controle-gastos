import test from 'node:test';
import assert from 'node:assert/strict';
import {
  portfolio,
  InvestmentError,
  applyChange,
  FinanceConflict,
} from '../features/finance/finance-changes.ts';
import { filteredEntries, expenseTotal } from '../features/finance/calculations.ts';
import { DEFAULT_CATEGORIES } from '../features/finance/constants.ts';
const jan = 2026 * 12;
let id = 0;
const entry = (movement, value, asset = 'CDB', month = 0) => ({
  id: ++id,
  year: 2026,
  month,
  catId: 'reserve',
  subcat: 'Emergência',
  movement,
  value,
  asset,
  desc: '',
});
const initial = entry('opening', 1000);
const closing = entry('closing', 1150);
const events = [initial, entry('deposit', 200), entry('withdraw', 100), closing];
test('Apuração independente da ordem e sem duplicar despesas', () => {
  const all = [
    ...events,
    { ...entry('deposit', 10, 'B'), catId: 'invest' },
    { ...entry('deposit', 20, 'C'), catId: 'goals' },
    entry(undefined, 5),
  ];
  const rows = portfolio(all.toReversed());
  assert.equal(rows.get(jan).gain, 5000);
  assert.equal(rows.get(jan).balance, 118000);
  assert.equal(portfolio(all, 'cdb').get(jan).balance, 115000);
  assert.equal(expenseTotal(filteredEntries(all, 2026, -1), DEFAULT_CATEGORIES), 225);
});
test('Transporte de saldo, centavos, perda e resgate integral', () => {
  const rows = portfolio([
    { ...initial, year: 2025, month: 11 },
    entry('deposit', 0.1),
    entry('deposit', 0.2),
    entry('closing', 990.3, ' Cdb ', 1),
    entry('withdraw', 990.3, 'CDB', 2),
    entry('closing', 0, 'CDB', 2),
  ]);
  assert.equal(rows.get(jan).balance, 100030);
  assert.equal(rows.get(jan).closed, false);
  assert.equal(rows.get(jan + 1).gain, -1000);
  assert.equal(rows.get(jan + 2).balance, 0);
  assert.equal(rows.get(jan + 2).gain, 0);
});
test('Rejeita fechamento duplicado, abertura tardia e resgate sem cobertura', () => {
  const save = (change) => applyChange({ entries: events, salary: {} }, change, DEFAULT_CATEGORIES);
  for (const e of [
    entry('closing', 1200),
    entry('opening', 5, 'CDB', 1),
    entry('withdraw', 1200, 'CDB', 2),
    entry('closing', 100, 'Novo'),
  ])
    assert.throws(() => save({ kind: 'add', entry: e }), InvestmentError);
  assert.throws(
    () => save({ kind: 'edit', before: { ...closing, value: 100 }, entry: { ...closing, value: 200 } }),
    FinanceConflict,
  );
});
test('Marca lançamento antigo sem criar uma segunda despesa', () => {
  const legacy = entry(undefined, 70);
  const result = applyChange(
    { entries: [legacy], salary: {} },
    { kind: 'edit', before: legacy, entry: { ...legacy, movement: 'deposit' } },
    DEFAULT_CATEGORIES,
  );
  assert.equal(result.entries.length, 1);
  assert.equal(portfolio(result.entries).get(jan).balance, 7000);
});
