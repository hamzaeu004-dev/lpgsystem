import React, { useMemo, useState } from 'react';
import { FaBook, FaTrash } from 'react-icons/fa';
import toast from 'react-hot-toast';
import CardTable from '../common/CardTable';
import ExcelButton from '../common/ExcelButton';
import { EmptyState, fmt, toolbarInputCls } from '../common/ui';
import { downloadExcel, xNum, xText, fileDate } from '../../utils/excel';
import { can } from '../../utils/permissions';
import { dayLabel, kindInfo, vehicleAPI } from '../../features/vehicles/vehicleAPI';

const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';

/** Cash in (money received for jobs) and cash out (expenses), oldest first */
const ledgerRows = (vehicle) => [
  ...vehicle.incomes.flatMap((i) => i.receipts.map((r) => ({
    key: `r${r.id}`, id: r.id, date: r.payment_date, at: r.created_at, in: Number(r.amount), out: 0,
    text: [i.party_name, i.title, r.note].filter(Boolean).join(' · '), branch: r.branch?.name,
  }))),
  ...vehicle.expenses.map((e) => ({
    key: `e${e.id}`, id: e.id, date: e.expense_date, at: e.created_at, in: 0, out: Number(e.amount),
    text: [kindInfo(e.kind).label, e.title, e.vendor].filter(Boolean).join(' · '), branch: e.branch?.name,
  })),
].sort((a, b) => a.date.localeCompare(b.date) || String(a.at).localeCompare(String(b.at)));

const VehicleLedger = ({ vehicle, onChanged }) => {
  const [month, setMonth] = useState('');

  // A wrong entry: money received is removed from its job, money spent from the expenses
  const remove = async (r) => {
    const what = r.in ? `received money of ${fmt(r.in)}` : `expense of ${fmt(r.out)}`;
    if (!window.confirm(`Delete this ${what}? This cannot be undone.`)) return;
    try {
      toast.success((await (r.in ? vehicleAPI.deleteReceipt(r.id) : vehicleAPI.deleteExpense(r.id))).message);
      onChanged();
    } catch {
      // shown by interceptor
    }
  };

  const { opening, rows, totalIn, totalOut } = useMemo(() => {
    const all = ledgerRows(vehicle);
    // Money before the chosen month becomes the opening balance
    let balance = month ? all.filter((r) => r.date < `${month}-01`).reduce((sum, r) => sum + r.in - r.out, 0) : 0;
    const start = balance;
    const list = all.filter((r) => !month || r.date.startsWith(month)).map((r) => {
      balance += r.in - r.out;
      return { ...r, balance };
    });
    return { opening: start, rows: list, totalIn: list.reduce((s, r) => s + r.in, 0), totalOut: list.reduce((s, r) => s + r.out, 0) };
  }, [vehicle, month]);

  const closing = opening + totalIn - totalOut;
  const money = (n) => (n < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white');

  const exportExcel = () => downloadExcel(`ledger-${vehicle.plate_number.replace(/[^a-z0-9]+/gi, '-')}-${month || fileDate()}`, [{
    name: 'Ledger',
    columns: [
      xText('Date', (r) => r.date),
      xText('Details', (r) => r.text),
      xText('Branch', (r) => r.branch),
      xNum('Cash in', (r) => r.in),
      xNum('Cash out', (r) => r.out),
      xNum('Balance', (r) => r.balance),
    ],
    rows: [...(month ? [{ date: `${month}-01`, text: 'Opening balance', in: 0, out: 0, balance: opening }] : []), ...rows],
  }]);

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-b border-slate-100 dark:border-slate-800">
        <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
          {month && <>Opening {fmt(opening)} · </>}
          In <span className="text-emerald-600 dark:text-emerald-400">{fmt(totalIn)}</span> · Out <span className="text-rose-600 dark:text-rose-400">{fmt(totalOut)}</span> · Balance <span className={money(closing)}>{fmt(closing)}</span>
        </p>
        <div className="flex items-center gap-2">
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} title="Month" className={toolbarInputCls} />
          {month && <button type="button" onClick={() => setMonth('')} className="text-xs font-bold text-rose-600 dark:text-rose-400 cursor-pointer">Clear</button>}
          <ExcelButton onExport={exportExcel} count={rows.length} />
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={FaBook} title="Nothing in the ledger" text="Money received for jobs and the expenses of this vehicle are listed here." />
      ) : (
        <CardTable className="w-full">
          <thead className="bg-slate-50 dark:bg-slate-800/60">
            <tr>
              <th className={thClass}>Date</th>
              <th className={thClass}>Details</th>
              <th className={`${thClass} text-right`}>Cash in</th>
              <th className={`${thClass} text-right`}>Cash out</th>
              <th className={`${thClass} text-right`}>Balance</th>
              {can('vehicles.delete') && <th className={`${thClass} text-right`}>Delete</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((r) => (
              <tr key={r.key}>
                <td className={`${tdClass} whitespace-nowrap`}>{dayLabel(r.date)}</td>
                <td className={`${tdClass} !whitespace-normal`}>
                  {r.text}
                  <p className="text-xs text-slate-400">{r.branch || 'Not in Day Book'}</p>
                </td>
                <td className={`${tdClass} text-right whitespace-nowrap font-bold text-emerald-600 dark:text-emerald-400`}>{r.in ? fmt(r.in) : '-'}</td>
                <td className={`${tdClass} text-right whitespace-nowrap font-bold text-rose-600 dark:text-rose-400`}>{r.out ? fmt(r.out) : '-'}</td>
                <td className={`${tdClass} text-right whitespace-nowrap font-black ${money(r.balance)}`}>{fmt(r.balance)}</td>
                {can('vehicles.delete') && (
                  <td className={`${tdClass} text-right`}>
                    <button type="button" onClick={() => remove(r)} title="Delete this entry" aria-label="Delete this entry"
                      className="p-2 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer">
                      <FaTrash size={12} />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </CardTable>
      )}
    </>
  );
};

export default VehicleLedger;
