export type UserProfile = { name: string; email: string; role?: 'admin' | 'user'; active?: boolean; createdAt?: string };
export type Category = { id: string; name: string; color: string; bg: string; isExpense: boolean; defaultDeposit?: boolean; subcats: string[] };
export type Movement = 'opening' | 'deposit' | 'withdraw' | 'closing';
export type Entry = { movement?: Movement | ''; asset?: string; id: number; year: number; month: number; catId: string; subcat: string; desc: string; value: number };
export type FinanceDocument = { entries: Entry[]; salary: Record<string, Record<string, number>>; categories?: Category[] };
