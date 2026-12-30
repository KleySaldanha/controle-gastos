export type UserProfile = { name: string; email: string; role?: 'admin' | 'user'; active?: boolean; createdAt?: string };
export type Category = { id: string; name: string; color: string; bg: string; isExpense: boolean; defaultDeposit?: boolean; subcats: string[] };
export type Movement = 'opening' | 'deposit' | 'withdraw' | 'closing';
export type Entry = {
  pending?: boolean;
  series?: string; movement?: Movement | ''; asset?: string; id: number; year: number; month: number; catId: string; subcat: string; desc: string; value: number };
export type Income = {
  id: string;
  category: string;
  source: string;
  desc: string;
  year: number;
  month: number;
  value: number;
  received: boolean;
  series?: string;
};

export type FinanceDocument = {
  entries: Entry[];
  salaryPending?: Record<string, Record<string, boolean>>;
  salary: Record<string, Record<string, number>>;
  categories?: Category[];
  incomes?: Income[];
  incomeCategories?: string[];
};
