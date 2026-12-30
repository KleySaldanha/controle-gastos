import { doc, onSnapshot, runTransaction, type DocumentData } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import type { FinanceDocument } from '@/types/domain';
import { DEFAULT_CATEGORIES, INCOME_CATEGORIES } from './constants';
import { applyChange, type FinanceChange } from './finance-changes';

function normalize(raw: DocumentData = {}): FinanceDocument {
  return {
    entries: raw.entries ?? [],
    salaryPending: raw.salaryPending ?? {},
    salary: raw.salary ?? {},
    ...(raw.categories !== undefined ? { categories: raw.categories } : {}),
    ...(raw.incomes !== undefined ? { incomes: raw.incomes } : {}),
    ...(raw.incomeCategories !== undefined
      ? { incomeCategories: raw.incomeCategories.filter((name: string) => name !== 'Salário') }
      : {}),
  };
}

export function watchFinance(uid: string, receive: (data: FinanceDocument) => void, fail: () => void) {
  return onSnapshot(doc(db, 'data', uid), (snapshot) => receive(normalize(snapshot.data())), fail);
}

export function saveFinance(uid: string, change: FinanceChange) {
  const ref = doc(db, 'data', uid);
  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    const patch = applyChange(normalize(snapshot.data()), change, DEFAULT_CATEGORIES, INCOME_CATEGORIES);
    transaction.set(ref, patch, { mergeFields: Object.keys(patch) });
  });
}
