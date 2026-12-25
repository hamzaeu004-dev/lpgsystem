import React, { useCallback, useState } from 'react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { FaHandHoldingUsd, FaMoneyBillWave } from 'react-icons/fa';
import MoneyFields from '../vehicles/MoneyFields';
import { Field, Modal, ModalActions, fmt, inputCls } from '../common/ui';
import { payrollAPI } from '../../features/payroll/payrollAPI';

/** Give an advance, or pay the salary of a month (the advance can be cut from it) */
const PayForm = ({ staff, type, month, onClose, onSaved }) => {
  const salary = type === 'salary';
  const balance = Number(staff.advance_balance) || 0;
  const remaining = Number(staff.month.remaining) || 0;
  const cutNow = salary ? Math.min(balance, remaining) : 0;

  const [form, setForm] = useState({
    amount: salary ? remaining - cutNow : '',
    advance_deducted: cutNow || '',
    bonus: '',
    deduction: '',
    branch_id: staff.branch_id ? String(staff.branch_id) : '',
    payment_method: 'cash',
    payment_date: format(new Date(), 'yyyy-MM-dd'),
    note: '',
  });
  const [saving, setSaving] = useState(false);
  const change = useCallback((key, value) => setForm((f) => ({ ...f, [key]: value })), []);
  const set = (key) => (e) => change(key, e.target.value);

  // Changing the advance cut, bonus or deduction refills the amount still to be paid
  const setPart = (key) => (e) => {
    const next = { ...form, [key]: e.target.value };
    const due = remaining + (Number(next.bonus) || 0) - (Number(next.deduction) || 0) - (Number(next.advance_deducted) || 0);
    setForm({ ...next, amount: Math.max(0, Math.round(due * 100) / 100) });
  };

  const left = remaining + (Number(form.bonus) || 0) - (Number(form.deduction) || 0)
    - (Number(form.advance_deducted) || 0) - (Number(form.amount) || 0);

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await payrollAPI.pay(staff.id, { ...form, type, salary_month: salary ? month : null });
      toast.success(salary ? 'Salary saved.' : 'Advance saved.');
      onSaved();
    } catch {
      setSaving(false); // message shown by interceptor
    }
  };

  const number = (label, key, handler = set(key), required = false) => (
    <Field label={label} required={required}>
      <input type="number" required={required} min="0" step="0.01" value={form[key]} onChange={handler} className={inputCls} />
    </Field>
  );

  return (
    <Modal title={salary ? `Pay Salary - ${staff.name}` : `Give Advance - ${staff.name}`}
      subtitle={salary ? `Month ${month} · left ${fmt(remaining)} · advance ${fmt(balance)}` : `Advance already with staff: ${fmt(balance)}`}
      icon={salary ? FaMoneyBillWave : FaHandHoldingUsd} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {salary && (
          <div className="grid grid-cols-2 gap-3">
            {number('Bonus (Rs)', 'bonus', setPart('bonus'))}
            {number('Deduction (Rs)', 'deduction', setPart('deduction'))}
            {balance > 0 && number('Cut from advance (Rs)', 'advance_deducted', setPart('advance_deducted'))}
          </div>
        )}
        {number(salary ? 'Cash to pay (Rs)' : 'Advance amount (Rs)', 'amount', set('amount'), true)}
        {salary && <p className="text-xs font-bold text-slate-600 dark:text-slate-300">Left after this: {fmt(left)}</p>}
        <MoneyFields branchId={form.branch_id} method={form.payment_method} onChange={change} />
        <Field label="Date" required>
          <input type="date" required max={format(new Date(), 'yyyy-MM-dd')} value={form.payment_date} onChange={set('payment_date')} className={inputCls} />
        </Field>
        <Field label="Note">
          <input maxLength={255} value={form.note} onChange={set('note')} className={inputCls} />
        </Field>
        <ModalActions onCancel={onClose} submitLabel={saving ? 'Saving...' : salary ? 'Save Salary' : 'Save Advance'} />
      </form>
    </Modal>
  );
};

export default PayForm;
