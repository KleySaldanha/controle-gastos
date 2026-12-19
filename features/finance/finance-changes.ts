import type { Category, Entry, FinanceDocument } from '@/types/domain';

export type FinanceChange =
  | { kind: 'add'; entry: Entry }
  | { kind: 'edit'; before: Entry; entry: Entry }
  | { kind: 'delete'; before: Entry }
  | { kind: 'salary'; year: number; months: number[]; before: Record<string, number>; value: number }
  | {
      kind: 'categories';
      before: Category[];
      categories: Category[];
      rename?: { catId: string; from: string; to: string };
    };

export class FinanceConflict extends Error {
  constructor() {
    super('Outra aba alterou estes dados. Nada foi salvo. Confira a versão atual antes de tentar novamente.');
  }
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

const fields = ['year', 'month', 'catId', 'subcat', 'desc', 'value', 'movement', 'asset'] as const;

// Reaplica apenas a intenção do formulário. O Firestore pode repetir esta função.
export function applyChange(
  current: FinanceDocument,
  change: FinanceChange,
  defaults: Category[],
): Partial<FinanceDocument> {
  const categories = current.categories ?? defaults;
  const entries = current.entries;
  switch (change.kind) {
    case 'salary': {
      const values = { ...current.salary[change.year] };
      for (const month of change.months) {
        if (values[month] !== change.before[month] && values[month] !== change.value)
          throw new FinanceConflict();
        values[month] = change.value;
      }
      return { salary: { ...current.salary, [change.year]: values } };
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
    case 'add': {
      if (entries.some((e) => e.id === change.entry.id) || !linked(change.entry, categories))
        throw new FinanceConflict();
      return checked([...entries, change.entry]);
    }
    case 'edit':
    case 'delete': {
      const before = change.before;
      const matches = entries.filter((e) => e.id === before.id);
      if (matches.length !== 1) throw new FinanceConflict();
      const latest = matches[0];
      if (change.kind === 'delete') {
        if (fields.some((key) => before[key] !== latest[key])) throw new FinanceConflict();
        return checked(entries.filter((e) => e.id !== before.id));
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
      if (!linked(merged, categories)) throw new FinanceConflict();
      return checked(entries.map((e) => (e.id === before.id ? merged : e)));
    }
  }
}

export class InvestmentError extends Error {}

export function assetKey(name: string) {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
}

// Valores em centavos. A abertura precede os fluxos e o fechamento inclui todos eles.
export function portfolio(entries: Entry[], filter = '') {
  type Month = {
    closed: boolean;
    opening: number;
    deposit: number;
    withdraw: number;
    gain: number;
    balance: number;
  };
  const months = new Map<number, Month>();
  const assets = new Map<string, Map<number, Entry[]>>();
  for (const e of entries) {
    if (!e.movement) continue;
    const key = assetKey(e.asset ?? '');
    if (!key) throw new InvestmentError('Informe o nome do investimento.');
    if (filter && key !== assetKey(filter)) continue;
    const period = e.year * 12 + e.month;
    const book = assets.get(key) ?? new Map<number, Entry[]>();
    assets.set(key, book);
    book.set(period, [...(book.get(period) ?? []), e]);
  }
  const periods = [...new Set([...assets.values()].flatMap((book) => [...book.keys()]))].sort(
    (a, b) => a - b,
  );
  const balances = new Map<Map<number, Entry[]>, number>();
  let total = 0;
  for (const period of periods) {
    const row = { closed: false, opening: 0, deposit: 0, withdraw: 0, gain: 0, balance: 0 };
    for (const book of assets.values()) {
      const events = book.get(period);
      if (!events) continue;
      let closing: number | undefined,
        opening = false;
      let net = 0;
      let deposited = false;
      for (const e of events) {
        const amount = Math.round(e.value * 100);
        if (!Number.isSafeInteger(amount) || amount < 0 || (!amount && e.movement !== 'closing'))
          throw new InvestmentError('Confira o valor informado.');
        switch (e.movement) {
          case 'opening':
            if (opening || period !== Math.min(...book.keys()))
              throw new InvestmentError(
                'Use apenas um saldo inicial por investimento, no primeiro mês. Para atualizar, informe o saldo final.',
              );
            opening = true;
            row.opening += amount;
            net += amount;
            break;
          case 'deposit':
            deposited = true;
            row.deposit += amount;
            net += amount;
            break;
          case 'withdraw':
            row.withdraw += amount;
            net -= amount;
            break;
          case 'closing':
            if (closing !== undefined)
              throw new InvestmentError(
                'Já existe um saldo final para este investimento neste mês. Edite o fechamento no histórico.',
              );
            row.closed = true;
            closing = amount;
            break;
        }
      }
      if (!balances.has(book) && !opening && !deposited)
        throw new InvestmentError('Comece pelo saldo inicial ou pela primeira aplicação deste investimento.');
      const previous = balances.get(book) ?? 0;
      const expected = previous + net;
      if (expected < 0 && closing === undefined)
        throw new InvestmentError(
          'Resgate acima do saldo conhecido. Confira o histórico ou informe primeiro o saldo final do mês.',
        );
      const balance = closing ?? expected;
      balances.set(book, balance);
      row.gain += balance - expected;
      total += balance - previous;
    }
    months.set(period, { ...row, balance: total });
  }
  return months;
}
function checked(entries: Entry[]) {
  portfolio(entries);
  return { entries };
}
