import type { Category, Entry, FinanceDocument } from '@/types/domain';

export type FinanceChange =
  | { kind: 'add'; entry: Entry }
  | { kind: 'edit'; before: Entry; entry: Entry }
  | { kind: 'delete'; before: Entry }
  | { kind: 'salary'; year: number; months: number[]; before: Record<string, number>; value: number }
  | { kind: 'categories'; before: Category[]; categories: Category[];
      rename?: { catId: string; from: string; to: string } };

export class FinanceConflict extends Error {
  constructor() {
    super('Outra aba alterou estes dados. Nada foi salvo. Confira a versão atual antes de tentar novamente.');
  }
}

function linked(entry: Entry, categories: Category[]) {
  return categories.some(c => c.id === entry.catId && c.subcats.includes(entry.subcat));
}

function sameCategories(a: Category[], b: Category[]) {
  return a.length === b.length && a.every((c, i) => {
    const other = b[i];
    return c.id === other.id && c.name === other.name && c.color === other.color &&
      c.bg === other.bg && c.isExpense === other.isExpense &&
      c.subcats.length === other.subcats.length && c.subcats.every((s, j) => s === other.subcats[j]);
  });
}

const fields = ['year', 'month', 'catId', 'subcat', 'desc', 'value'] as const;

// Reaplica apenas a intenção do formulário. O Firestore pode repetir esta função.
export function applyChange(current: FinanceDocument, change: FinanceChange, defaults: Category[]): Partial<FinanceDocument> {
  const categories = current.categories ?? defaults;
  const entries = current.entries;
  switch (change.kind) {
    case 'salary': {
      const values = { ...current.salary[change.year] };
      for (const month of change.months) {
        if (values[month] !== change.before[month] && values[month] !== change.value) throw new FinanceConflict();
        values[month] = change.value;
      }
      return { salary: { ...current.salary, [change.year]: values } };
    }
    case 'categories': {
      if (!sameCategories(categories, change.before)) throw new FinanceConflict();
      const rename = change.rename;
      const updated = entries.map(entry => {
        const next = rename && entry.catId === rename.catId && entry.subcat === rename.from
          ? { ...entry, subcat: rename.to } : entry;
        if (linked(entry, categories) && !linked(next, change.categories)) throw new FinanceConflict();
        return next;
      });
      return { categories: change.categories, ...(rename ? { entries: updated } : {}) };
    }
    case 'add': {
      if (entries.some(e => e.id === change.entry.id) || !linked(change.entry, categories)) throw new FinanceConflict();
      return { entries: [...entries, change.entry] };
    }
    case 'edit':
    case 'delete': {
      const before = change.before;
      const matches = entries.filter(e => e.id === before.id);
      if (matches.length !== 1) throw new FinanceConflict();
      const latest = matches[0];
      if (change.kind === 'delete') {
        if (fields.some(key => before[key] !== latest[key])) throw new FinanceConflict();
        return { entries: entries.filter(e => e.id !== before.id) };
      }
      const merged = { ...latest };
      // Categoria e subcategoria formam uma única referência.
      for (const key of fields) {
        const next = change.entry[key];
        if (next === before[key]) continue;
        if (latest[key] !== before[key] && latest[key] !== next) throw new FinanceConflict();
        Object.assign(merged, { [key]: next });
      }
      if ((before.catId !== latest.catId || before.subcat !== latest.subcat) &&
          (before.catId !== change.entry.catId || before.subcat !== change.entry.subcat) &&
          (latest.catId !== change.entry.catId || latest.subcat !== change.entry.subcat)) throw new FinanceConflict();
      if (!linked(merged, categories)) throw new FinanceConflict();
      return { entries: entries.map(e => e.id === before.id ? merged : e) };
    }
  }
}
