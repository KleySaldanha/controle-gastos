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
  sumMoney,
  expenseTotal,
  currency,
  percentLabel,
} from '@/features/finance/calculations';
import { Shell, useGuard, Loading } from '@/features/ui/shell';
import { CategoryIcon, usePreference, Dialog } from '@/features/ui/controls';
import { AnnualTable } from '@/features/annual/annual-table';
import { FinanceCharts } from '@/features/charts/finance-charts';
import { Portfolio } from './portfolio';
import { movements, Editors, type Editor } from './editors';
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
    hash === '#investimentos'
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
  const [editor, setEditor] = useState<Editor>();
  const [all, setAll] = useState(false);
  const [query, setQuery] = useState('');
  const [hidden, toggle] = usePreference('private');
  const [ask, setAsk] = useState<Editor>();
  const [status, setStatus] = useState('');
  function open(action: Editor) {
    if (hidden) {
      setAsk(action);
      return;
    }
    finance.begin();
    setStatus('');
    setEditor(action);
  }
  const create = () =>
    open(
      view === 'investimentos'
        ? {
            kind: 'add',
            movement: 'deposit',
            cat:
              data?.categories?.some((c) => c.id === 'invest' && c.subcats.length) === false
                ? undefined
                : 'invest',
          }
        : { kind: 'add' },
    );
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
  const costs = expenseTotal(entries, cats);
  const balance = sumMoney([salary, -costs]);
  const years = Array.from(
    new Set([
      ...Array.from({ length: 20 }, (_, i) => now.getFullYear() - i - 1),
      now.getFullYear(),
      now.getFullYear() + 1,
      ...data.entries.map((e) => e.year),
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
    view === 'investimentos'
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
      ) : view === 'investimentos' ? (
        <Portfolio
          entries={data.entries}
          year={year}
          categories={cats}
          open={open}
          renderEntry={renderEntry}
        />
      ) : view === 'anual' ? (
        <AnnualTable data={data} categories={cats} year={year} />
      ) : view === 'graficos' ? (
        <FinanceCharts data={data} categories={cats} year={year} month={month} />
      ) : (
        <>
          <section className="metrics" aria-label="Resumo financeiro">
            <Metric hero icon={<Wallet />} label="Saldo disponível" value={money(balance)}>
              <span>
                {hidden ? 'Modo privativo' : balance < 0 ? 'Saldo negativo' : 'Salário menos despesas'}
              </span>
            </Metric>
            <Metric
              icon={<ArrowDownLeft />}
              label={month < 0 ? 'Salário anual' : 'Salário líquido'}
              value={money(salary)}
            >
              {salaryButton}
            </Metric>
            <Metric icon={<ArrowUpRight />} label="Despesas" value={money(costs)} tone="out">
              <span>
                {entries.filter((e) => cats.some((c) => c.id === e.catId && c.isExpense)).length} lançamentos
              </span>
            </Metric>
            <Metric
              icon={<Percent />}
              label="Salário utilizado"
              value={hidden ? '••••' : salary ? percentLabel(costs, salary) : '—'}
              tone={costs > salary ? 'usage exceeded' : 'usage'}
            >
              {!hidden && salary > 0 ? (
                <progress
                  value={Math.min(costs, salary)}
                  max={salary}
                  aria-label="Parcela do salário utilizada"
                />
              ) : (
                <span>{hidden ? 'Modo privativo' : 'Informe o salário'}</span>
              )}
            </Metric>
          </section>
          {!hidden && balance < 0 && (
            <div className="notice row">
              <TriangleAlert />
              {salary
                ? 'Despesas acima do salário em ' + currency(-balance) + '.'
                : 'Sem salário informado para o período. Registre sua renda para conferir o saldo.'}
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
          {!entries.length && (
            <section className="card empty">
              <ReceiptText />
              <h2>Nenhum lançamento em {label(month, year)}</h2>
              <p>
                {data.entries.length
                  ? 'Escolha outro período ou registre um gasto.'
                  : 'Comece definindo seu salário e registrando o primeiro gasto.'}
              </p>
              <div className="row">
                {!salary && salaryButton}
                <button className="primary" onClick={create}>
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
      {editor && !hidden && (
        <Editors
          finance={finance}
          editor={editor}
          month={month === -1 ? now.getMonth() : month}
          year={year}
          saved={() => {
            setStatus(editor.kind === 'delete' ? 'Lançamento excluído.' : 'Alterações salvas.');
            close();
          }}
          close={close}
        />
      )}
    </Shell>
  );
}
function Metric({
  hero,
  label,
  value,
  icon,
  children,
  tone = '',
}: {
  hero?: boolean;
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
      <strong>{value}</strong>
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
  open: (action: Editor) => void;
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
