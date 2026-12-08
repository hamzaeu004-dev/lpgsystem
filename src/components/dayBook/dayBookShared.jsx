import React from 'react';
import { format } from 'date-fns';
import { Badge, fmt } from '../common/ui';
import { PAYMENT_METHODS } from '../../utils/constants';
import CardTable from '../common/CardTable';

export const STATUS = {
  sent: { label: 'Waiting approval', tone: 'amber' },
  review: { label: 'Sent back for review', tone: 'rose' },
  approved: { label: 'Approved', tone: 'emerald' },
};

// isMain: the main branch's day is just "Closed" (it is never sent for approval)
export const StatusBadge = ({ status, isMain = false }) => {
  const s = isMain && status === 'approved' ? { label: 'Closed', tone: 'emerald' } : STATUS[status] || { label: 'Open', tone: 'slate' };
  return <Badge tone={s.tone}>{s.label}</Badge>;
};

export const methodLabel = (m) => (m === 'credit' ? 'Credit' : PAYMENT_METHODS.find((p) => p.value === m)?.label || m);

export const dayLabel = (date) => (date ? format(new Date(`${date}T00:00:00`), 'EEE, dd MMM yyyy') : '');

// Difference text: matched / short / more
export const DiffText = ({ value, className = '' }) => {
  const n = Number(value || 0);
  if (Math.abs(n) < 0.01) return <span className={`text-emerald-600 dark:text-emerald-400 font-bold ${className}`}>Matched</span>;
  return (
    <span className={`font-bold ${n < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'} ${className}`}>
      {fmt(Math.abs(n))} {n < 0 ? 'short' : 'more'}
    </span>
  );
};

// Small figure box
export const Figure = ({ label, value, tone = '' }) => (
  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 px-3 py-2.5">
    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
    <p className={`text-sm font-black tabular-nums mt-0.5 ${tone || 'text-slate-900 dark:text-white'}`}>{value}</p>
  </div>
);

// Entries of the day: in = green, out = red, credit (not paid yet, not cash) = amber; non-cash rows are marked
export const EntriesTable = ({ entries }) => {
  if (!entries?.length) {
    return <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">No money entries on this day.</p>;
  }
  return (
    <div className="overflow-x-auto max-h-80 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800">
      <CardTable className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
        <thead className="bg-slate-50 dark:bg-slate-800/60 uppercase text-[10px] tracking-wider text-slate-500 dark:text-slate-400 sticky top-0">
          <tr>
            <th className="px-3 py-2">Time</th>
            <th className="px-3 py-2">Entry</th>
            <th className="px-3 py-2">Party</th>
            <th className="px-3 py-2">Method</th>
            <th className="px-3 py-2 text-right">In</th>
            <th className="px-3 py-2 text-right">Out</th>
            <th className="px-3 py-2 text-right" title="Sold on credit: not received, not in the drawer">Credit</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {entries.map((e, i) => (
            <tr key={i} className={e.method !== 'cash' ? 'opacity-70' : ''}>
              <td className="px-3 py-2 whitespace-nowrap tabular-nums text-slate-500">{e.time ? format(new Date(e.time), 'hh:mm a') : '-'}</td>
              <td className="px-3 py-2 whitespace-nowrap">
                <span className="font-semibold text-slate-900 dark:text-white">{e.kind}</span>
                {e.ref && <span className="font-mono text-[10px] text-slate-400"> · {e.ref}</span>}
              </td>
              <td className="px-3 py-2 max-w-[160px] truncate">{e.party || '-'}</td>
              <td className="px-3 py-2 whitespace-nowrap">
                {methodLabel(e.method)}
                {e.method !== 'cash' && e.method !== 'credit' && <span className="text-[10px] text-slate-400"> (not in drawer)</span>}
              </td>
              <td className="px-3 py-2 text-right tabular-nums font-bold text-emerald-600 dark:text-emerald-400">{e.direction === 'in' ? fmt(e.amount) : ''}</td>
              <td className="px-3 py-2 text-right tabular-nums font-bold text-rose-600 dark:text-rose-400">{e.direction === 'out' ? fmt(e.amount) : ''}</td>
              <td className="px-3 py-2 text-right tabular-nums font-bold text-amber-600 dark:text-amber-400">{e.direction === 'credit' ? fmt(e.amount) : ''}</td>
            </tr>
          ))}
        </tbody>
      </CardTable>
    </div>
  );
};

// Saved totals of a sent day book (for the main branch the hand-over is cash taken out by the owner / bank)
export const BookFigures = ({ book, isMain = false }) => (
  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
    <Figure label="Opening cash" value={fmt(book.opening_cash)} />
    <Figure label="Cash in" value={fmt(book.cash_in)} tone="text-emerald-600 dark:text-emerald-400" />
    <Figure label="Cash out" value={fmt(book.cash_out)} tone="text-rose-600 dark:text-rose-400" />
    <Figure label="Cash should be" value={fmt(book.expected_cash)} />
    <Figure label="Counted cash" value={fmt(book.counted_cash)} />
    <Figure label="Difference" value={<DiffText value={book.difference} />} />
    <Figure label={isMain ? 'Taken out (owner / bank)' : 'Given to main branch'} value={fmt(book.handed_over)} />
    <Figure label={isMain ? "Next day's opening" : 'Kept in branch'} value={fmt(book.kept_cash)} />
  </div>
);
