'use client';
import { useState, type FormEvent } from 'react';
import { RecurrenceFields, useRecurrence } from './recurrence';
import Link from 'next/link';
import { Actions, Dialog } from '@/features/ui/controls';
import { DEFAULT_CATEGORIES, MONTHS, defaultsToDeposit } from '@/features/finance/constants';
import { currency } from '@/features/finance/calculations';
import {
  FinanceConflict,
  IncomeError,
  InvestmentError,
  investmentReview,
  type FinanceChange,
} from '@/features/finance/finance-changes';
import type { useFinance } from '@/features/finance/use-finance';
import type { Movement, Entry } from '@/types/domain';

export const movements = {
  opening: 'Saldo inicial',
  deposit: 'Aplicação',
  withdraw: 'Resgate',
  closing: 'Saldo final do mês',
};
export type Editor =
  | { kind: 'salary'; month?: number }
  | { kind: 'add'; cat?: string; month?: number; movement?: Movement; asset?: string }
  | { kind: 'edit' | 'delete'; entry: Entry };
function entryId() {
  const [high, low] = crypto.getRandomValues(new Uint32Array(2));
  return (high & 0xfffff) * 2 ** 32 + low + 1;
}

export function Editors({
  editor,
  finance,
  year,
  month,
  close,
  saved,
}: {
  editor: Editor;
  finance: ReturnType<typeof useFinance>;
  year: number;
  month: number;
  close: () => void;
  saved: () => void;
}) {
  const { persist, data, latest } = finance;
  const item = 'entry' in editor ? editor.entry : undefined;
  const categories = data?.categories ?? DEFAULT_CATEGORIES;
  const available = categories.filter((c) => c.subcats.length);
  const [cat, setCat] = useState(
    item?.catId ?? (editor.kind === 'add' ? editor.cat : undefined) ?? available[0]?.id ?? '',
  );
  // Somente novos lançamentos sem um tipo escolhido seguem a categoria.
  const [chosenMovement, setMovement] = useState<Movement | '' | undefined>(
    editor.kind === 'add' ? editor.movement : (item?.movement ?? ''),
  );
  const [asset, setAsset] = useState(item?.asset ?? (editor.kind === 'add' ? editor.asset : undefined) ?? '');
  const [salaryPending, setSalaryPending] = useState(!!data?.salaryPending?.[year]?.[month]);
  const [scope, setScope] = useState('month');
  const [reviewed, setReviewed] = useState(false);
  const [amount, setAmount] = useState(
    String(item?.value ?? (editor.kind === 'salary' ? (data?.salary[year]?.[month] ?? '') : '')),
  );
  const [desc, setDesc] = useState(item?.desc ?? '');
  const [sub, setSub] = useState(item?.subcat ?? available.find((c) => c.id === cat)?.subcats[0] ?? '');
  const [period, setPeriod] = useState(
    item?.month ?? (editor.kind === 'add' ? editor.month : undefined) ?? month,
  );
  const selected = available.find((c) => c.id === cat);
  const movement = chosenMovement ?? (defaultsToDeposit(selected) ? 'deposit' : '');
  const [planned, setPlanned] = useState(!!item?.pending);
  const repeatable = movement !== 'opening' && movement !== 'closing';
  const canRepeat = editor.kind === 'add' && repeatable;
  const plan = useRecurrence(year * 12 + period, amount, canRepeat);
  const repeatError = plan.recurring ? plan.error : '';
  const [pending, setPending] = useState<{ change: FinanceChange; warnings: string[] }>();
  const [previewError, setPreviewError] = useState('');
  const busy = persist.isPending;
  const conflict = persist.error instanceof FinanceConflict;
  const current = latest?.entries.find((e) => e.id === item?.id);
  const salary = editor.kind === 'salary',
    deleting = editor.kind === 'delete';
  const months = scope === 'year' ? MONTHS.map((_, i) => i) : [month];
  const existing = months.filter((i) => data?.salary[year]?.[i] !== undefined);
  const missing = !!item && !current;
  const changedMonths = months.filter(
    (i) =>
      latest?.salary[year]?.[i] !== data?.salary[year]?.[i] ||
      !!latest?.salaryPending?.[year]?.[i] !== !!data?.salaryPending?.[year]?.[i],
  );
  const blocked = !salary && !deleting && (!!repeatError || !selected || !selected.subcats.includes(sub));
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!data || busy || conflict || missing || blocked) return;
    const before = data.entries.find((e) => e.id === item?.id);
    const value = Number(amount);
    let change: FinanceChange;
    if (salary)
      change = {
        kind: 'salary',
        value,
        year,
        months,
        pending: salaryPending,
        beforePending: data.salaryPending?.[year] ?? {},
        before: data.salary[year] ?? {},
      };
    else if (deleting && before) change = { kind: 'delete', before };
    else {
      const entry = {
        id: item?.id ?? entryId(),
        pending: repeatable && planned,
        year: item?.year ?? year,
        movement,
        asset: movement ? asset.trim() : '',
        month: period,
        catId: cat,
        subcat: sub,
        desc: desc.trim(),
        value,
      };
      if (plan.recurring) {
        change = {
          kind: 'add-series',
          entry: { ...entry, series: crypto.randomUUID() },
          step: plan.step,
          ids: Array.from({ length: plan.count }, (_, i) => (i ? entryId() : entry.id)),
        };
      } else change = before ? { kind: 'edit', before, entry } : { kind: 'add', entry };
    }
    setPreviewError('');
    try {
      const review = investmentReview(data, change, DEFAULT_CATEGORIES);
      if (review) {
        setPending({ change: { ...change, confirmation: review.token }, warnings: review.warnings });
        return;
      }
    } catch (error) {
      if (!(
        error instanceof IncomeError ||
        error instanceof InvestmentError ||
        error instanceof FinanceConflict
      ))
        throw error;
      setPreviewError(error.message);
      return;
    }
    persist.mutate(change, { onSuccess: saved });
  }
  function review() {
    if (item && current) {
      if (movement === (item.movement ?? '') && asset === (item.asset ?? '')) {
        setMovement(current.movement ?? '');
        setAsset(current.asset ?? '');
      }
      if (desc === item.desc) setDesc(current.desc);
      if (Number(amount) === item.value) setAmount(String(current.value));
      if (planned === !!item.pending) setPlanned(!!current.pending);
      if (period === item.month) setPeriod(current.month);
      if (cat === item.catId && sub === item.subcat) {
        setCat(current.catId);
        setSub(current.subcat);
      }
    }
    if (salary && salaryPending === !!data?.salaryPending?.[year]?.[month])
      setSalaryPending(!!latest?.salaryPending?.[year]?.[month]);
    finance.rebase();
    setReviewed(true);
  }
  if (pending) {
    const back = () => setPending(undefined);
    return (
      <Dialog key="review" title="Confira o impacto na carteira" close={back} busy={busy}>
        <div className="fields">
          <p>Confira os valores com o extrato antes de confirmar {deleting ? 'a exclusão' : 'a gravação'}.</p>
          <ul className="investment-warnings">
            {pending.warnings.map((warning, index) => (
              <li key={index}>{warning}</li>
            ))}
          </ul>
        </div>
        <footer className="actions">
          <button type="button" data-initial disabled={busy} onClick={back}>
            Voltar
          </button>
          <button
            type="button"
            className={deleting ? 'danger' : 'primary'}
            disabled={busy}
            onClick={() => persist.mutate(pending.change, { onSuccess: saved, onError: back })}
          >
            {busy ? 'Aguarde…' : deleting ? 'Confirmar exclusão' : 'Confirmar e salvar'}
          </button>
        </footer>
      </Dialog>
    );
  }
  return (
    <Dialog
      title={
        salary
          ? 'Definir salário'
          : deleting
            ? 'Excluir lançamento?'
            : item
              ? 'Editar lançamento'
              : 'Novo lançamento'
      }
      close={close}
      busy={busy}
    >
      <form onSubmit={submit}>
        <div className="fields">
          {salary ? (
            <>
              <label>
                Situação
                <select
                  value={salaryPending ? 'pending' : 'received'}
                  onChange={(e) => setSalaryPending(e.target.value === 'pending')}
                >
                  <option value="pending">Previsto</option>
                  <option value="received">Recebido</option>
                </select>
              </label>
              <label>
                Aplicar em
                <select value={scope} onChange={(e) => setScope(e.target.value)}>
                  <option value="month">
                    {MONTHS[month]} de {year}
                  </option>
                  <option value="year">Todos os 12 meses de {year}</option>
                </select>
              </label>
              {scope === 'year' && (
                <p className="notice">
                  O valor e a situação serão repetidos nos 12 meses de {year}.
                  {existing.length > 0 &&
                    ' Substituirá valores de ' + existing.map((m) => MONTHS[m]).join(', ') + '.'}
                </p>
              )}
            </>
          ) : deleting ? (
            <p>
              Remover{' '}
              <strong>
                {current?.movement
                  ? movements[current.movement] + ' · ' + current.asset
                  : current?.desc || current?.subcat}
              </strong>{' '}
              de {currency(current?.value ?? 0)} em {MONTHS[period]} de {year}? Esta ação não pode ser
              desfeita.
            </p>
          ) : (
            <>
              <label>
                Categoria
                <select
                  required
                  value={cat}
                  onChange={(e) => {
                    setCat(e.target.value);
                    setSub(available.find((c) => c.id === e.target.value)?.subcats[0] ?? '');
                  }}
                >
                  {!selected && <option value="">Selecione</option>}
                  {available.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Subcategoria
                <select value={sub} required onChange={(e) => setSub(e.target.value)}>
                  {blocked && <option value="">Selecione</option>}
                  {selected?.subcats.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              {blocked && (
                <p role="alert">
                  Selecione uma subcategoria disponível ou{' '}
                  <Link href="/categorias">gerencie as categorias</Link>.
                </p>
              )}
              <label>
                Tipo de lançamento
                <select value={movement} onChange={(e) => setMovement(e.target.value as Movement | '')}>
                  <option value="">Lançamento comum</option>
                  {Object.entries(movements).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              {!movement && defaultsToDeposit(selected) && (
                <button type="button" className="subtle" onClick={() => setMovement('deposit')}>
                  Marcar como aplicação
                </button>
              )}
              {movement && (
                <>
                  <label>
                    Investimento
                    <input
                      required
                      list="assets"
                      maxLength={80}
                      pattern=".*\S.*"
                      placeholder="Ex. CDB Banco A"
                      value={asset}
                      onChange={(e) => setAsset(e.target.value)}
                    />
                    <datalist id="assets">
                      {[...new Set(data?.entries.map((e) => e.asset).filter(Boolean))].map((a) => (
                        <option key={a} value={a} />
                      ))}
                    </datalist>
                  </label>
                  <p className="hint">
                    {movement === 'deposit'
                      ? selected?.isExpense
                        ? 'Esta aplicação também conta como despesa no orçamento.'
                        : 'Esta aplicação fica fora das despesas.'
                      : movement === 'closing'
                        ? 'Informe o saldo total após todas as movimentações do mês. Para corrigir, edite este registro.'
                        : movement === 'opening'
                          ? 'Informe o saldo antes das movimentações do primeiro mês.'
                          : 'O resgate reduz o investimento sem alterar o salário ou as despesas.'}
                  </p>
                </>
              )}
              <label>
                Descrição
                <input placeholder="Opcional" value={desc} onChange={(e) => setDesc(e.target.value)} />
              </label>
            </>
          )}
          {!deleting && (
            <label>
              {salary ? 'Salário mensal' : 'Valor'} (R$)
              <input
                inputMode="decimal"
                type="number"
                required
                min={salary || movement === 'closing' ? '0' : '0.01'}
                step="0.01"
                placeholder="0,00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
          )}
          {!salary && !deleting && (
            <label>
              Mês de {item?.year ?? year}
              <select value={period} onChange={(e) => setPeriod(Number(e.target.value))}>
                {MONTHS.map((m, i) => (
                  <option key={m} value={i}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!salary && !deleting && repeatable && (
            <label>
              Situação
              <select
                name="entry-status"
                value={planned ? 'expected' : 'done'}
                onChange={(e) => setPlanned(e.target.value === 'expected')}
              >
                <option value="done">Realizado</option>
                <option value="expected">Previsto</option>
              </select>
            </label>
          )}
          {canRepeat && <RecurrenceFields prefix="entry" plan={plan} error={repeatError} />}
          {repeatError && <p role="alert">{repeatError}</p>}
          {item?.series && <small>Apenas esta ocorrência será alterada.</small>}
          {previewError && <p role="alert">{previewError}</p>}
          {missing ? (
            <p role="alert">Este lançamento foi excluído em outra aba. Feche para atualizar a lista.</p>
          ) : persist.isError ? (
            <div role="alert">
              {finance.message}
              {conflict && (
                <>
                  <p>
                    {salary
                      ? changedMonths
                          .map(
                            (m) =>
                              MONTHS[m] +
                              ': ' +
                              currency(latest?.salary[year]?.[m] ?? 0) +
                              (latest?.salaryPending?.[year]?.[m] ? ' (previsto)' : ' (recebido)'),
                          )
                          .join(' · ')
                      : current
                        ? 'Versão atual: ' +
                          (current.desc || current.subcat) +
                          ' · ' +
                          current.subcat +
                          ' · ' +
                          MONTHS[current.month] +
                          ' · ' +
                          currency(current.value)
                        : 'As categorias mudaram.'}
                  </p>
                  <button type="button" onClick={review}>
                    Revisar com dados atuais
                  </button>
                </>
              )}
            </div>
          ) : (
            reviewed && <p className="notice">Confira o rascunho antes de confirmar a nova gravação.</p>
          )}
        </div>
        <Actions
          close={close}
          busy={busy}
          danger={deleting}
          disabled={missing || conflict || blocked}
          label={deleting ? 'Excluir' : reviewed ? 'Confirmar alterações' : 'Salvar'}
        />
      </form>
    </Dialog>
  );
}
