import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CATEGORIES, defaultsToDeposit } from '../features/finance/constants.ts';
import { applyChange, FinanceConflict } from '../features/finance/finance-changes.ts';

test('Padrões funcionam com categorias antigas e respeitam a preferência explícita', () => {
  const ids = DEFAULT_CATEGORIES.filter(defaultsToDeposit).map((c) => c.id);
  assert.deepEqual(ids, ['reserve', 'goals', 'invest']);
  assert.equal(defaultsToDeposit({ id: 'reserve', name: 'Outro nome' }), true);
  assert.equal(defaultsToDeposit({ id: 'reserve', defaultDeposit: false }), false);
  assert.equal(defaultsToDeposit({ id: 'custom', name: 'Objetivos' }), false);
  assert.equal(defaultsToDeposit({ id: 'custom', defaultDeposit: true }), true);
  assert.equal(defaultsToDeposit(), false);
});

test('Alterar o padrão preserva o histórico e impede sobrescrita por outra aba', () => {
  const before = DEFAULT_CATEGORIES;
  const categories = before.map((c) => (c.id === 'reserve' ? { ...c, defaultDeposit: false } : c));
  const data = { entries: [{ id: 1, catId: 'reserve', subcat: 'Emergência', value: 50 }], salary: {} };
  const patch = applyChange(data, { kind: 'categories', before, categories }, before);
  assert.deepEqual(patch, { categories });
  assert.throws(
    () =>
      applyChange(
        { ...data, ...patch },
        {
          kind: 'categories',
          before,
          categories: before.slice().reverse(),
        },
        before,
      ),
    FinanceConflict,
  );
});
