'use client';
import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  Undo2,
} from 'lucide-react';
import { Dialog, Actions } from '@/features/ui/controls';
import { MONTHS } from '@/features/finance/constants';
import {
  receivedSalary,
  salaryAt,
  currency,
  incomeAt,
  pendingAt,
  sumMoney,
} from '@/features/finance/calculations';
import type { useFinance } from '@/features/finance/use-finance';
import type { FinanceDocument, Income } from '@/types/domain';
import type { Editor } from './editors';
import styles from './receipts.module.css';

type SalaryItem = Pick<Income, 'year' | 'month' | 'value' | 'source' | 'received'>;
export type Action =
  | Editor
  | { kind: 'choose' }
  | { kind: 'income'; item?: Income }
  | { kind: 'remove-salary'; item: SalaryItem }
  | { kind: 'toggle-salary'; item: SalaryItem }
  | { kind: 'remove-income' | 'toggle-income'; item: Income };
type Open = (action: Action) => void;

export function NewTransaction({
  open,
  close,
  investmentCategory,
}: {
  open: Open;
  close: () => void;
  investmentCategory?: string;
}) {
  return (
    <Dialog title="Novo lançamento" close={close}>
      <div className={'fields ' + styles.choices}>
        <button type="button" aria-label="Recebimento" onClick={() => open({ kind: 'income' })}>
          <ArrowDownLeft />
          <span>
            Recebimento<small>Dinheiro recebido ou previsto</small>
          </span>
          <ChevronRight />
        </button>
        <button type="button" aria-label="Despesa" onClick={() => open({ kind: 'add' })}>
          <ArrowUpRight />
          <span>
            Despesa<small>Gastos e outras alocações</small>
          </span>
          <ChevronRight />
        </button>
        <button
          type="button"
          aria-label="Investimento"
          onClick={() => open({ kind: 'add', movement: 'deposit', cat: investmentCategory })}
        >
          <TrendingUp />
          <span>
            Investimento<small>Aplicação, resgate ou saldo</small>
          </span>
          <ChevronRight />
        </button>
      </div>
    </Dialog>
  );
}

export function ReceiptConfirmation({
  finance,
  action,
  close,
  saved,
}: {
  finance: ReturnType<typeof useFinance>;
  action: Extract<Action, { kind: 'remove-salary' | 'toggle-salary' | 'remove-income' | 'toggle-income' }>;
  close: () => void;
  saved: () => void;
}) {
  const { persist } = finance;
  const { item } = action;
  const remove = action.kind !== 'toggle-income' && action.kind !== 'toggle-salary';
  const verb = remove ? 'Excluir' : action.item.received ? 'Voltar para previsto' : 'Marcar como recebido';
  return (
    <Dialog title={verb + '?'} close={close} busy={persist.isPending}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (persist.isPending) return;
          persist.mutate(
            action.kind === 'remove-salary'
              ? {
                  kind: 'salary-delete',
                  pending: !item.received,
                  before: item.value,
                  month: item.month,
                  year: item.year,
                }
              : action.kind === 'toggle-salary'
                ? {
                    kind: 'salary',
                    year: item.year,
                    months: [item.month],
                    value: item.value,
                    before: { [item.month]: item.value },
                    beforePending: { [item.month]: !item.received },
                    pending: item.received,
                  }
                : remove && action.kind === 'remove-income'
                  ? { kind: 'income-delete', before: action.item }
                  : {
                      kind: 'income-edit',
                      before: action.item,
                      income: { ...action.item, received: !action.item.received },
                    },
            { onSuccess: saved },
          );
        }}
      >
        <div className="fields">
          <p className={styles.wrap}>
            <strong>
              {item.source} · {currency(item.value)}
            </strong>{' '}
            em {MONTHS[item.month]} de {item.year}.
          </p>
          <p>
            {action.kind === 'remove-salary'
              ? 'Só o salário deste mês será excluído. Os outros recebimentos serão preservados.'
              : remove
                ? 'Este recebimento será excluído.'
                : action.item.received
                  ? 'O valor sairá do saldo disponível e ficará em A receber.'
                  : 'O valor passará a contar no saldo disponível deste mês.'}{' '}
            {'series' in item && item.series && 'Apenas esta ocorrência será alterada.'}
          </p>
          {persist.isError && <p role="alert">{finance.message}</p>}
        </div>
        <Actions
          close={close}
          busy={persist.isPending}
          danger={remove}
          label={remove ? 'Excluir' : 'Confirmar'}
        />
      </form>
    </Dialog>
  );
}

export function Receipts({
  data,
  year,
  month,
  open,
}: {
  data: FinanceDocument;
  year: number;
  month: number;
  open: Open;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const received = incomeAt(data, year, month),
    pending = pendingAt(data, year, month),
    salary = receivedSalary(data, year, month);
  const matches = (s: string) =>
    s.toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR'));
  const incomes = (data.incomes ?? []).filter((i) => i.year === year && (month === -1 || i.month === month));
  const salaries = MONTHS.map((_, i) => ({ month: i, value: salaryAt(data.salary, year, i) })).filter(
    (s) => s.value > 0 && (month === -1 || s.month === month),
  );
  const visible = [
    ...incomes.map((item) => ({
      month: item.month,
      received: item.received,
      source: item.source,
      category: item.category,
      desc: item.desc,
      value: item.value,
      item,
    })),
    ...salaries.map((s) => ({
      ...s,
      received: !data.salaryPending?.[year]?.[s.month],
      source: 'Salário',
      category: 'Salário',
      desc: '',
      item: null,
    })),
  ]
    .filter(
      (i) =>
        (filter === 'all' || (filter === 'received') === i.received) &&
        matches([i.source, i.category, i.desc, MONTHS[i.month]].join(' ')),
    )
    .sort((a, b) => Number(a.received) - Number(b.received) || b.month - a.month);
  return (
    <div className={styles.root}>
      <section className={'card ' + styles.overview} aria-label="Resumo de recebimentos">
        <div>
          <small>Total recebido</small>
          <strong>{currency(received)}</strong>
        </div>
        <div>
          <small>Salário recebido</small>
          <strong>{currency(salary)}</strong>
        </div>
        <div>
          <small>Outros recebidos</small>
          <strong>{currency(sumMoney([received, -salary]))}</strong>
        </div>
        <div>
          <small>A receber</small>
          <strong>{currency(pending)}</strong>
        </div>
      </section>
      <section className={'card ' + styles.wrap}>
        <div className={styles.head}>
          <div>
            <h2>Entradas de {month < 0 ? year : MONTHS[month].toLowerCase() + ' de ' + year}</h2>
            <p className="hint">Somente os valores recebidos entram no saldo disponível.</p>
          </div>
          <div className={styles.actions}>
            {!incomes.some((i) => i.category === 'Salário') && (
              <button className="subtle" onClick={() => open({ kind: 'salary' })}>
                <Pencil />
                {salaries.length ? 'Editar salário' : 'Definir salário'}
              </button>
            )}
            <button className="primary" onClick={() => open({ kind: 'income' })}>
              <Plus />
              Novo recebimento
            </button>
          </div>
        </div>
        <div className={styles.filters}>
          <label className="search">
            <Search />
            <input
              aria-label="Buscar recebimentos"
              placeholder="Buscar por fonte ou categoria"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <select
            aria-label="Filtrar por situação"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">Todos</option>
            <option value="expected">A receber</option>
            <option value="received">Recebidos</option>
          </select>
        </div>
        {!visible.length && (
          <p className="hint" role="status">
            {query || filter !== 'all'
              ? 'Nenhum resultado para esses filtros.'
              : 'Nenhum recebimento neste período. Você pode começar mesmo sem salário.'}
          </p>
        )}
        {visible.map(({ item, month: m, source, category, desc, value, received }) => (
          <article className={styles.record} key={item ? 'income-' + item.id : 'salary-' + m}>
            <div>
              <strong>{source}</strong>
              <small>
                {[MONTHS[m], item && category, item?.series && 'Recorrente', desc]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            </div>
            <div className={styles.amount}>
              <strong>{currency(value)}</strong>
              <small className={received ? styles.received : styles.expected}>
                {received ? 'Recebido' : 'Previsto'}
              </small>
            </div>
            <div className={styles.actions}>
              <button
                className="subtle"
                onClick={() =>
                  open(
                    item
                      ? { kind: 'toggle-income', item }
                      : { kind: 'toggle-salary', item: { source, month: m, year, value, received } },
                  )
                }
              >
                {received ? <Undo2 /> : <Check />}
                {received ? 'Voltar para previsto' : 'Marcar como recebido'}
              </button>
              <button
                className="icon"
                aria-label={'Editar ' + source + ' em ' + MONTHS[m]}
                onClick={() => open(item ? { kind: 'income', item } : { kind: 'salary', month: m })}
              >
                <Pencil />
              </button>
              <button
                className="icon remove"
                aria-label={'Excluir ' + source + ' em ' + MONTHS[m]}
                onClick={() =>
                  open(
                    item
                      ? { kind: 'remove-income', item }
                      : { kind: 'remove-salary', item: { source, month: m, year, value, received } },
                  )
                }
              >
                <Trash2 />
              </button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
