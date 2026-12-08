import { format } from 'date-fns';
import { PAYMENT_METHODS } from '../../utils/constants';

export const MILK_TYPES = [
  { value: 'cow', label: 'Cow' },
  { value: 'buffalo', label: 'Buffalo' },
];

export const typeLabel = (value) => MILK_TYPES.find((t) => t.value === value)?.label || '';
export const shiftLabel = (value) => ({ morning: 'Morning', evening: 'Evening' }[value] || '');
export const methodLabel = (value) => PAYMENT_METHODS.find((m) => m.value === value)?.label || value;

export const today = () => format(new Date(), 'yyyy-MM-dd');
// Before 2 PM is the morning milk
export const currentShift = () => (new Date().getHours() < 14 ? 'morning' : 'evening');
// "2026-12-07" -> "07 Dec 2026"
export const dateLabel = (value) => (value ? format(new Date(`${value}T00:00:00`), 'dd MMM yyyy') : '');

// 12.5 -> "12.5 kg"
export const kg = (n) => `${(Number(n) || 0).toLocaleString('en-PK', { maximumFractionDigits: 3 })} kg`;

// Shared look of the milk pages (same as the other list pages)
export const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
export const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';
export const filterClass =
  'px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none';
export const tableBoxClass = 'bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto';
export const outlineBtnClass =
  'inline-flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap';
export const editBtnClass =
  'p-2 rounded-lg border cursor-pointer transition-colors border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800';
export const deleteBtnClass =
  'p-2 rounded-lg border cursor-pointer transition-colors border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40';
