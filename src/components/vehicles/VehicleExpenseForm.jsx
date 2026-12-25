import React, { useCallback, useState } from 'react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { FaWallet } from 'react-icons/fa';
import { Field, Modal, fmt, inputCls } from '../common/ui';
import { FormButtons } from '../common/FormParts';
import { EXPENSE_KINDS, dayLabel, vehicleAPI } from '../../features/vehicles/vehicleAPI';
import MoneyFields from './MoneyFields';

const today = () => format(new Date(), 'yyyy-MM-dd');

/** Add an expense to a vehicle, or edit one. The fields below the date change with the kind. */
const VehicleExpenseForm = ({ vehicle, expense = null, onClose, onSaved }) => {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    kind: expense?.kind || 'fuel',
    amount: expense ? Number(expense.amount) : '',
    expense_date: expense?.expense_date || today(),
    title: expense?.title || '',
    vendor: expense?.vendor || '',
    litres: expense?.litres ? Number(expense.litres) : '',
    meter_reading: expense?.meter_reading ?? '',
    expires_on: expense?.expires_on || '',
    salary_month: expense?.salary_month || format(new Date(), 'yyyy-MM'),
    note: expense?.note || '',
    branch_id: expense?.branch_id ? String(expense.branch_id) : '',
    payment_method: expense?.payment_method || 'cash',
    // A new expense goes to the newest trip unless another one is chosen
    vehicle_income_id: String((expense ? expense.vehicle_income_id : vehicle.incomes?.[0]?.id) || ''),
  });
  const set = useCallback((key, value) => setForm((f) => ({ ...f, [key]: value })), []);
  const { kind } = form;
  const forTrip = !['document', 'salary'].includes(kind);

  const submit = async (e) => {
    e.preventDefault();
    const data = {
      kind,
      amount: Number(form.amount),
      expense_date: form.expense_date,
      title: form.title.trim() || null,
      vendor: form.vendor.trim() || null,
      litres: form.litres === '' ? null : Number(form.litres),
      meter_reading: form.meter_reading === '' ? null : Number(form.meter_reading),
      expires_on: form.expires_on || null,
      salary_month: form.salary_month || null,
      note: form.note.trim() || null,
      branch_id: form.branch_id || null,
      payment_method: form.payment_method,
      vehicle_income_id: forTrip && form.vehicle_income_id ? Number(form.vehicle_income_id) : null,
    };
    setSaving(true);
    try {
      const res = expense ? await vehicleAPI.updateExpense(expense.id, data) : await vehicleAPI.addExpense(vehicle.id, data);
      toast.success(res.message);
      onSaved();
    } catch {
      setSaving(false); // message shown by interceptor
    }
  };

  return (
    <Modal title={expense ? 'Edit Expense' : 'Add Expense'} subtitle={`${vehicle.name} · ${vehicle.plate_number}`} icon={FaWallet} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="What was it for" required>
          <select value={kind} onChange={(e) => set('kind', e.target.value)} className={`${inputCls} cursor-pointer`}>
            {EXPENSE_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
        </Field>

        {forTrip && vehicle.incomes?.length > 0 && (
          <Field label="Which trip">
            <select value={form.vehicle_income_id} onChange={(e) => set('vehicle_income_id', e.target.value)} className={`${inputCls} cursor-pointer`}>
              <option value="">Not for one trip</option>
              {vehicle.incomes.map((i) => (
                <option key={i.id} value={i.id}>{[dayLabel(i.income_date), i.party_name, i.title, fmt(i.total_amount)].filter(Boolean).join(' · ')}</option>
              ))}
            </select>
          </Field>
        )}

        <div className="grid grid-cols-2 gap-4">
          <Field label="Amount (Rs)" required>
            <input type="number" required min="1" step="1" inputMode="numeric" value={form.amount} onChange={(e) => set('amount', e.target.value)} className={`${inputCls} font-bold`} />
          </Field>
          <Field label="Date" required>
            <input type="date" required max={today()} value={form.expense_date} onChange={(e) => set('expense_date', e.target.value)} className={inputCls} />
          </Field>
        </div>

        {kind === 'fuel' && (
          <>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Litres" required>
                <input type="number" required min="0.01" step="0.01" inputMode="decimal" value={form.litres} onChange={(e) => set('litres', e.target.value)} className={inputCls} />
              </Field>
              <Field label="Meter reading (km)">
                <input type="number" min="0" step="1" inputMode="numeric" placeholder="e.g. 10400" value={form.meter_reading} onChange={(e) => set('meter_reading', e.target.value)} className={inputCls} />
              </Field>
            </div>
            <p className="!mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              Write the meter every time with a full tank, so the average km per litre can be worked out.
            </p>
            <Field label="Petrol pump (optional)">
              <input type="text" maxLength={100} value={form.vendor} onChange={(e) => set('vendor', e.target.value)} className={inputCls} />
            </Field>
          </>
        )}

        {kind === 'repair' && (
          <>
            <Field label="What was done" required>
              <input type="text" required maxLength={100} placeholder="e.g. Brake pads, oil change, tyres" value={form.title} onChange={(e) => set('title', e.target.value)} className={inputCls} />
            </Field>
            <Field label="Mechanic / shop (optional)">
              <input type="text" maxLength={100} value={form.vendor} onChange={(e) => set('vendor', e.target.value)} className={inputCls} />
            </Field>
          </>
        )}

        {kind === 'document' && (
          <>
            <Field label="Document" required>
              <input type="text" required maxLength={100} list="vehicle-documents" placeholder="e.g. Token tax, Insurance, Route permit" value={form.title} onChange={(e) => set('title', e.target.value)} className={inputCls} />
              <datalist id="vehicle-documents">
                <option value="Token tax" />
                <option value="Insurance" />
                <option value="Route permit" />
                <option value="Fitness certificate" />
              </datalist>
            </Field>
            <Field label="Valid until (optional)">
              <input type="date" value={form.expires_on} onChange={(e) => set('expires_on', e.target.value)} className={inputCls} />
            </Field>
            <p className="!mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">With an end date, the vehicle shows a warning 30 days before it ends.</p>
          </>
        )}

        {kind === 'salary' && (
          <Field label="Salary of the month" required>
            <input type="month" required value={form.salary_month} onChange={(e) => set('salary_month', e.target.value)} className={inputCls} />
          </Field>
        )}

        {kind === 'other' && (
          <Field label="What for (optional)">
            <input type="text" maxLength={100} placeholder="e.g. Challan, parking, washing" value={form.title} onChange={(e) => set('title', e.target.value)} className={inputCls} />
          </Field>
        )}

        {/* An old expense without a branch can stay out of the Day Book */}
        <MoneyFields branchId={form.branch_id} method={form.payment_method} onChange={set} optional={Boolean(expense && !expense.branch_id)} />

        <Field label="Note (optional)">
          <input type="text" maxLength={255} value={form.note} onChange={(e) => set('note', e.target.value)} className={inputCls} />
        </Field>

        <FormButtons onCancel={onClose} saving={saving} label={expense ? 'Save Changes' : 'Save Expense'} />
      </form>
    </Modal>
  );
};

export default VehicleExpenseForm;
