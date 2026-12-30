import type { Category, Entry, FinanceDocument, Income } from '@/types/domain';

export type FinanceChange = { confirmation?: string } & (
  | { kind: 'income-add'; items: Income[] }
  | { kind: 'income-edit'; before: Income; income: Income }
  | { kind: 'income-delete'; before: Income }
  | { kind: 'income-categories'; before: string[]; categories: string[] }
  | { kind: 'add'; entry: Entry }
  | { kind: 'add-series'; entry: Entry; step: number; ids: number[] }
  | { kind: 'edit'; before: Entry; entry: Entry }
  | { kind: 'delete'; before: Entry }
  | { kind: 'salary-delete'; pending?: boolean; year: number; month: number; before: number }
  | {
      kind: 'salary';
      pending?: boolean;
      beforePending?: Record<string, boolean>;
      year: number;
      months: number[];
      before: Record<string, number>;
      value: number;
    }
  | {
      kind: 'categories';
      before: Category[];
      categories: Category[];
      rename?: { catId: string; from: string; to: string };
    }
);

export class FinanceConflict extends Error {
  constructor() {
    super('Outra aba alterou estes dados. Nada foi salvo. Confira a versão atual antes de tentar novamente.');
  }
}

export class IncomeError extends Error {}

const incomeFields = ['category', 'source', 'desc', 'year', 'month', 'value', 'received', 'series'] as const;

function incomeKey(name: string) {
  return name.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
}

function checkIncome(item: Income, categories: readonly string[]) {
  if (
    typeof item.id !== 'string' ||
    !item.id.trim() ||
    (item.series !== undefined && (typeof item.series !== 'string' || !item.series.trim()))
  ) {
    throw new IncomeError('Identificador de recebimento inválido.');
  }
  if (
    typeof item.source !== 'string' ||
    !item.source.trim() ||
    typeof item.desc !== 'string' ||
    typeof item.received !== 'boolean'
  ) {
    throw new IncomeError('Confira a origem e os dados do recebimento.');
  }
  if (
    !Number.isInteger(item.year) ||
    item.year < 1 ||
    item.year > 9999 ||
    !Number.isInteger(item.month) ||
    item.month < 0 ||
    item.month > 11
  ) {
    throw new IncomeError('Confira o ano e o mês do recebimento.');
  }
  const cents = Math.round(item.value * 100);
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents / 100 !== item.value) {
    throw new IncomeError('Informe um valor positivo com até duas casas decimais.');
  }
  if (!categories.includes(item.category)) throw new FinanceConflict();
  // O Firestore não aceita valores undefined, inclusive no campo opcional de série.
  const { id, category, source, desc, year, month, value, received, series } = item;
  return { id, category, source, desc, year, month, value, received, ...(series ? { series } : {}) };
}

function checkIncomeList(incomes: Income[], current: FinanceDocument) {
  const salaries = new Set<string>();
  const original = new Map((current.incomes ?? []).map((i) => [i.id, i]));
  const moved = (i: Income) => {
    const old = original.get(i.id);
    return old?.category !== i.category || old.year !== i.year || old.month !== i.month;
  };
  for (const item of incomes) {
    if (item.category === 'Salário' && !moved(item)) salaries.add(item.year + '-' + item.month);
  }
  for (const item of incomes) {
    if (item.category !== 'Salário' || !moved(item)) continue;
    const key = item.year + '-' + item.month;
    if (current.salary[item.year]?.[item.month] > 0 || salaries.has(key))
      throw new IncomeError('Já existe salário neste mês. Edite o existente ou selecione Outro salário.');
    salaries.add(key);
  }
  const ids = new Set<string>();
  const series = new Map<string, Set<number>>();
  for (const item of incomes) {
    if (ids.has(item.id)) throw new FinanceConflict();
    ids.add(item.id);
    if (!item.series) continue;
    const periods = series.get(item.series) ?? new Set<number>();
    const key = item.year * 12 + item.month;
    if (periods.has(key)) throw new IncomeError('Esta série já tem um recebimento nesse mês.');
    periods.add(key);
    if (periods.size > 120) throw new IncomeError('Use até 120 recebimentos por série.');
    series.set(item.series, periods);
  }
  return { incomes };
}

function changeIncomeCategories(
  current: FinanceDocument,
  change: Extract<FinanceChange, { kind: 'income-categories' }>,
  defaults: readonly string[],
): Partial<FinanceDocument> {
  const extras = current.incomeCategories ?? [];
  const { before, categories } = change;
  if (extras.length !== before.length || extras.some((name, i) => name !== before[i])) {
    throw new FinanceConflict();
  }
  const names = new Set(defaults.map(incomeKey));
  for (const name of categories) {
    if (typeof name !== 'string' || !name.trim() || name !== name.trim()) {
      throw new IncomeError('Informe o nome da categoria de recebimento.');
    }
    const key = incomeKey(name);
    if (names.has(key)) throw new IncomeError('Já existe uma categoria de recebimento com esse nome.');
    names.add(key);
  }
  const incomes = current.incomes ?? [];
  const patch: Partial<FinanceDocument> = { incomeCategories: categories };
  // A renomeação é posicional. Adicionar ou excluir nunca desloca referências pelo índice.
  if (categories.length === extras.length) {
    const renamed = new Map(extras.map((name, i) => [name, categories[i]]));
    const updated = incomes.map((item) => {
      const category = renamed.get(item.category);
      return category && item.category !== category ? { ...item, category } : item;
    });
    if (updated.some((item, i) => item !== incomes[i])) patch.incomes = updated;
  } else if (incomes.some((item) => extras.includes(item.category) && !categories.includes(item.category))) {
    throw new IncomeError('Não é possível excluir uma categoria com recebimentos vinculados.');
  }
  return patch;
}

function linked(entry: Entry, categories: Category[]) {
  return categories.some((c) => c.id === entry.catId && c.subcats.includes(entry.subcat));
}

function sameCategories(a: Category[], b: Category[]) {
  return (
    a.length === b.length &&
    a.every((c, i) => {
      const other = b[i];
      return (
        c.id === other.id &&
        c.name === other.name &&
        c.color === other.color &&
        c.bg === other.bg &&
        c.isExpense === other.isExpense &&
        c.defaultDeposit === other.defaultDeposit &&
        c.subcats.length === other.subcats.length &&
        c.subcats.every((s, j) => s === other.subcats[j])
      );
    })
  );
}

const fields = ['year', 'month', 'catId', 'subcat', 'desc', 'value', 'movement', 'asset', 'pending'] as const;

// Reaplica apenas a intenção do formulário. O Firestore pode repetir esta função.
function prepareChange(
  current: FinanceDocument,
  change: FinanceChange,
  defaults: Category[],
  incomeDefaults: readonly string[] = [],
): Partial<FinanceDocument> {
  const categories = current.categories ?? defaults;
  const entries = current.entries;
  switch (change.kind) {
    case 'income-categories':
      return changeIncomeCategories(current, change, incomeDefaults);
    case 'income-add': {
      if (!change.items.length || change.items.length > 120) {
        throw new IncomeError('Escolha entre 1 e 120 ocorrências.');
      }
      const validCategories = [...incomeDefaults, ...(current.incomeCategories ?? [])];
      const batch = change.items.map((item) => checkIncome(item, validCategories));
      return checkIncomeList([...(current.incomes ?? []), ...batch], current);
    }
    case 'income-edit':
    case 'income-delete': {
      const incomes = current.incomes ?? [];
      const { before } = change;
      const matches = incomes.filter((item) => item.id === before.id);
      if (matches.length !== 1 || incomeFields.some((key) => matches[0][key] !== before[key])) {
        throw new FinanceConflict();
      }
      if (change.kind === 'income-delete')
        return { incomes: incomes.filter((item) => item.id !== before.id) };
      if (change.income.id !== before.id || change.income.series !== before.series)
        throw new FinanceConflict();
      const next = checkIncome(change.income, [...incomeDefaults, ...(current.incomeCategories ?? [])]);
      return checkIncomeList(
        incomes.map((item) => (item.id === before.id ? next : item)),
        current,
      );
    }
    case 'salary-delete': {
      const { year, month, before } = change;
      if (
        current.salary[year]?.[month] !== before ||
        !!current.salaryPending?.[year]?.[month] !== !!change.pending
      )
        throw new FinanceConflict();
      const values = { ...current.salary[year] };
      delete values[month];
      const salary: FinanceDocument['salary'] = { ...current.salary, [year]: values };
      if (!Object.keys(values).length) delete salary[year];
      if (!change.pending) return { salary };
      const pending = { ...current.salaryPending?.[year] };
      delete pending[month];
      return { salary, salaryPending: { ...current.salaryPending, [year]: pending } };
    }
    case 'salary': {
      const values = { ...current.salary[change.year] };
      const pending = { ...current.salaryPending?.[change.year] };
      for (const month of change.months) {
        if (
          !values[month] &&
          current.incomes?.some(
            (i) => i.category === 'Salário' && i.year === change.year && i.month === month,
          )
        )
          throw new IncomeError(
            'Já existe salário em Recebimentos nesse período. Edite o lançamento na lista.',
          );
        if (!!pending[month] !== !!change.beforePending?.[month]) throw new FinanceConflict();
        if (change.pending && change.value > 0) pending[month] = true;
        else delete pending[month];
        if (values[month] !== change.before[month] && values[month] !== change.value)
          throw new FinanceConflict();
        values[month] = change.value;
      }
      return {
        salary: { ...current.salary, [change.year]: values },
        ...(change.pending || current.salaryPending?.[change.year]
          ? { salaryPending: { ...current.salaryPending, [change.year]: pending } }
          : {}),
      };
    }
    case 'categories': {
      if (!sameCategories(categories, change.before)) throw new FinanceConflict();
      const rename = change.rename;
      const updated = entries.map((entry) => {
        const next =
          rename && entry.catId === rename.catId && entry.subcat === rename.from
            ? { ...entry, subcat: rename.to }
            : entry;
        if (linked(entry, categories) && !linked(next, change.categories)) throw new FinanceConflict();
        return next;
      });
      return { categories: change.categories, ...(rename ? { entries: updated } : {}) };
    }
    case 'add-series': {
      const { entry, ids, step } = change;
      const taken = new Set(entries.map((e) => e.id));
      if (
        !entry.series ||
        !linked(entry, categories) ||
        ![1, 12].includes(step) ||
        ids.length < 2 ||
        ids.length > 120 ||
        ids[0] !== entry.id ||
        !Number.isInteger(entry.month) ||
        entry.month < 0 ||
        entry.month > 11 ||
        !Number.isInteger(entry.year) ||
        entry.year < 1 ||
        !Number.isSafeInteger(Math.round(entry.value * 100) * ids.length) ||
        Math.round(entry.value * 100) <= 0 ||
        entry.movement === 'opening' ||
        entry.movement === 'closing' ||
        entries.some((e) => e.series === entry.series)
      )
        throw new FinanceConflict();
      const batch = ids.map((id, i) => {
        const key = entry.year * 12 + entry.month + i * step;
        if (taken.has(id) || !Number.isSafeInteger(id) || key >= 120000) throw new FinanceConflict();
        taken.add(id);
        return {
          ...entry,
          id,
          year: Math.floor(key / 12),
          month: key % 12,
          pending: i > 0 || !!entry.pending,
        };
      });
      return changedEntries([...entries, ...batch]);
    }
    case 'add': {
      if (entries.some((e) => e.id === change.entry.id) || !linked(change.entry, categories))
        throw new FinanceConflict();
      return changedEntries([...entries, change.entry]);
    }
    case 'edit':
    case 'delete': {
      const before = change.before;
      const matches = entries.filter((e) => e.id === before.id);
      if (matches.length !== 1) throw new FinanceConflict();
      const latest = matches[0];
      if (change.kind === 'delete') {
        if (fields.some((key) => before[key] !== latest[key])) throw new FinanceConflict();
        return changedEntries(entries.filter((e) => e.id !== before.id));
      }
      if (
        (before.movement || latest.movement || change.entry.movement) &&
        fields.some((k) => latest[k] !== before[k])
      )
        throw new FinanceConflict();
      const merged = { ...latest };
      // Categoria e subcategoria formam uma única referência.
      for (const key of fields) {
        const next = change.entry[key];
        if (next === before[key]) continue;
        if (latest[key] !== before[key] && latest[key] !== next) throw new FinanceConflict();
        Object.assign(merged, { [key]: next });
      }
      if (
        (before.catId !== latest.catId || before.subcat !== latest.subcat) &&
        (before.catId !== change.entry.catId || before.subcat !== change.entry.subcat) &&
        (latest.catId !== change.entry.catId || latest.subcat !== change.entry.subcat)
      )
        throw new FinanceConflict();
      if (
        merged.series &&
        entries.some(
          (e) =>
            e.id !== merged.id &&
            e.series === merged.series &&
            e.year === merged.year &&
            e.month === merged.month,
        )
      )
        throw new IncomeError('Já existe uma ocorrência desta série no mês escolhido.');
      if (!linked(merged, categories)) throw new FinanceConflict();
      return changedEntries(entries.map((e) => (e.id === before.id ? merged : e)));
    }
  }
}

export class InvestmentError extends Error {}

export function assetKey(name: string) {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
}

export type PortfolioMonth = {
  closed: boolean;
  opening: number;
  deposit: number;
  withdraw: number;
  gain: number;
  balance: number;
  capital: number;
  cumulativeGain: number;
  closedCount: number;
  assetCount: number;
  holdings: { key: string; name: string; balance: number }[];
  missing: string[];
  from: number;
  rate: number | null;
};
type Statement = {
  name: string;
  period: number;
  from: number;
  previous: number;
  opening: number;
  deposit: number;
  withdraw: number;
  expected: number;
  balance: number;
  gain: number;
};
type Statements = Map<string, Statement>;

function movements(events: Entry[], started: boolean) {
  let opening = 0,
    deposit = 0,
    withdraw = 0,
    closing: number | undefined;
  for (const e of events) {
    const amount = Math.round(e.value * 100);
    if (!Number.isSafeInteger(amount) || amount < 0 || (!amount && e.movement !== 'closing'))
      throw new InvestmentError('Confira o valor informado.');
    switch (e.movement) {
      case 'opening':
        if (opening || started)
          throw new InvestmentError(
            'Use apenas um saldo inicial por investimento, no primeiro mês. Para atualizar, informe o saldo final.',
          );
        opening = amount;
        break;
      case 'deposit':
        deposit += amount;
        break;
      case 'withdraw':
        withdraw += amount;
        break;
      case 'closing':
        if (closing !== undefined)
          throw new InvestmentError(
            'Já existe um saldo final para este investimento neste mês. Edite o fechamento no histórico.',
          );
        closing = amount;
        break;
    }
  }
  if (!started && !opening && !deposit)
    throw new InvestmentError('Comece pelo saldo inicial ou pela primeira aplicação deste investimento.');
  return { opening, deposit, withdraw, closing };
}

// Valores em centavos. A abertura precede os fluxos e o fechamento inclui todos eles.
function calculate(entries: Entry[], filter: string, through?: number, statements?: Statements) {
  const months = new Map<number, PortfolioMonth>();
  const periods = new Map<number, Map<string, Entry[]>>();
  const names = new Map<string, string>();
  const selected = assetKey(filter);
  for (const e of entries) {
    if (!e.movement || e.pending) continue;
    const key = assetKey(e.asset ?? '');
    if (!key) throw new InvestmentError('Informe o nome do investimento.');
    if (selected && key !== selected) continue;
    const period = e.year * 12 + e.month;
    if (through !== undefined && period > through) continue;
    names.set(key, e.asset!.trim());
    const book = periods.get(period) ?? new Map<string, Entry[]>();
    const events = book.get(key) ?? [];
    events.push(e);
    book.set(key, events);
    periods.set(period, book);
  }
  const first = Math.min(...periods.keys());
  if (through !== undefined) {
    for (let p = first; p <= through; p++) if (!periods.has(p)) periods.set(p, new Map());
  }
  const positions = new Map<string, { balance: number; from: number }>();
  const started = new Set<string>();
  let capital = 0,
    total = 0;
  for (const period of [...periods.keys()].sort((a, b) => a - b)) {
    const book = periods.get(period)!;
    const row: PortfolioMonth = {
      closed: false,
      opening: 0,
      deposit: 0,
      withdraw: 0,
      gain: 0,
      balance: 0,
      capital: 0,
      cumulativeGain: 0,
      closedCount: 0,
      assetCount: 0,
      holdings: [],
      missing: [],
      from: period,
      rate: null,
    };
    const beginning = total;
    for (const [key, events] of book) {
      const position = positions.get(key);
      const previous = position?.balance ?? 0;
      const { opening, deposit, withdraw, closing } = movements(events, started.has(key));
      started.add(key);
      const expected = previous + opening + deposit - withdraw;
      if (expected < 0 && closing === undefined)
        throw new InvestmentError(
          'Resgate acima do saldo conhecido. Confira o histórico ou informe primeiro o saldo final do mês.',
        );
      const balance = closing ?? expected;
      const gain = balance - expected;
      const from = position?.from ?? period;
      positions.set(key, { balance, from: closing === undefined ? from : period + 1 });
      if (closing === 0) positions.delete(key);
      if (closing !== undefined) {
        row.closedCount++;
        row.from = Math.min(row.from, from);
        statements?.set(JSON.stringify([period, key]), {
          name: names.get(key)!,
          period,
          from,
          previous,
          opening,
          deposit,
          withdraw,
          expected,
          balance,
          gain,
        });
      }
      row.opening += opening;
      row.deposit += deposit;
      row.withdraw += withdraw;
      row.gain += gain;
      total += balance - previous;
    }
    for (const [key, pos] of positions) {
      // Um ativo zerado por fechamento não requer novos extratos até voltar a ter movimento.
      if (period === through && pos.balance > 0)
        row.holdings.push({ key, name: names.get(key)!, balance: pos.balance });
      if (pos.from <= period) row.missing.push(names.get(key)!);
    }
    row.closed = row.closedCount > 0;
    row.assetCount = row.closedCount + row.missing.length;
    capital += row.opening + row.deposit - row.withdraw;
    row.balance = total;
    row.capital = capital;
    row.cumulativeGain = total - capital;
    // Dietz modificado: sem datas diárias, assume fluxos no meio do mês.
    const base = beginning + row.opening + (row.deposit - row.withdraw) / 2;
    if (row.closed && !row.missing.length && row.from === period && base > 0)
      row.rate = (row.gain / base) * 100;
    months.set(period, row);
  }
  return months;
}

export function portfolio(entries: Entry[], filter = '') {
  return calculate(entries, filter);
}

export function portfolioTimeline(entries: Entry[], through: number, filter = '') {
  return calculate(entries, filter, through);
}

// Compõe apenas meses efetivamente cobertos, sem extrapolação para os meses futuros.
export function annualRate(months: Map<number, PortfolioMonth>, year: number, throughMonth = 11) {
  const start = Math.max(year * 12, Math.min(...months.keys()));
  let factor: number | null = null;
  for (let p = start; p <= year * 12 + throughMonth; p++) {
    const row = months.get(p);
    if (row?.assetCount === 0 && factor === null) continue;
    const rate = row?.rate;
    if (rate == null) return null;
    factor = (factor ?? 1) * (1 + rate / 100);
  }
  return factor === null ? null : (factor - 1) * 100;
}
function changedEntries(entries: Entry[]) {
  return { entries };
}

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const amount = (cents: number) => money.format(cents / 100);
function reviewEntries(before: Entry[], after: Entry[]) {
  const oldBook: Statements = new Map(),
    newBook: Statements = new Map();
  const upcoming = calculate(after, '', undefined, newBook);
  const past = calculate(before, '', undefined, oldBook);
  const warnings: string[] = [];
  const impacts: Array<[string, Statement | undefined, Statement | undefined]> = [];
  for (const key of new Set([...oldBook.keys(), ...newBook.keys()])) {
    const old = oldBook.get(key),
      next = newBook.get(key);
    if (JSON.stringify(old) === JSON.stringify(next)) continue;
    const row = next ?? old!;
    const prefix =
      row.name +
      ' · ' +
      String((row.period % 12) + 1).padStart(2, '0') +
      '/' +
      Math.floor(row.period / 12) +
      '. ';
    const messages: string[] = [];
    if (old && next) {
      messages.push(
        'Saldo final de ' +
          amount(old.balance) +
          ' para ' +
          amount(next.balance) +
          '. Rendimento de ' +
          amount(old.gain) +
          ' para ' +
          amount(next.gain) +
          '.',
      );
    } else if (old) {
      messages.push(
        'O fechamento de ' +
          amount(old.balance) +
          ' será removido, com rendimento anterior de ' +
          amount(old.gain) +
          '.',
      );
    }
    if (next) {
      if (next.expected < 0)
        messages.push('O resgate supera o saldo conhecido em ' + amount(-next.expected) + '.');
      // Limiar de revisão, sem limitar ganhos ou perdas reais.
      if (next.expected < 0 || (next.gain !== 0 && Math.abs(next.gain) * 5 >= next.expected)) {
        messages.push(
          'Saldo esperado de ' +
            amount(next.expected) +
            ', informado de ' +
            amount(next.balance) +
            ' e rendimento de ' +
            amount(next.gain) +
            '.',
        );
      }
    }
    if (messages.length) {
      warnings.push(prefix + messages.join(' '));
      impacts.push([key, old, next]);
    }
  }
  // Uma nova posição pode reabrir um mês inteiro sem alterar o extrato de outro ativo.
  const reopened = [];
  for (const [period, row] of past) {
    const next = upcoming.get(period);
    if (row.closed && !row.missing.length && next?.missing.length && next.closedCount === row.closedCount) {
      warnings.push(
        String((period % 12) + 1).padStart(2, '0') +
          '/' +
          Math.floor(period / 12) +
          ' passará de completo a parcial. Falta atualizar ' +
          next.missing.join(', ') +
          '.',
      );
      reopened.push([period, next.missing, row.balance, next.balance]);
    }
  }
  return warnings.length ? { warnings, token: JSON.stringify([impacts, reopened]) } : null;
}

export function investmentReview(current: FinanceDocument, change: FinanceChange, defaults: Category[]) {
  const patch = prepareChange(current, change, defaults);
  return patch.entries && change.kind !== 'categories' ? reviewEntries(current.entries, patch.entries) : null;
}

// Recalcula os efeitos na leitura mais recente, inclusive nas repetições da transação.
export function applyChange(
  current: FinanceDocument,
  change: FinanceChange,
  defaults: Category[],
  incomeDefaults: readonly string[] = [],
): Partial<FinanceDocument> {
  const patch = prepareChange(current, change, defaults, incomeDefaults);
  if (patch.entries && change.kind !== 'categories') {
    const review = reviewEntries(current.entries, patch.entries);
    if (change.confirmation !== review?.token) throw new FinanceConflict();
  }
  return patch;
}
