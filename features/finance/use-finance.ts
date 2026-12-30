'use client';

import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { FinanceDocument } from '@/types/domain';
import { IncomeError, InvestmentError, FinanceConflict, type FinanceChange } from './finance-changes';
import { saveFinance, watchFinance } from './finance-repository';

// O componente pai usa a UID como key para descartar rascunhos ao trocar de conta.
export function useFinance(uid: string | undefined) {
  const [data, setData] = useState<FinanceDocument>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [original, setOriginal] = useState<FinanceDocument>();
  useEffect(() => {
    if (!uid) return;
    return watchFinance(uid, setData, () => setFailed(true));
  }, [uid, attempt]);

  const persist = useMutation({
    mutationFn: (change: FinanceChange) => {
      if (!uid || failed) throw Error('Sessão indisponível.');
      return saveFinance(uid, change);
    },
    networkMode: 'always',
    retry: false,
  });

  return {
    data: original ?? data,
    latest: data,
    rebase: () => {
      persist.reset();
      setOriginal(data);
    },
    failed,
    retry: () => {
      setData(undefined);
      setOriginal(undefined);
      setFailed(false);
      setAttempt((n) => n + 1);
    },
    begin: () => {
      persist.reset();
      setOriginal(data);
    },
    end: () => setOriginal(undefined),
    persist,
    message:
      persist.error instanceof FinanceConflict ||
      persist.error instanceof InvestmentError ||
      persist.error instanceof IncomeError
        ? persist.error.message
        : 'Não foi possível salvar. Confira a conexão e tente novamente.',
  };
}
