'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { FinanceCharts } from '@/features/charts/finance-charts';
import { AnnualTable } from '@/features/annual/annual-table';
import { useAuth } from '@/features/auth/auth-provider';
import { DEFAULT_CATEGORIES, MONTHS } from '@/features/finance/constants';
import { categoryTotal, currency, expenseTotal, filteredEntries, percentage, salaryAt } from '@/features/finance/calculations';
import { loadFinance, saveFinance } from '@/features/finance/finance-repository';
import type { Entry, FinanceDocument } from '@/types/domain';

type EntryDraft = { id?: number; catId: string; subcat: string; desc: string; value: string; month: string };

export function DashboardClient() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, profile, loading, logout } = useAuth();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(-1);
  const [draft, setDraft] = useState<EntryDraft | null>(null);
  const [salaryOpen, setSalaryOpen] = useState(false);
  const [salaryValue, setSalaryValue] = useState('');
  const [salaryScope, setSalaryScope] = useState<'month' | 'year'>('month');
  const [view, setView] = useState<'dashboard' | 'annual' | 'charts'>('dashboard');

  const finance = useQuery({ queryKey: ['finance', user?.uid], queryFn: () => loadFinance(user!.uid), enabled: Boolean(user) });
  const persist = useMutation({
    mutationFn: (next: FinanceDocument) => saveFinance(user!.uid, next),
    onSuccess: (next) => queryClient.setQueryData(['finance', user?.uid], next),
  });

  useEffect(() => { if (!loading && !user) router.replace('/login'); }, [loading, router, user]);
  useEffect(() => { if (profile?.active === false) void logout().then(() => router.replace('/login')); }, [logout, profile?.active, router]);

  const data = finance.data ?? { entries: [], salary: {} };
  const categories = data.categories ?? DEFAULT_CATEGORIES;
  const entries = useMemo(() => filteredEntries(data.entries, year, month), [data.entries, month, year]);
  const salary = salaryAt(data.salary, year, month);
  const expenses = expenseTotal(entries, categories);
  const liquid = salary - expenses;
  const years = Array.from(new Set([now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1, ...data.entries.map((entry) => entry.year)])).sort((a, b) => a - b);

  if (user && finance.isError) return <main role="alert">Falha ao carregar os dados. <button onClick={() => finance.refetch()}>Tentar novamente</button></main>;
  if (finance.isPending || loading || !user || profile?.active === false) return <main className="grid min-h-screen place-items-center">Carregando...</main>;

  const emptyDraft = (month: number, catId = categories.find(c => c.subcats.length)?.id ?? ''): EntryDraft => ({ catId, subcat: categories.find(c => c.id === catId)?.subcats[0] ?? '', desc: '', value: '', month: String(month) });
  function openSalary() { setSalaryValue(String(salaryAt(data.salary, year, month === -1 ? now.getMonth() : month) || '')); setSalaryScope('month'); setSalaryOpen(true); }
  function saveSalary(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const value = Number(salaryValue);
    if (!Number.isFinite(value) || value < 0) return;
    const months = salaryScope === 'year' ? MONTHS.map((_, index) => index) : [month === -1 ? now.getMonth() : month];
    const nextSalary = { ...data.salary, [String(year)]: { ...(data.salary[String(year)] ?? {}) } };
    months.forEach((index) => { nextSalary[String(year)][String(index)] = value; });
    persist.mutate({ ...data, salary: nextSalary }); setSalaryOpen(false);
  }
  function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!draft) return;
    const value = Number(draft.value); const entryMonth = Number(draft.month);
    if (!Number.isFinite(value) || value <= 0 || !draft.catId || !draft.subcat) return;
    const entry: Entry = { id: draft.id ?? Date.now(), year, month: entryMonth, catId: draft.catId, subcat: draft.subcat, desc: draft.desc.trim(), value };
    const nextEntries = draft.id ? data.entries.map((current) => current.id === draft.id ? entry : current) : [...data.entries, entry];
    persist.mutate({ ...data, entries: nextEntries }); setDraft(null);
  }
  function deleteEntry(id: number) { if (window.confirm('Excluir este lançamento?')) persist.mutate({ ...data, entries: data.entries.filter((entry) => entry.id !== id) }); }

  return <main inert={persist.isPending} className="mx-auto max-w-7xl p-4 sm:p-6">{persist.isError && <p role="alert">Não foi possível salvar. Tente novamente.</p>}
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
      <div><h1 className="text-2xl font-bold">Olá, {profile?.name || user.email}</h1><p className="text-sm text-[var(--muted)]">Controle financeiro pessoal</p></div>
      <div className="flex flex-wrap gap-2"><Link href="/perfil" className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm">Perfil</Link><Link href="/categorias" className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm">Categorias</Link>{profile?.role === 'admin' && <Link href="/admin" className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm">Usuários</Link>}<button onClick={openSalary} className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm">Definir salário</button><button onClick={() => void logout().then(() => router.replace('/login'))} className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm">Sair</button></div>
    </header>
    <section className="mt-5 flex flex-wrap gap-3"><select aria-label="Mês" value={month} onChange={(event) => setMonth(Number(event.target.value))} className="rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm"><option value={-1}>Todos os meses</option>{MONTHS.map((name, index) => <option key={name} value={index}>{name}</option>)}</select><select aria-label="Ano" value={year} onChange={(event) => setYear(Number(event.target.value))} className="rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm">{years.map((value) => <option key={value} value={value}>{value}</option>)}</select><div className="flex rounded-lg border border-[var(--border)] bg-white p-1">{([['dashboard', 'Painel'], ['annual', 'Anual'], ['charts', 'Gráficos']] as const).map(([key, label]) => <button key={key} onClick={() => setView(key)} className={`rounded px-3 py-1 text-sm ${view === key ? 'bg-slate-100 font-semibold' : ''}`}>{label}</button>)}</div>{view === 'dashboard' && <button onClick={() => setDraft(emptyDraft(month === -1 ? now.getMonth() : month))} className="ml-auto rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-white">+ Novo lançamento</button>}</section>
    {view === 'dashboard' && <><section className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Metric label={month === -1 ? 'Salário anual' : 'Salário líquido'} value={currency(salary)} /><Metric label="Total gastos" value={currency(expenses)} /><Metric label="Líquido" value={currency(Math.abs(liquid))} negative={liquid < 0} prefix={liquid < 0 ? '-' : ''} /><Metric label="% gastos" value={`${percentage(expenses, salary).toFixed(1)}%`} /></section>

    {salary > 0 && <section className="mt-5">
      <h2 className="mb-2 text-sm font-medium">Distribuição do salário</h2>
      <div className="flex h-3 overflow-hidden rounded-full bg-slate-200">
        {categories.map(category => {
          const share = percentage(categoryTotal(entries, category.id), salary);
          return <div key={category.id} title={category.name + ' · ' + share.toFixed(1) + '%'} style={{ width: share + '%', backgroundColor: category.color }} />;
        })}
      </div>
    </section>}
    <section className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{categories.map((category) => <CategoryCard key={category.id} category={category} entries={entries} totalExpenses={expenses} salary={salary} onNew={() => setDraft(emptyDraft(month === -1 ? now.getMonth() : month, category.id))} onEdit={(entry) => setDraft({ ...entry, value: String(entry.value), month: String(entry.month) })} onDelete={deleteEntry} />)}</section></>}
    {view === 'annual' && <AnnualTable data={data} categories={categories} year={year} />}
    {view === 'charts' && <FinanceCharts data={data} categories={categories} year={year} month={month} />}
    {draft && <EntryDialog draft={draft} categories={categories} onChange={setDraft} onClose={() => setDraft(null)} onSave={saveEntry} pending={persist.isPending} />}
    {salaryOpen && <SalaryDialog value={salaryValue} scope={salaryScope} onValue={setSalaryValue} onScope={setSalaryScope} onClose={() => setSalaryOpen(false)} onSave={saveSalary} pending={persist.isPending} />}
  </main>;
}

function Metric({ label, value, negative, prefix = '' }: { label: string; value: string; negative?: boolean; prefix?: string }) { return <article className="rounded-xl border border-[var(--border)] bg-white p-5"><p className="text-sm text-[var(--muted)]">{label}</p><strong className={`mt-2 block text-xl ${negative ? 'text-red-700' : ''}`}>{prefix}{value}</strong></article>; }

function CategoryCard({ category, entries, totalExpenses, salary, onNew, onEdit, onDelete }: { category: typeof DEFAULT_CATEGORIES[number]; entries: Entry[]; totalExpenses: number; salary: number; onNew: () => void; onEdit: (entry: Entry) => void; onDelete: (id: number) => void }) {
  const categoryEntries = entries.filter((entry) => entry.catId === category.id); const total = categoryTotal(entries, category.id);
  return <article className="rounded-xl border border-[var(--border)] bg-white p-5"><div className="flex justify-between gap-2"><div><h2 className="font-semibold">{category.name}</h2>{category.isExpense && <p className="mt-1 text-xs text-[var(--muted)]">{percentage(total, totalExpenses).toFixed(1)}% dos gastos</p>}</div><strong style={{ color: category.color }}>{currency(total)}</strong></div><div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${Math.min(percentage(total, salary), 100)}%`, backgroundColor: category.color }} /></div><div className="mt-4 space-y-2">{categoryEntries.length === 0 ? <p className="text-sm text-[var(--muted)]">Sem lançamentos no período.</p> : categoryEntries.map((entry) => <div key={entry.id} className="flex items-center gap-2 rounded-lg bg-slate-50 p-2 text-sm"><div className="min-w-0 flex-1"><p className="truncate">{entry.desc || entry.subcat}</p><p className="text-xs text-[var(--muted)]">{entry.subcat} · {MONTHS[entry.month]}</p></div><strong style={{ color: category.color }}>{currency(entry.value)}</strong><button aria-label="Editar lançamento" onClick={() => onEdit(entry)} className="text-[var(--muted)]">Editar</button><button aria-label="Excluir lançamento" onClick={() => onDelete(entry.id)} className="text-red-700">×</button></div>)}</div><button onClick={onNew} className="mt-4 text-sm font-semibold" style={{ color: category.color }}>+ adicionar lançamento</button></article>;
}

function Dialog({ children }: { children: React.ReactNode }) { return <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"><div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">{children}</div></div>; }
function EntryDialog({ draft, categories, onChange, onClose, onSave, pending }: { draft: EntryDraft; categories: typeof DEFAULT_CATEGORIES; onChange: (draft: EntryDraft) => void; onClose: () => void; onSave: (event: FormEvent<HTMLFormElement>) => void; pending: boolean }) {
  const category = categories.find((item) => item.id === draft.catId) ?? categories[0];
  return <Dialog><form onSubmit={onSave}><h2 className="text-lg font-bold">{draft.id ? 'Editar lançamento' : 'Novo lançamento'}</h2><Field label="Categoria"><select value={draft.catId} onChange={(event) => { const catId = event.target.value; onChange({ ...draft, catId, subcat: categories.find((item) => item.id === catId)?.subcats[0] ?? '' }); }}>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field><Field label="Subcategoria"><select value={draft.subcat} onChange={(event) => onChange({ ...draft, subcat: event.target.value })}>{category.subcats.map((item) => <option key={item}>{item}</option>)}</select></Field><Field label="Descrição"><input value={draft.desc} onChange={(event) => onChange({ ...draft, desc: event.target.value })} placeholder="Opcional" /></Field><Field label="Valor"><input value={draft.value} onChange={(event) => onChange({ ...draft, value: event.target.value })} type="number" min="0.01" step="0.01" required /></Field><Field label="Mês"><select value={draft.month} onChange={(event) => onChange({ ...draft, month: event.target.value })}>{MONTHS.map((item, index) => <option key={item} value={index}>{item}</option>)}</select></Field><div className="mt-6 flex justify-end gap-2"><button type="button" onClick={onClose} className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm">Cancelar</button><button disabled={pending} className="rounded-lg bg-[var(--brand)] px-3 py-2 text-sm font-semibold text-white">Salvar</button></div></form></Dialog>;
}
function SalaryDialog({ value, scope, onValue, onScope, onClose, onSave, pending }: { value: string; scope: 'month' | 'year'; onValue: (value: string) => void; onScope: (scope: 'month' | 'year') => void; onClose: () => void; onSave: (event: FormEvent<HTMLFormElement>) => void; pending: boolean }) { return <Dialog><form onSubmit={onSave}><h2 className="text-lg font-bold">Salário líquido</h2><Field label="Valor"><input value={value} onChange={(event) => onValue(event.target.value)} type="number" min="0" step="0.01" required /></Field><Field label="Aplicar em"><select value={scope} onChange={(event) => onScope(event.target.value as 'month' | 'year')}><option value="month">Apenas este mês</option><option value="year">Todos os meses deste ano</option></select></Field><div className="mt-6 flex justify-end gap-2"><button type="button" onClick={onClose} className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm">Cancelar</button><button disabled={pending} className="rounded-lg bg-[var(--brand)] px-3 py-2 text-sm font-semibold text-white">Salvar</button></div></form></Dialog>; }
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="mt-4 block text-sm font-medium">{label}<span className="mt-1 block [&_input]:w-full [&_input]:rounded-lg [&_input]:border [&_input]:border-[var(--border)] [&_input]:p-2 [&_select]:w-full [&_select]:rounded-lg [&_select]:border [&_select]:border-[var(--border)] [&_select]:bg-white [&_select]:p-2">{children}</span></label>; }
