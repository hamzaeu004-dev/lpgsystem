import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FaHistory, FaTrash } from 'react-icons/fa';
import { Badge, Modal, fmt } from '../common/ui';
import { payrollAPI } from '../../features/payroll/payrollAPI';
import { dayLabel, monthLabel } from '../../features/vehicles/vehicleAPI';
import { can } from '../../utils/permissions';

/** Every advance and salary of one staff member */
const StaffHistory = ({ staff, onClose, onChanged }) => {
  const [data, setData] = useState(null);

  const load = useCallback(() => {
    payrollAPI.getById(staff.id).then((res) => setData(res.data)).catch(() => {}); // message shown by interceptor
  }, [staff.id]);
  useEffect(() => load(), [load]);

  const remove = async (p) => {
    if (!window.confirm(`Delete this ${p.type} of ${fmt(p.amount)}? This cannot be undone.`)) return;
    try {
      await payrollAPI.deletePayment(p.id);
      toast.success('Payment deleted.');
      load();
      onChanged();
    } catch {
      // shown by interceptor
    }
  };

  return (
    <Modal title={staff.name} subtitle={data ? `Advance left: ${fmt(data.advance_balance)}` : 'History'} icon={FaHistory} onClose={onClose} maxWidth="max-w-lg">
      {!data ? (
        <p className="p-4 text-center text-sm text-slate-500">Loading...</p>
      ) : data.payments.length === 0 ? (
        <p className="p-4 text-center text-sm text-slate-500">No payment yet.</p>
      ) : (
        <div className="space-y-2 max-h-[65vh] overflow-y-auto">
          {data.payments.map((p) => (
            <div key={p.id} className="flex items-start justify-between gap-3 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
              <div className="min-w-0">
                <p className="text-sm font-bold flex items-center gap-2">
                  <Badge tone={p.type === 'advance' ? 'amber' : 'emerald'}>{p.type === 'advance' ? 'Advance' : `Salary ${monthLabel(p.salary_month)}`}</Badge>
                  {fmt(p.amount)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {[dayLabel(p.payment_date), p.branch?.name,
                    Number(p.advance_deducted) && `Advance cut ${fmt(p.advance_deducted)}`,
                    Number(p.bonus) && `Bonus ${fmt(p.bonus)}`,
                    Number(p.deduction) && `Deduction ${fmt(p.deduction)}`,
                    p.note].filter(Boolean).join(' · ')}
                </p>
              </div>
              {can('payroll.delete') && (
                <button type="button" onClick={() => remove(p)} title="Delete" className="p-1.5 text-rose-600 cursor-pointer shrink-0"><FaTrash /></button>
              )}
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
};

export default StaffHistory;
