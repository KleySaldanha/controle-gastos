import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/client';
import type { FinanceDocument } from '@/types/domain';

export async function loadFinance(uid: string): Promise<FinanceDocument> {
  const snapshot = await getDoc(doc(db, 'data', uid));
  if (!snapshot.exists()) return { entries: [], salary: {} };
  const raw = snapshot.data() as Partial<FinanceDocument>;
  return { entries: raw.entries ?? [], salary: raw.salary ?? {}, ...(raw.categories ? { categories: raw.categories } : {}) };
}

export async function saveFinance(uid: string, data: FinanceDocument) {
  await setDoc(doc(db, 'data', uid), data, { mergeFields: Object.keys(data) });
  return data;
}
