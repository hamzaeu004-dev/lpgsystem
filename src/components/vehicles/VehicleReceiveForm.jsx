import React, { useCallback, useState } from 'react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { FaCoins } from 'react-icons/fa';
import { Field, Modal, fmt, inputCls } from '../common/ui';
import { FormButtons } from '../common/FormParts';
import { vehicleAPI } from '../../features/vehicles/vehicleAPI';
import MoneyFields from './MoneyFields';

/** Udhaar received later. due = what is still left of this job. */
const VehicleReceiveForm = ({ income, due, onClose, onSaved }) => {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ amount: due, payment_date: format(new Date(), 'yyyy-MM-dd'), branch_id: '', payment_method: 'cash', note: '' });
  const set = useCallback((key, value) => setForm((f) => ({ ...f, [key]: value })), []);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      toast.success((await vehicleAPI.receive(income.id, { ...form, amount: Number(form.amount), note: form.note.trim() || null })).message);
      onSaved();
    } catch {
      setSaving(false); // message shown by interceptor
    }
  };

  return (
    <Modal title="Receive Udhaar" subtitle={`${income.party_name} · left ${fmt(due)}`} icon={FaCoins} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Amount (Rs)" required>
            <input type="number" required min="1" max={due} step="1" inputMode="numeric" value={form.amount} onChange={(e) => set('amount', e.target.value)} className={`${inputCls} font-bold`} />
          </Field>
          <Field label="Date" required>
            <input type="date" required max={format(new Date(), 'yyyy-MM-dd')} value={form.payment_date} onChange={(e) => set('payment_date', e.target.value)} className={inputCls} />
          </Field>
        </div>
        <MoneyFields branchId={form.branch_id} method={form.payment_method} onChange={set} />
        <Field label="Note (optional)">
          <input type="text" maxLength={255} value={form.note} onChange={(e) => set('note', e.target.value)} className={inputCls} />
        </Field>
        <FormButtons onCancel={onClose} saving={saving} label="Save Money" />
      </form>
    </Modal>
  );
};

export default VehicleReceiveForm;
