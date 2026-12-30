'use client';

import { useState, type FormEvent } from 'react';
import { Actions, Dialog } from '@/features/ui/controls';
import { INCOME_CATEGORIES, MONTHS } from '@/features/finance/constants';
import { currency } from '@/features/finance/calculations';
import { FinanceConflict } from '@/features/finance/finance-changes';
import type { useFinance } from '@/features/finance/use-finance';
import type { Income } from '@/types/domain';
import styles from './income-editor.module.css';

type Finance = ReturnType<typeof useFinance>;
type Period = { month: number; year: string };
const index = (p: Period) => Number(p.year) * 12 + p.month;
const toPeriod = (i: number) => ({ month: i % 12, year: String(Math.floor(i / 12)) });
const formatPeriod = (i: number) => MONTHS[i % 12] + ' de ' + Math.floor(i / 12);
const normalize = (name: string) => name.trim().replace(/\s+/g, ' ');
const maxItems = 120;

function PeriodFields({
  period,
  update,
  end = false,
}: {
  period: Period;
  update: (p: Period) => void;
  end?: boolean;
}) {
  const prefix = end ? 'income-until' : 'income';
  return (
    <div className={styles.period}>
      <label>
        {end ? 'Mês limite' : 'Mês'}
        <select
          name={prefix + '-month'}
          value={period.month}
          onChange={(e) => update({ ...period, month: Number(e.target.value) })}
        >
          {MONTHS.map((m, i) => (
            <option key={m} value={i}>
              {m}
            </option>
          ))}
        </select>
      </label>
      <label>
        {end ? 'Ano limite' : 'Ano'}
        <input
          name={prefix + '-year'}
          inputMode="numeric"
          pattern="[0-9]{1,4}"
          required
          maxLength={4}
          value={period.year}
          onChange={(e) => update({ ...period, year: e.target.value })}
        />
      </label>
    </div>
  );
}

function CategoryManager({
  finance,
  extras,
  close,
  done,
}: {
  finance: Finance;
  extras: string[];
  close: () => void;
  done: (extras: string[], previous: string, name: string) => void;
}) {
  const { persist, latest } = finance;
  const busy = persist.isPending;
  const [before, setBefore] = useState(extras);
  const [selected, select] = useState('');
  const [name, setName] = useState('');
  const [removing, remove] = useState(false);
  const clean = normalize(name);
  const duplicate = [...INCOME_CATEGORIES, ...before].some(
    (c) => c !== selected && normalize(c).toLocaleLowerCase('pt-BR') === clean.toLocaleLowerCase('pt-BR'),
  );
  const inUse = !!selected && latest?.incomes?.some((i) => i.category === selected);
  const conflict = persist.error instanceof FinanceConflict;
  const blocked = conflict || (removing ? !!inUse : !clean || duplicate || clean === selected);
  function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || blocked) return;
    const categories = removing
      ? before.filter((c) => c !== selected)
      : selected
        ? before.map((c) => (c === selected ? clean : c))
        : [...before, clean];
    persist.mutate(
      { kind: 'income-categories', before, categories },
      {
        onSuccess: () => done(categories, selected, removing ? '' : clean),
      },
    );
  }
  return (
    <Dialog title="Categorias de recebimento" close={close} busy={busy}>
      <form onSubmit={submit}>
        <div className={'fields ' + styles.fields}>
          {removing ? (
            <p>Excluir a categoria “{selected}”?</p>
          ) : (
            <>
              <label>
                Categoria personalizada
                <select
                  name="income-custom"
                  value={selected}
                  disabled={busy || conflict}
                  onChange={(e) => {
                    select(e.target.value);
                    setName(e.target.value);
                    persist.reset();
                  }}
                >
                  <option value="">Nova categoria</option>
                  {before.map((label) => (
                    <option key={label}>{label}</option>
                  ))}
                </select>
              </label>
              <label>
                Nome da categoria
                <input
                  name="income-category-name"
                  value={name}
                  required
                  maxLength={60}
                  disabled={busy}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              {duplicate && <p role="alert">Já existe uma categoria com esse nome.</p>}
              {selected && (
                <button
                  className="outline-danger"
                  type="button"
                  disabled={busy || inUse || conflict}
                  onClick={() => remove(true)}
                >
                  Excluir categoria
                </button>
              )}
            </>
          )}
          {inUse && (
            <small>
              Há recebimentos nesta categoria. Renomear atualiza todo o histórico. A exclusão está bloqueada.
            </small>
          )}
          {!selected && (
            <small>
              As categorias originais são fixas. As personalizadas ficam disponíveis em todos os meses.
            </small>
          )}
          {persist.isError && <p role="alert">{finance.message}</p>}
          {conflict && (
            <button
              type="button"
              onClick={() => {
                const refreshed = latest?.incomeCategories ?? [];
                setBefore(refreshed);
                if (!refreshed.includes(selected)) select('');
                remove(false);
                finance.rebase();
              }}
            >
              Revisar categorias atuais
            </button>
          )}
        </div>
        <Actions
          close={removing ? () => remove(false) : close}
          busy={busy}
          disabled={blocked}
          danger={removing}
          label={removing ? 'Confirmar exclusão' : selected ? 'Renomear categoria' : 'Adicionar categoria'}
        />
      </form>
    </Dialog>
  );
}

export function IncomeEditor({
  finance,
  year,
  month,
  item,
  close,
  saved,
}: {
  finance: Finance;
  year: number;
  month: number;
  item?: Income;
  close: () => void;
  saved: (income: Income) => void;
}) {
  const { persist, data, latest } = finance;
  const busy = persist.isPending;
  const [before, setBefore] = useState(item);
  const [extras, setExtras] = useState(data?.incomeCategories ?? []);
  const [manage, setManage] = useState(false);
  const [category, setCategory] = useState(item?.category ?? INCOME_CATEGORIES[0]);
  const [source, setSource] = useState(item?.source ?? '');
  const [desc, setDesc] = useState(item?.desc ?? '');
  const [amount, setAmount] = useState(String(item?.value ?? ''));
  const [period, setPeriod] = useState<Period>({
    year: String(item?.year ?? year),
    month: item?.month ?? month,
  });
  const [status, setStatus] = useState(item?.received);
  const [repeat, setRepeat] = useState('once');
  const [until, setUntil] = useState<Period>();
  const [reviewed, setReviewed] = useState(false);
  const categories = [...INCOME_CATEGORIES, ...extras];
  const current = before && latest?.incomes?.find((i) => i.id === before.id);
  const missing = !!before && !current;
  const conflict = persist.error instanceof FinanceConflict;
  const now = new Date();
  const first = index(period);
  const received = status ?? first <= now.getFullYear() * 12 + now.getMonth();
  const step = repeat === 'annual' ? 12 : 1;
  const recurring = repeat !== 'once';
  const limit = until ?? toPeriod(first + step);
  const count = recurring ? Math.floor((index(limit) - first) / step) + 1 : 1;
  const last = first + (count - 1) * step;
  const cents = Math.round(Number(amount) * 100);
  const error = !categories.includes(category)
    ? 'Selecione uma categoria disponível.'
    : !Number.isInteger(Number(period.year)) || Number(period.year) < 1 || Number(period.year) > 9999
      ? 'Informe um ano válido.'
      : recurring &&
          (!Number.isInteger(Number(limit.year)) || Number(limit.year) < 1 || Number(limit.year) > 9999)
        ? 'Informe um ano limite válido.'
        : count < 2 && recurring
          ? 'Escolha um limite que inclua pelo menos uma repetição.'
          : count > maxItems
            ? 'Use até 120 recebimentos por série.'
            : amount && (!Number.isSafeInteger(cents * count) || cents <= 0)
              ? 'Informe um valor positivo em reais.'
              : '';
  const blocked = missing || conflict || !!error;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!data || busy || blocked || !source.trim()) return;
    const income: Income = {
      ...before,
      id: before?.id ?? crypto.randomUUID(),
      category,
      source: source.trim(),
      desc: desc.trim(),
      received,
      value: cents / 100,
      year: Number(period.year),
      month: period.month,
    };
    if (before) {
      persist.mutate({ kind: 'income-edit', before, income }, { onSuccess: () => saved(income) });
      return;
    }
    if (recurring) income.series = crypto.randomUUID();
    const items = Array.from({ length: count }, (_, i) => {
      if (!i) return income;
      const key = first + i * step;
      return {
        ...income,
        id: crypto.randomUUID(),
        year: Math.floor(key / 12),
        month: key % 12,
        received: false,
      };
    });
    persist.mutate({ kind: 'income-add', items }, { onSuccess: () => saved(income) });
  }

  function review() {
    if (current && before) {
      if (category === before.category) setCategory(current.category);
      if (source === before.source) setSource(current.source);
      if (desc === before.desc) setDesc(current.desc);
      if (Number(amount) === before.value) setAmount(String(current.value));
      if (first === before.year * 12 + before.month)
        setPeriod({ year: String(current.year), month: current.month });
      if (received === before.received) setStatus(current.received);
      setBefore(current);
    }
    setExtras(latest?.incomeCategories ?? []);
    finance.rebase();
    setReviewed(true);
  }

  function changed(categories: string[], previous: string, name: string) {
    setExtras(categories);
    if (!previous || category === previous) setCategory(name || INCOME_CATEGORIES[0]);
    // Só a renomeação confirmada pode mudar a referência inicial. Preserve as demais versões contra conflitos.
    if (before && previous === before.category && name) setBefore({ ...before, category: name });
    finance.rebase();
    setManage(false);
  }

  if (manage)
    return (
      <CategoryManager
        finance={finance}
        extras={extras}
        done={changed}
        close={() => {
          persist.reset();
          setManage(false);
        }}
      />
    );
  return (
    <Dialog key="income" title={item ? 'Editar recebimento' : 'Novo recebimento'} close={close} busy={busy}>
      <form onSubmit={submit}>
        <div className={'fields ' + styles.fields}>
          {item?.series && <small>Esta edição vale somente para a ocorrência selecionada.</small>}
          <div>
            <label>
              Categoria
              <select
                name="income-category"
                value={category}
                required
                onChange={(e) => setCategory(e.target.value)}
              >
                {!categories.includes(category) && <option value="">Selecione</option>}
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="subtle"
              disabled={busy || conflict}
              onClick={() => {
                persist.reset();
                setManage(true);
              }}
            >
              Gerenciar categorias
            </button>
            {category === 'Dividendos e juros' && (
              <small>
                Registre apenas valores pagos em conta. Evite duplicar rendimentos que permanecem na carteira.
              </small>
            )}
            {category === 'Outro salário' && (
              <small>Edite o salário principal em Recebimentos. Registre aqui apenas um salário adicional.</small>
            )}
          </div>
          <label>
            Fonte pagadora
            <input
              name="income-source"
              list="income-sources"
              placeholder="Ex. Empresa ou cliente"
              required
              maxLength={100}
              pattern=".*\S.*"
              value={source}
              onChange={(e) => setSource(e.target.value)}
            />
            <datalist id="income-sources">
              {[...new Set(latest?.incomes?.map((i) => i.source))].map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </label>
          <label>
            Descrição
            <input
              name="income-desc"
              maxLength={200}
              placeholder="Opcional"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
            />
          </label>
          <PeriodFields period={period} update={setPeriod} />
          <div className={styles.pair}>
            <label>
              Valor (R$)
              <input
                name="income-value"
                inputMode="decimal"
                type="number"
                min="0.01"
                step="0.01"
                required
                placeholder="0,00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
            <label>
              Situação
              <select
                name="income-status"
                value={received ? 'received' : 'expected'}
                onChange={(e) => setStatus(e.target.value === 'received')}
              >
                <option value="received">Recebido</option>
                <option value="expected">Previsto</option>
              </select>
            </label>
          </div>
          {!received && <small>Valores previstos só entram no saldo quando marcados como recebidos.</small>}
          {!item && (
            <label>
              Repetição
              <select
                name="income-repeat"
                value={repeat}
                onChange={(e) => {
                  setRepeat(e.target.value);
                  setUntil(undefined);
                }}
              >
                <option value="once">Uma vez</option>
                <option value="monthly">Mensal</option>
                <option value="annual">Anual</option>
              </select>
            </label>
          )}
          {recurring && (
            <>
              <PeriodFields end period={limit} update={setUntil} />
              {!error && (
                <div aria-live="polite" className={styles.preview}>
                  <strong>
                    {count} recebimentos{amount ? ' · ' + currency((cents * count) / 100) : ''}
                  </strong>
                  <p>
                    De {formatPeriod(first)} até {formatPeriod(last)}, inclusive.
                  </p>
                  <p>A situação escolhida vale para o primeiro. Os demais ficam previstos.</p>
                </div>
              )}
            </>
          )}
          {error && <p role="alert">{error}</p>}
          {missing ? (
            <p role="alert">Este recebimento foi excluído em outra aba. Feche para atualizar.</p>
          ) : persist.isError ? (
            <div role="alert">
              {finance.message}
              {conflict && (
                <>
                  {current && (
                    <p>
                      Versão atual · {current.category} · {current.source} · {current.desc} ·{' '}
                      {formatPeriod(current.year * 12 + current.month)} · {currency(current.value)} ·{' '}
                      {current.received ? 'Recebido' : 'Previsto'}
                    </p>
                  )}
                  <button type="button" onClick={review}>
                    Revisar com dados atuais
                  </button>
                </>
              )}
            </div>
          ) : (
            reviewed && <p className="notice">Confira o rascunho antes de confirmar as alterações.</p>
          )}
        </div>
        <Actions
          close={close}
          busy={busy}
          disabled={blocked}
          label={reviewed ? 'Confirmar alterações' : 'Salvar'}
        />
      </form>
    </Dialog>
  );
}
