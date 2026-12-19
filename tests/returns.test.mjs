import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  portfolio,
  portfolioTimeline,
  annualRate,
  investmentReview,
  applyChange,
  FinanceConflict,
} from '../features/finance/finance-changes.ts';
import { DEFAULT_CATEGORIES as categories } from '../features/finance/constants.ts';

const jan = 2026 * 12;
let id = 0;
function movement(movement, value, month = 0, asset = 'CDB') {
  return {
    movement,
    value,
    month,
    asset,
    id: ++id,
    year: 2026,
    catId: 'invest',
    subcat: 'Bitcoin',
    desc: '',
  };
}
const opening = movement('opening', 1000);
const close = movement('closing', 1100);
const doc = (...entries) => ({ entries, salary: {} });
const add = (entry) => ({ kind: 'add', entry });
const review = (data, change) => investmentReview(data, change, categories);
const save = (data, change) => applyChange(data, change, categories);
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9);
test('Retornos em percentual sobre base ponderada, capital e ganhos em centavos', () => {
  const rows = portfolio([
    opening,
    movement('deposit', 300),
    movement('withdraw', 100),
    movement('closing', 1310),
    movement('closing', 1179, 1),
  ]);
  const first = rows.get(jan),
    second = rows.get(jan + 1);
  assert.equal(first.capital, 120000);
  assert.equal(first.cumulativeGain, 11000);
  near(first.rate, 10);
  near(second.rate, -10);
  assert.equal(second.cumulativeGain, -2100);
  assert.equal(second.balance, second.capital + second.cumulativeGain);
  near(annualRate(rows, 2026, 1), -1);
  assert.equal(annualRate(rows, 2026, 2), null);
});
test('Fechamento parcial, lacunas, saldo zerado e retomada da apuração', () => {
  const events = [
    opening,
    close,
    movement('opening', 100, 0, 'B'),
    movement('closing', 0, 2, 'B'),
    movement('closing', 1200, 2),
    movement('closing', 1224, 3),
  ];
  const rows = portfolioTimeline(events, jan + 3);
  assert.deepEqual(rows.get(jan).missing, ['B']);
  assert.equal(rows.get(jan).closedCount, 1);
  assert.equal(rows.get(jan).rate, null);
  assert.equal(rows.get(jan + 1).missing.length, 2);
  assert.equal(rows.get(jan + 1).balance, 120000);
  assert.equal(rows.get(jan + 2).from, jan);
  assert.equal(rows.get(jan + 2).assetCount, 2);
  assert.equal(rows.get(jan + 2).rate, null);
  assert.equal(rows.get(jan + 3).assetCount, 1);
  near(rows.get(jan + 3).rate, 2);
  assert.equal(annualRate(rows, 2026, 3), null);
  near(portfolioTimeline(events, jan, ' cdb ').get(jan).rate, 10);
});
test('Primeira base em dezembro, transporte de saldo para janeiro, base nula', () => {
  const rows = portfolio([
    { ...opening, month: 11, year: 2025 },
    { ...close, month: 11, year: 2025 },
    movement('closing', 1210),
  ]);
  near(annualRate(rows, 2025), 10);
  near(annualRate(rows, 2026, 0), 10);
  assert.equal(rows.get(jan).cumulativeGain, 21000);
  assert.equal(portfolio([opening, movement('withdraw', 2000), movement('closing', 0)]).get(jan).rate, null);
});
test('Revisão de novos fechamentos nos dois sentidos a partir de 20%, inclusive base zero', () => {
  const data = doc(opening);
  for (const value of [800, 1200]) assert.ok(review(data, add(movement('closing', value))));
  for (const value of [800.01, 1199.99]) assert.equal(review(data, add(movement('closing', value))), null);
  assert.ok(review(doc(opening, movement('withdraw', 1000)), add(movement('closing', 10))));
  const change = add(movement('withdraw', 10000));
  const warning = review(doc(opening, movement('closing', 0)), change);
  assert.match(warning.warnings[0], /9\.000,00/);
});
test('Confirmação cobre edições, exclusões e alterações retroativas nos fechamentos posteriores', () => {
  const data = doc(opening, close, movement('closing', 1120, 1));
  for (const change of [
    { kind: 'edit', before: close, entry: { ...close, value: 1110 } },
    { kind: 'delete', before: close },
  ]) {
    const { warnings, token } = review(data, change);
    assert.equal(warnings.length, 2);
    assert.throws(() => save(data, change), FinanceConflict);
    assert.ok(save(data, { ...change, confirmation: token }).entries);
  }
  const later = doc(opening, movement('closing', 1050, 2));
  const change = add(movement('deposit', 100, 1));
  const { token, warnings } = review(later, change);
  assert.match(warnings[0], /03\/2026/);
  assert.throws(
    () => save(doc(...later.entries, movement('deposit', 10)), { ...change, confirmation: token }),
    FinanceConflict,
  );
  assert.ok(
    save(doc(...later.entries, movement('deposit', 10, 0, 'Outro')), { ...change, confirmation: token })
      .entries,
  );
  assert.equal(review(data, { kind: 'edit', before: close, entry: { ...close, desc: 'Extrato' } }), null);
});

test('Um novo investimento em mês fechado exige confirmação para reabrir a carteira', () => {
  const data = doc(opening, close);
  const change = add(movement('deposit', 50, 0, 'Tesouro'));
  const { warnings, token } = review(data, change);
  assert.match(warnings[0], /parcial.*Tesouro/);
  assert.throws(() => save(data, change), FinanceConflict);
  assert.deepEqual(portfolio(save(data, { ...change, confirmation: token }).entries).get(jan).missing, [
    'Tesouro',
  ]);
});
test('Ano com início sem posição considera a primeira aplicação após uma liquidação anterior', () => {
  const rows = portfolioTimeline(
    [
      { ...opening, year: 2025, month: 11 },
      { ...close, year: 2025, month: 11, value: 0 },
      movement('deposit', 1000, 2),
      movement('closing', 1050, 2),
    ],
    jan + 2,
  );
  near(annualRate(rows, 2026, 2), 10);
});
