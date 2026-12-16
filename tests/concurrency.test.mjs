import test from 'node:test';
import assert from 'node:assert/strict';
import { applyChange, FinanceConflict } from '../features/finance/finance-changes.ts';
import { DEFAULT_CATEGORIES as defaults } from '../features/finance/constants.ts';

const first = { id: 1, year: 2026, month: 0, catId: 'fixed', subcat: 'Energia', desc: 'A', value: 40 };
const second = { ...first, id: 2, desc: 'B', value: 60 };
const initial = { entries: [first, second], salary: {} };
const edit = (before, values) => ({ kind: 'edit', before, entry: { ...before, ...values } });
const apply = (data, change) => ({ ...data, ...applyChange(data, change, defaults) });
const add = { kind: 'add', entry: { ...first, id: 3 } };
const del = { kind: 'delete', before: first };
const salary = { kind: 'salary', year: 2026, before: {}, months: [0], value: 2500 };

test('lançamentos distintos e exclusão independente em qualquer ordem', () => {
  const a = edit(first, { value: 70 });
  const b = edit(second, { desc: 'Atualizado' });
  for (const pair of [[a,b], [b,a]]) {
    const result = pair.reduce(apply, initial);
    assert.equal(result.entries[0].value, 70);
    assert.equal(result.entries[1].desc, 'Atualizado');
  }
  for (const pair of [[add,del], [del,add]]) {
    assert.deepEqual(pair.reduce(apply, initial).entries, [second, add.entry]);
  }
});

test('campos independentes do mesmo lançamento são preservados', () => {
  const result = [edit(first, { desc: 'Nova' }), edit(first, { value: 99 })].reduce(apply, initial);
  assert.deepEqual(result.entries[0], { ...first, desc: 'Nova', value: 99 });
  assert.equal(initial.entries[0].value, 40);
});

test('conflitos não sobrescrevem, ressuscitam nem duplicam lançamentos', () => {
  const a = edit(first, { value: 70 });
  const b = edit(first, { value: 80 });
  for (const pair of [[a,b], [b,a], [a,del], [del,a], [add,add]]) {
    assert.throws(() => pair.reduce(apply, initial), FinanceConflict);
  }
});

test('salários de meses diferentes coexistem com lançamentos e o ano é atômico', () => {
  const march = { ...salary, months: [2], value: 3000 };
  const result = [salary, add, march].reduce(apply, initial);
  assert.deepEqual(result.salary[2026], { 0: 2500, 2: 3000 });
  assert.equal(result.entries.length, 3);
  const annual = { ...salary, months: Array.from({length:12}, (_,i) => i) };
  assert.throws(() => apply(result, annual), FinanceConflict);
  assert.throws(() => apply(apply(initial, annual), march), FinanceConflict);
  assert.equal(result.salary[2026][1], undefined);
});

test('renomear inclui lançamentos recentes e rejeita uma referência já removida', () => {
  const rename = { kind: 'categories', before: defaults,
    categories: defaults.map(c => c.id === 'fixed' ? {...c, subcats:['Luz']} : c),
    rename: {catId:'fixed', from:'Energia', to:'Luz'} };
  const updated = apply(apply(initial, add), rename);
  assert.deepEqual(updated.entries.map(e => e.subcat), ['Luz','Luz','Luz']);
  assert.throws(() => apply(apply(initial, rename), add), FinanceConflict);
  assert.throws(() => apply(initial, {kind:'categories', before:defaults, categories:[]}), FinanceConflict);
  assert.throws(() => apply(updated, {...rename, categories:[]}), FinanceConflict);
});

test('documento novo e categorias vazias não são confundidos', () => {
  const empty = {entries:[], salary:{}};
  assert.deepEqual(apply(empty,add).entries, [add.entry]);
  assert.throws(() => apply({...empty, categories:[]}, add), FinanceConflict);
});
