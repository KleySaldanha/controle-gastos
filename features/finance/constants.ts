import type { Category } from '@/types/domain';

export const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

// Documentos anteriores à preferência mantêm o padrão pelo ID, mesmo após renomear.
export function defaultsToDeposit(category?: Category) {
  return category?.defaultDeposit ?? ['reserve', 'goals', 'invest'].includes(category?.id ?? '');
}

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'fixed', name: 'Gastos Fixos', color: '#534AB7', bg: '#EEEDFE', isExpense: true, subcats: ['Energia', 'Internet Móvel', 'Internet Fibra', 'Plano de Saúde', 'IPVA', 'Alimentação'] },
  { id: 'variable', name: 'Gastos Variáveis', color: '#D85A30', bg: '#FAECE7', isExpense: true, subcats: ['Cartão', 'Lazer', 'Férias', 'Gastos Pessoais'] },
  { id: 'reserve', name: 'Reserva Financeira', color: '#185FA5', bg: '#E6F1FB', isExpense: true, subcats: ['Emergência', 'Aposentadoria', 'Investimentos'] },
  { id: 'goals', name: 'Objetivos', color: '#0891B2', bg: '#E0F4F8', isExpense: true, subcats: ['Carro', 'Estudos'] },
  { id: 'invest', name: 'Investimentos', color: '#1D9E75', bg: '#E1F5EE', isExpense: false, subcats: ['Porquinho', 'Investimentos', 'Bitcoin', 'Caixinhas/Poupança'] },
];

export const INCOME_CATEGORIES: string[] = [
  'Trabalho extra',
  'Aluguel',
  'Comissões',
  '13º salário',
  'Férias',
  'Participação nos lucros',
  'Dividendos e juros',
  'Salário',
  'Outro salário',
  'Outros',
];
