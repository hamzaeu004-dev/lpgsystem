import React, { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { FaEdit, FaHandHoldingUsd, FaHistory, FaMoneyBillWave, FaPlus, FaTrash, FaUsers } from 'react-icons/fa';
import PayForm from '../payroll/PayForm';
import StaffForm from '../payroll/StaffForm';
import StaffHistory from '../payroll/StaffHistory';
import CardTable from '../common/CardTable';
import ExcelButton from '../common/ExcelButton';
import { Badge, EmptyState, Panel, StatCard, fmt, tdCls, thCls, toolbarInputCls } from '../common/ui';
import { payrollAPI } from '../../features/payroll/payrollAPI';
import { downloadExcel, fileDate, xNum, xText } from '../../utils/excel';
import { can } from '../../utils/permissions';

const iconBtn = 'p-2 rounded-lg cursor-pointer';

/** Staff, their monthly salary and advances */
const Payroll = () => {
  const [month, setMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [data, setData] = useState(null);
  const [form, setForm] = useState(undefined); // undefined = closed, null = new, staff = edit
  const [pay, setPay] = useState(null);        // { staff, type }
  const [history, setHistory] = useState(null);

  const load = useCallback(() => {
    payrollAPI.getAll(month)
      .then((res) => setData(res.data))
      .catch(() => {}); // message shown by interceptor
  }, [month]);
  useEffect(() => load(), [load]);

  if (!data) return <p className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">Loading payroll...</p>;

  const { summary, staff } = data;
  const newButton = can('payroll.create') && (
    <button onClick={() => setForm(null)} className="btn-primary flex items-center gap-2 text-sm cursor-pointer whitespace-nowrap">
      <FaPlus size={12} /> Add Staff
    </button>
  );

  const remove = async (s) => {
    if (!window.confirm(`Delete "${s.name}"? This cannot be undone.`)) return;
    try {
      await payrollAPI.delete(s.id);
      toast.success('Staff deleted.');
      load();
    } catch {
      // shown by interceptor
    }
  };

  const exportExcel = () => downloadExcel(`payroll-${month}-${fileDate()}`, [{
    name: 'Payroll',
    columns: [
      xText('Name', (s) => s.name), xText('Post', (s) => s.designation), xText('Branch', (s) => s.branch?.name),
      xNum('Salary', (s) => s.month.salary), xNum('Bonus', (s) => s.month.bonus), xNum('Deduction', (s) => s.month.deduction),
      xNum('Advance cut', (s) => s.month.advance_deducted), xNum('Paid', (s) => s.month.paid),
      xNum('Left', (s) => s.month.remaining), xNum('Advance with staff', (s) => s.advance_balance),
    ],
    rows: staff,
  }]);

  return (
    <div className="space-y-6 fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">Payroll</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">Staff salary and advance, month by month.</p>
        </div>
        <div className="page-actions flex gap-3">
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className={toolbarInputCls} aria-label="Month" />
          <ExcelButton onExport={exportExcel} count={staff.length} />
          {newButton}
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <StatCard icon={FaUsers} valueClass="sm:!text-xl" label="Salary of the month" value={fmt(summary.payable)} hint={`${summary.staff} staff working`} />
        <StatCard icon={FaMoneyBillWave} tone="emerald" valueClass="sm:!text-xl" label="Paid" value={fmt(summary.paid)} hint={`Advance cut ${fmt(summary.advance_deducted)}`} />
        <StatCard icon={FaMoneyBillWave} tone="rose" valueClass="sm:!text-xl" label="Left to pay" value={fmt(summary.remaining)} />
        <StatCard icon={FaHandHoldingUsd} tone="amber" valueClass="sm:!text-xl" label="Advance with staff" value={fmt(summary.advance_balance)} hint="Not cut yet" />
      </div>

      <Panel title={`Staff (${staff.length})`} bodyClass="overflow-x-auto">
        {staff.length === 0 ? (
          <EmptyState icon={FaUsers} title="No staff yet" text="Add your staff with their monthly salary." action={newButton} />
        ) : (
          <CardTable className="w-full">
            <thead className="text-left text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className={thCls}>Staff</th>
                <th className={thCls}>Salary</th>
                <th className={thCls}>Paid</th>
                <th className={thCls}>Left</th>
                <th className={thCls}>Advance</th>
                <th className={thCls}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {staff.map((s) => (
                <tr key={s.id} className="border-t border-slate-100 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-200">
                  <td className={tdCls}>
                    <span className="font-bold">{s.name}</span> {!s.status && <Badge tone="slate">Left</Badge>}
                    <p className="text-xs text-slate-400">{[s.designation, s.branch?.name, s.phone].filter(Boolean).join(' · ')}</p>
                  </td>
                  <td className={tdCls}>{fmt(s.month.salary)}</td>
                  <td className={tdCls}>{fmt(s.month.paid + s.month.advance_deducted)}</td>
                  <td className={`${tdCls} font-bold ${s.month.remaining > 0 ? 'text-rose-600 dark:text-rose-400' : ''}`}>{fmt(s.month.remaining)}</td>
                  <td className={tdCls}>{fmt(s.advance_balance)}</td>
                  <td className={tdCls}>
                    <div className="flex items-center gap-1">
                      {can('payroll.create') && s.month.remaining > 0 && (
                        <button onClick={() => setPay({ staff: s, type: 'salary' })} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white cursor-pointer">Pay</button>
                      )}
                      {can('payroll.create') && s.status && (
                        <button onClick={() => setPay({ staff: s, type: 'advance' })} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 text-white cursor-pointer">Advance</button>
                      )}
                      <button onClick={() => setHistory(s)} title="History" className={`${iconBtn} text-slate-500`}><FaHistory /></button>
                      {can('payroll.update') && <button onClick={() => setForm(s)} title="Edit" className={`${iconBtn} text-blue-600`}><FaEdit /></button>}
                      {can('payroll.delete') && <button onClick={() => remove(s)} title="Delete" className={`${iconBtn} text-rose-600`}><FaTrash /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </CardTable>
        )}
      </Panel>

      {form !== undefined && <StaffForm staff={form} onClose={() => setForm(undefined)} onSaved={() => { setForm(undefined); load(); }} />}
      {pay && <PayForm staff={pay.staff} type={pay.type} month={month} onClose={() => setPay(null)} onSaved={() => { setPay(null); load(); }} />}
      {history && <StaffHistory staff={history} onClose={() => setHistory(null)} onChanged={load} />}
    </div>
  );
};

export default Payroll;
