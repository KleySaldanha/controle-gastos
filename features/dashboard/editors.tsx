'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Actions, Dialog } from '@/features/ui/controls';
import { DEFAULT_CATEGORIES, MONTHS } from '@/features/finance/constants';
import { currency } from '@/features/finance/calculations';
import { FinanceConflict, type FinanceChange } from '@/features/finance/finance-changes';
import type { useFinance } from '@/features/finance/use-finance';
import type { Entry } from '@/types/domain';

export type Editor =
  { kind: 'salary' } | { kind: 'add'; cat?: string } | { kind: 'edit' | 'delete'; entry: Entry };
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
  const [scope, setScope] = useState('month');
  const [reviewed, setReviewed] = useState(false);
  const [amount, setAmount] = useState(
    String(item?.value ?? (editor.kind === 'salary' ? (data?.salary[year]?.[month] ?? '') : '')),
  );
  const [desc, setDesc] = useState(item?.desc ?? '');
  const [sub, setSub] = useState(item?.subcat ?? available.find((c) => c.id === cat)?.subcats[0] ?? '');
  const [period, setPeriod] = useState(item?.month ?? month);
  const selected = available.find((c) => c.id === cat);
  const busy = persist.isPending;
  const conflict = persist.error instanceof FinanceConflict;
  const current = latest?.entries.find((e) => e.id === item?.id);
  const salary = editor.kind === 'salary',
    deleting = editor.kind === 'delete';
  const months = scope === 'year' ? MONTHS.map((_, i) => i) : [month];
  const existing = months.filter((i) => data?.salary[year]?.[i] !== undefined);
  const missing = !!item && !current;
  const changedMonths = months.filter((i) => latest?.salary[year]?.[i] !== data?.salary[year]?.[i]);
  const blocked = !salary && !deleting && (!selected || !selected.subcats.includes(sub));
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!data || busy || conflict || missing || blocked) return;
    const before = data.entries.find((e) => e.id === item?.id);
    const value = Number(amount);
    let change: FinanceChange;
    if (salary) change = { kind: 'salary', value, year, months, before: data.salary[year] ?? {} };
    else if (deleting && before) change = { kind: 'delete', before };
    else {
      const [high, low] = crypto.getRandomValues(new Uint32Array(2));
      const entry = {
        id: item?.id ?? (high & 0xfffff) * 2 ** 32 + low + 1,
        year,
        month: period,
        catId: cat,
        subcat: sub,
        desc: desc.trim(),
        value,
      };
      change = before ? { kind: 'edit', before, entry } : { kind: 'add', entry };
    }
    persist.mutate(change, { onSuccess: saved });
  }
  function review() {
    if (item && current) {
      if (desc === item.desc) setDesc(current.desc);
      if (Number(amount) === item.value) setAmount(String(current.value));
      if (period === item.month) setPeriod(current.month);
      if (cat === item.catId && sub === item.subcat) {
        setCat(current.catId);
        setSub(current.subcat);
      }
    }
    finance.rebase();
    setReviewed(true);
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
                  O valor mensal será repetido nos 12 meses de {year}.
                  {existing.length > 0 &&
                    ' Substituirá valores de ' + existing.map((m) => MONTHS[m]).join(', ') + '.'}
                </p>
              )}
            </>
          ) : deleting ? (
            <p>
              Remover <strong>{current?.desc || current?.subcat}</strong> de{' '}
              {currency(current?.value ?? 0)} em {MONTHS[period]} de {year}? Esta ação não pode ser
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
                min={salary ? '0' : '0.01'}
                step="0.01"
                placeholder="0,00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
          )}
          {!salary && !deleting && (
            <label>
              Mês de {year}
              <select value={period} onChange={(e) => setPeriod(Number(e.target.value))}>
                {MONTHS.map((m, i) => (
                  <option key={m} value={i}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
          )}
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
                          .map((m) => MONTHS[m] + ': ' + currency(latest?.salary[year]?.[m] ?? 0))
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
