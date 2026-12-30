'use client';
import { useState, useSyncExternalStore, useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRight,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Plus,
  Wallet,
  TriangleAlert,
  Pencil,
  Trash2,
  EyeOff,
  Percent,
  ArrowLeftRight,
  Search,
  ReceiptText,
} from 'lucide-react';
import { useFinance } from '@/features/finance/use-finance';
import { DEFAULT_CATEGORIES, MONTHS } from '@/features/finance/constants';
import {
  filteredEntries,
  categoryTotal,
  salaryAt,
  incomeAt,
  pendingAt,
  sumMoney,
  expenseTotal,
  currency,
  percentLabel,
} from '@/features/finance/calculations';
import { Shell, useGuard, Loading } from '@/features/ui/shell';
import { CategoryIcon, usePreference, Dialog } from '@/features/ui/controls';
import { AnnualTable } from '@/features/annual/annual-table';
import { FinanceCharts } from '@/features/charts/finance-charts';
import { Receipts, NewTransaction, ReceiptConfirmation, type Action } from './receipts';
import { IncomeEditor } from './income-editor';
import { Portfolio } from './portfolio';
import { movements, Editors } from './editors';
import type { Category, Entry } from '@/types/domain';

function subscribe(fn: () => void) {
  window.addEventListener('hashchange', fn);
  return () => window.removeEventListener('hashchange', fn);
}
export function DashboardClient() {
  const { user, loading } = useGuard();
  return loading || !user ? <Loading /> : <Screen key={user.uid} uid={user.uid} />;
}
function Screen({ uid }: { uid: string }) {
  const hash = useSyncExternalStore(
    subscribe,
    () => location.hash,
    () => '',
  );
  const view =
    hash === '#recebimentos'
      ? 'recebimentos'
      : hash === '#investimentos'
        ? 'investimentos'
        : hash === '#anual'
          ? 'anual'
          : hash === '#graficos'
            ? 'graficos'
            : 'painel';
  const finance = useFinance(uid);
  const { data } = finance;
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [compare, setCompare] = useState<number>();
  const [editor, setEditor] = useState<Action>();
  const [all, setAll] = useState(false);
  const [query, setQuery] = useState('');
  const [hidden, toggle] = usePreference('private');
  const [ask, setAsk] = useState<Action>();
  const [status, setStatus] = useState('');
  function open(action: Action) {
    if (hidden) {
      setAsk(action);
      return;
    }
    finance.begin();
    setStatus('');
    setEditor(action);
  }
  const create = () => open({ kind: 'choose' });
  useEffect(() => {
    if (hash === '#novo' && data) {
      const id = setTimeout(() => {
        window.location.replace('#painel');
        create();
      }, 0);
      return () => clearTimeout(id);
    }
  });
  if (finance.failed)
    return (
      <main role="alert">
        Falha ao carregar os dados. <button onClick={finance.retry}>Tentar novamente</button>
      </main>
    );
  if (!data) return <Loading />;
  const cats = data.categories ?? DEFAULT_CATEGORIES;
  const entries = filteredEntries(data.entries, year, month);
  const salary = salaryAt(data.salary, year, month);
  const income = incomeAt(data, year, month);
  const pending = pendingAt(data, year, month);
  const editMonth = month < 0 ? now.getMonth() : month;

  const costs = expenseTotal(entries, cats);
  const balance = sumMoney([income, -costs]);
  const years = Array.from(
    new Set([
      ...Array.from({ length: 20 }, (_, i) => now.getFullYear() - i - 1),
      now.getFullYear(),
      now.getFullYear() + 1,
      year,
      ...data.entries.map((e) => e.year),
      ...(data.incomes ?? []).map((i) => i.year),
      ...Object.keys(data.salary).map(Number),
    ]),
  ).sort((a, b) => b - a);
  const previous = month === -1 ? year - 1 : month === 0 ? year * 12 - 1 : year * 12 + month - 1;
  const reference = compare ?? previous;
  const refYear = month === -1 ? reference : Math.floor(reference / 12);
  const refMonth = month === -1 ? -1 : reference % 12;
  const old = expenseTotal(filteredEntries(data.entries, refYear, refMonth), cats);
  const diff = sumMoney([costs, -old]);
  const label = (m: number, y: number) => (m === -1 ? String(y) : MONTHS[m] + ' ' + y);
  const money = (v: number) => (hidden ? '••••' : currency(v));
  const period = (
    <div className="period">
      <CalendarDays />
      {view !== 'anual' && view !== 'investimentos' && (
        <select
          aria-label="Mês"
          value={month}
          onChange={(e) => {
            setMonth(Number(e.target.value));
            setCompare(undefined);
            setAll(false);
            setQuery('');
          }}
        >
          <option value={-1}>Todos os meses</option>
          {MONTHS.map((m, i) => (
            <option key={m} value={i}>
              {m}
            </option>
          ))}
        </select>
      )}
      <select
        aria-label="Ano"
        value={year}
        onChange={(e) => {
          setYear(Number(e.target.value));
          setCompare(undefined);
        }}
      >
        {years.map((y) => (
          <option key={y}>{y}</option>
        ))}
      </select>
    </div>
  );
  const header =
    view === 'recebimentos'
      ? 'Recebimentos'
      : view === 'investimentos'
        ? 'Investimentos'
        : view === 'anual'
          ? 'Visão anual'
          : view === 'graficos'
            ? 'Gráficos'
            : 'Visão geral';
  const salaryButton = (
    <button className="subtle" onClick={() => open({ kind: 'salary' })}>
      <Pencil />
      {salary ? 'Editar salário' : 'Definir salário'}
    </button>
  );
  const saved = () => {
    setStatus(
      editor?.kind === 'delete' || editor?.kind === 'remove-income' || editor?.kind === 'remove-salary'
        ? 'Lançamento excluído.'
        : 'Alterações salvas.',
    );
    close();
  };
  const list = [...entries]
    .reverse()
    .filter(
      (e) =>
        !all ||
        [e.desc, e.subcat, cats.find((c) => c.id === e.catId)?.name]
          .join(' ')
          .toLocaleLowerCase('pt-BR')
          .includes(query.trim().toLocaleLowerCase('pt-BR')),
    );
  const renderEntry = (e: Entry) => (
    <EntryRow
      key={e.id}
      entry={e}
      cat={cats.find((c) => c.id === e.catId)}
      amount={money(e.value)}
      open={open}
    />
  );
  const planned = data.entries
    .filter((e) => e.pending && e.year === year && (month === -1 || e.month === month))
    .sort((a, b) => a.month - b.month);
  const plannedList = (items: Entry[]) =>
    items.length > 0 && (
      <section className="card" id="previstos" tabIndex={-1}>
        <h2>Lançamentos previstos ({items.length})</h2>
        <p className="hint">
          Edite a situação para Realizado quando confirmar o lançamento. Até lá, ele fica fora do saldo e da
          carteira.
        </p>
        {items.map(renderEntry)}
      </section>
    );
  const payable = expenseTotal(filteredEntries(planned, year, month, true), cats);
  const portions = cats.map((cat) => ({ cat, total: categoryTotal(entries, cat.id) }));
  const allocated = sumMoney(portions.map((p) => p.total));
  const close = () => {
    finance.end();
    finance.persist.reset();
    setEditor(undefined);
  };
  return (
    <Shell active={view} title={header} tools={period} create={create}>
      <span role="status" className="sr-only">
        {status}
      </span>
      {view !== 'painel' && hidden ? (
        <div className="card empty">
          <EyeOff />
          <h2>Valores ocultos</h2>
          <button onClick={toggle}>Mostrar valores</button>
        </div>
      ) : view === 'recebimentos' ? (
        <Receipts key={year + '-' + month} data={data} year={year} month={month} open={open} />
      ) : view === 'investimentos' ? (
        <>
          {plannedList(planned.filter((e) => e.movement))}
          <Portfolio
            entries={data.entries.filter((e) => !e.pending)}
            year={year}
            categories={cats}
            open={open}
            renderEntry={renderEntry}
          />
        </>
      ) : view === 'anual' ? (
        <AnnualTable data={data} categories={cats} year={year} />
      ) : view === 'graficos' ? (
        <FinanceCharts data={data} categories={cats} year={year} month={month} />
      ) : (
        <>
          <section className="metrics" aria-label="Resumo financeiro">
            <Metric hero icon={<Wallet />} label="Saldo disponível" value={money(balance)}>
              <span>
                {hidden ? 'Modo privativo' : balance < 0 ? 'Saldo negativo' : 'Recebido menos despesas'}
              </span>
            </Metric>
            <Metric icon={<ArrowDownLeft />} label="Recebimentos" value={money(income)} href="#recebimentos">
              <a className="text-link" href="#recebimentos">
                {!hidden && pending ? 'A receber ' + money(pending) : 'Ver entradas'}
                <ChevronRight />
              </a>
            </Metric>
            <Metric icon={<ArrowUpRight />} label="Despesas" value={money(costs)} tone="out">
              {!hidden && payable > 0 ? (
                <a className="text-link" href="#previstos" onClick={(event) => {
                  event.preventDefault();
                  document.getElementById('previstos')?.focus();
                }}>
                  A pagar {money(payable)} <ChevronRight />
                </a>
              ) : (
                <span>A pagar {money(payable)}</span>
              )}
            </Metric>
            <Metric
              icon={<Percent />}
              label="Renda utilizada"
              value={hidden ? '••••' : income ? percentLabel(costs, income) : '—'}
              tone={costs > income ? 'usage exceeded' : 'usage'}
            >
              {!hidden && income > 0 ? (
                <progress
                  value={Math.min(costs, income)}
                  max={income}
                  aria-label="Parcela da renda utilizada"
                />
              ) : (
                <span>{hidden ? 'Modo privativo' : 'Sem recebimentos'}</span>
              )}
            </Metric>
          </section>
          {!hidden && balance < 0 && (
            <div className="notice row">
              <TriangleAlert />
              {income
                ? 'Despesas acima da renda em ' + currency(-balance) + '.'
                : 'Sem recebimentos no período. Confira se há valores previstos.'}
            </div>
          )}
          <a
            className="mobile shortcut"
            href="#recentes"
            onClick={(e) => {
              e.preventDefault();
              document.getElementById('recentes')?.focus();
            }}
          >
            Ir aos lançamentos <ArrowRight />
          </a>
          {!hidden && plannedList(planned)}
          {!entries.length && !planned.length && (
            <section className="card empty">
              <ReceiptText />
              <h2>Nenhuma despesa ou aplicação em {label(month, year)}</h2>
              <p>
                {data.entries.length
                  ? 'Escolha outro período ou registre um gasto.'
                  : 'Registre uma entrada ou seu primeiro gasto.'}
              </p>
              <div className="row">
                {!salary &&
                  !data.incomes?.some(
                    (i) => i.category === 'Salário' && i.year === year && (month === -1 || i.month === month),
                  ) &&
                  salaryButton}
                <button className="subtle" onClick={() => open({ kind: 'income' })}>
                  Novo recebimento
                </button>
                <button className="primary" onClick={() => open({ kind: 'add' })}>
                  <Plus />
                  Registrar primeiro gasto
                </button>
              </div>
            </section>
          )}
          <div className="board">
            <div className="stack">
              <section className="card">
                <div className="line">
                  <h2>Por categoria</h2>
                  <Link className="text-link" href="/categorias">
                    Gerenciar
                    <ChevronRight />
                  </Link>
                </div>
                {!hidden && allocated > 0 && (
                  <>
                    <div className="line allocation">
                      <span>Total alocado</span>
                      <b>{currency(allocated)}</b>
                    </div>
                    <div className="segments" aria-hidden>
                      {portions.map(({ cat, total }) => (
                        <span
                          key={cat.id}
                          style={{
                            width: (100 * total) / allocated + '%',
                            backgroundColor: cat.id === 'invest' ? 'var(--blue)' : cat.color,
                          }}
                        />
                      ))}
                    </div>
                    <p className="hint">Inclui investimentos e outras alocações fora das despesas.</p>
                  </>
                )}
                {portions.map(({ cat, total }) => (
                  <details className="category-row" key={cat.id}>
                    <summary>
                      <CategoryIcon {...cat} />
                      <span className="grow">
                        {cat.name}
                        <small>
                          {cat.isExpense
                            ? hidden
                              ? 'Despesa'
                              : costs
                                ? percentLabel(total, costs) + ' das despesas'
                                : 'Sem despesas'
                            : 'Fora das despesas'}
                        </small>
                      </span>
                      <b>{money(total)}</b>
                      <ChevronDown />
                    </summary>
                    {entries.filter((e) => e.catId === cat.id).map(renderEntry)}
                    {cat.subcats.length ? (
                      <button className="text-link" onClick={() => open({ kind: 'add', cat: cat.id })}>
                        <Plus />
                        Adicionar lançamento
                      </button>
                    ) : (
                      <Link className="text-link" href="/categorias">
                        Criar subcategoria
                      </Link>
                    )}
                  </details>
                ))}
              </section>
              {!hidden && (
                <section className="card compare">
                  <h2>
                    <ArrowLeftRight /> Comparar despesas
                  </h2>
                  <label>
                    Comparar {label(month, year)} com
                    <select value={reference} onChange={(e) => setCompare(Number(e.target.value))}>
                      {[...new Set([...years, year - 1])]
                        .sort((a, b) => b - a)
                        .flatMap((y) =>
                          (month === -1 ? [-1] : MONTHS.map((_, i) => i))
                            .filter((m) => y !== year || m !== month)
                            .map((m) => (
                              <option key={label(m, y)} value={m === -1 ? y : y * 12 + m}>
                                {label(m, y)}
                              </option>
                            )),
                        )}
                    </select>
                  </label>
                  <div className="line">
                    <span>{label(refMonth, refYear)}</span>
                    <b>{currency(old)}</b>
                  </div>
                  <div className="line">
                    <span>{label(month, year)}</span>
                    <b>{currency(costs)}</b>
                  </div>
                  <p className={diff > 0 ? 'negative' : 'positive'}>
                    {diff === 0
                      ? 'Sem variação'
                      : currency(Math.abs(diff)) +
                        (diff > 0 ? ' a mais' : ' a menos') +
                        (old ? ' (' + percentLabel(Math.abs(diff), old) + ')' : '')}
                  </p>
                </section>
              )}
            </div>
            <section className="card recent" id="recentes" tabIndex={-1}>
              <div className="line">
                <h2>{all ? 'Lançamentos' : 'Mais recentes'}</h2>
                <button
                  className="text-link"
                  onClick={() => {
                    setAll(!all);
                    setQuery('');
                  }}
                >
                  {all ? 'Ver recentes' : 'Ver todos'}
                  <ChevronRight />
                </button>
              </div>
              {all && (
                <label className="search">
                  <Search />
                  <input
                    aria-label="Buscar lançamentos"
                    placeholder="Buscar lançamento"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
              )}
              {(all ? list : list.slice(0, 6)).map(renderEntry)}
              {!list.length && (
                <p className="hint">
                  {query ? 'Nenhum resultado para essa busca.' : 'Seus lançamentos aparecerão aqui.'}
                </p>
              )}
              <button className="add-row" onClick={create}>
                <Plus />
                Adicionar lançamento
              </button>
            </section>
          </div>
        </>
      )}
      {(ask || (editor && hidden)) && (
        <Dialog
          title="Mostrar valores para continuar?"
          close={() => {
            setAsk(undefined);
            if (editor) close();
          }}
        >
          <div className="fields">
            <p>Para editar seus dados, saia do modo privativo.</p>
            <button
              className="primary"
              onClick={() => {
                toggle();
                if (ask) {
                  finance.begin();
                  setEditor(ask);
                  setAsk(undefined);
                }
              }}
            >
              Mostrar e continuar
            </button>
          </div>
        </Dialog>
      )}
      {editor &&
        !hidden &&
        (editor.kind === 'choose' ? (
          <NewTransaction
            open={open}
            close={close}
            investmentCategory={cats.find((c) => c.id === 'invest' && c.subcats.length)?.id}
          />
        ) : editor.kind === 'income' ? (
          <IncomeEditor
            finance={finance}
            year={year}
            month={editMonth}
            item={editor.item}
            saved={(item) => {
              setYear(item.year);
              if (month !== -1) setMonth(item.month);
              setCompare(undefined);
              saved();
              if (view !== 'recebimentos') {
                window.location.hash = 'recebimentos';
                window.scrollTo(0, 0);
              }
            }}
            close={close}
          />
        ) : 'item' in editor ? (
          <ReceiptConfirmation action={editor} finance={finance} close={close} saved={saved} />
        ) : (
          <Editors
            finance={finance}
            editor={editor}
            month={editor.kind === 'salary' ? (editor.month ?? editMonth) : editMonth}
            year={year}
            saved={saved}
            close={close}
          />
        ))}
    </Shell>
  );
}
function Metric({
  hero,
  href,
  label,
  value,
  icon,
  children,
  tone = '',
}: {
  hero?: boolean;
  href?: string;
  label: string;
  value: string;
  icon: ReactNode;
  children: ReactNode;
  tone?: string;
}) {
  return (
    <article className={'metric card ' + (hero ? 'hero' : tone)}>
      <div className="row">
        {icon}
        {label}
      </div>
      <strong>
        {href ? (
          <a href={href} aria-label={label + ' ' + value}>
            {value}
          </a>
        ) : (
          value
        )}
      </strong>
      <div className="metric-note">{children}</div>
    </article>
  );
}
function EntryRow({
  entry,
  cat,
  amount,
  open,
}: {
  entry: Entry;
  cat?: Category;
  amount: string;
  open: (action: Action) => void;
}) {
  return (
    <div className="entry">
      <CategoryIcon id={entry.catId} color={cat?.color ?? '#64748b'} />
      <div className="grow">
        <b>{entry.movement ? movements[entry.movement] + ' · ' + entry.asset : entry.desc || entry.subcat}</b>
        <small>
          {entry.movement
            ? [cat?.name, entry.subcat, entry.desc].filter(Boolean).join(' · ')
            : entry.desc
              ? entry.subcat
              : cat?.name}{' '}
          · {MONTHS[entry.month]}
          {entry.series && ' · Recorrente'}
          {entry.pending && ' · Previsto'}
        </small>
      </div>
      <strong>{amount}</strong>
      <div className="row">
        <button
          className="icon"
          aria-label="Editar lançamento"
          title="Editar"
          onClick={() => open({ kind: 'edit', entry })}
        >
          <Pencil />
        </button>
        <button
          className="icon remove"
          aria-label="Excluir lançamento"
          title="Excluir"
          onClick={() => open({ kind: 'delete', entry })}
        >
          <Trash2 />
        </button>
      </div>
    </div>
  );
}
