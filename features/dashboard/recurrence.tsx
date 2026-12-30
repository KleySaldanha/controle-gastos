'use client';
import { useState } from 'react';
import { MONTHS } from '@/features/finance/constants';
import { currency } from '@/features/finance/calculations';
import styles from './income-editor.module.css';
export type Period = { month: number; year: string };
export const index = (p: Period) => Number(p.year) * 12 + p.month;
const toPeriod = (i: number) => ({ month: i % 12, year: String(Math.floor(i / 12)) });
export const formatPeriod = (i: number) => MONTHS[i % 12] + ' de ' + Math.floor(i / 12);

const maxItems = 120;

export function PeriodFields({
  period,
  update,
  prefix = 'income',
  end = false,
}: {
  period: Period;
  update: (p: Period) => void;
  end?: boolean;
  prefix?: string;
}) {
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

export function useRecurrence(first: number, amount: string, enabled = true) {
  const [repeat, setRepeat] = useState('once');
  const [until, setUntil] = useState<Period>();
  const step = repeat === 'annual' ? 12 : 1;
  const recurring = enabled && repeat !== 'once';
  const limit = until ?? toPeriod(first + step);
  const count = recurring ? Math.floor((index(limit) - first) / step) + 1 : 1;
  const last = first + (count - 1) * step;
  const cents = Math.round(Number(amount) * 100);
  const error =
    recurring &&
    (!Number.isInteger(Number(limit.year)) || Number(limit.year) < 1 || Number(limit.year) > 9999)
      ? 'Informe um ano limite válido.'
      : count < 2 && recurring
        ? 'Escolha um limite que inclua pelo menos uma repetição.'
        : count > maxItems
          ? 'Use até 120 ocorrências por série.'
          : amount && (!Number.isSafeInteger(cents * count) || cents <= 0)
            ? 'Informe um valor positivo em reais.'
            : '';

  return { repeat, setRepeat, setUntil, recurring, limit, first, last, step, count, amount, cents, error };
}
export function RecurrenceFields({
  plan,
  prefix,
  error,
}: {
  plan: ReturnType<typeof useRecurrence>;
  prefix: 'income' | 'entry';
  error: string;
}) {
  const { repeat, setRepeat, setUntil, recurring, limit, first, last, count, amount, cents } = plan;
  return (
    <>
      <label>
        Repetição
        <select
          name={prefix + '-repeat'}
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
      {recurring && (
        <>
          <PeriodFields end prefix={prefix + '-until'} period={limit} update={setUntil} />
          {!error && (
            <div aria-live="polite" className={styles.preview}>
              <strong>
                {count} {prefix === 'income' ? 'recebimentos' : 'lançamentos'}
                {amount ? ' · ' + currency((cents * count) / 100) : ''}
              </strong>
              <p>
                De {formatPeriod(first)} até {formatPeriod(last)}, inclusive.
              </p>
              <p>A situação escolhida vale para o primeiro. Os demais ficam previstos.</p>
            </div>
          )}
        </>
      )}
    </>
  );
}
