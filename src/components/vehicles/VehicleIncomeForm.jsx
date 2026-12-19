import React, { useCallback, useState } from 'react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { FaHandHoldingUsd } from 'react-icons/fa';
import { Field, Modal, fmt, inputCls } from '../common/ui';
import { FormButtons } from '../common/FormParts';
import { vehicleAPI } from '../../features/vehicles/vehicleAPI';
import MoneyFields from './MoneyFields';

const today = () => format(new Date(), 'yyyy-MM-dd');

/** New job of a vehicle (with the money received now), or edit its details */
const VehicleIncomeForm = ({ vehicle, income = null, onClose, onSaved }) => {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    income_date: income?.income_date || today(),
    party_name: income?.party_name || '',
    party_phone: income?.party_phone || '',
    title: income?.title || '',
    total_amount: income ? Number(income.total_amount) : '',
    note: income?.note || '',
    received: '',
    branch_id: '',
    payment_method: 'cash',
  });
  const set = useCallback((key, value) => setForm((f) => ({ ...f, [key]: value })), []);
  const received = Number(form.received) || 0;
  const udhaar = (Number(form.total_amount) || 0) - received;

  const submit = async (e) => {
    e.preventDefault();
    const data = {
      income_date: form.income_date,
      party_name: form.party_name.trim(),
      party_phone: form.party_phone.trim() || null,
      title: form.title.trim() || null,
      total_amount: Number(form.total_amount),
      note: form.note.trim() || null,
      ...(!income && received > 0 ? { received, branch_id: form.branch_id, payment_method: form.payment_method } : {}),
    };
    setSaving(true);
    try {
      const res = income ? await vehicleAPI.updateIncome(income.id, data) : await vehicleAPI.addIncome(vehicle.id, data);
      toast.success(res.message);
      onSaved();
    } catch {
      setSaving(false); // message shown by interceptor
    }
  };

  return (
    <Modal title={income ? 'Edit Earning' : 'Add Earning'} subtitle={`${vehicle.name} · ${vehicle.plate_number}`} icon={FaHandHoldingUsd} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Party name" required>
            <input type="text" required maxLength={100} placeholder="Who pays" value={form.party_name} onChange={(e) => set('party_name', e.target.value)} className={inputCls} />
          </Field>
          <Field label="Phone">
            <input type="text" maxLength={30} placeholder="03001234567" value={form.party_phone} onChange={(e) => set('party_phone', e.target.value)} className={inputCls} />
          </Field>
        </div>
        <Field label="Work">
          <input type="text" maxLength={255} placeholder="e.g. Trip to Multan, one day rent" value={form.title} onChange={(e) => set('title', e.target.value)} className={inputCls} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Total (Rs)" required>
            <input type="number" required min="1" step="1" inputMode="numeric" value={form.total_amount} onChange={(e) => set('total_amount', e.target.value)} className={`${inputCls} font-bold`} />
          </Field>
          <Field label="Date" required>
            <input type="date" required max={today()} value={form.income_date} onChange={(e) => set('income_date', e.target.value)} className={inputCls} />
          </Field>
        </div>

        {!income && (
          <>
            <Field label="Received now (Rs)">
              <input type="number" min="0" max={form.total_amount || undefined} step="1" inputMode="numeric" placeholder="Rs 0" value={form.received} onChange={(e) => set('received', e.target.value)} className={inputCls} />
            </Field>
            <p className={`!mt-1.5 text-xs font-bold ${udhaar > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
              Udhaar: {fmt(Math.max(0, udhaar))}
            </p>
            {received > 0 && <MoneyFields branchId={form.branch_id} method={form.payment_method} onChange={set} />}
          </>
        )}

        <Field label="Note (optional)">
          <input type="text" maxLength={255} value={form.note} onChange={(e) => set('note', e.target.value)} className={inputCls} />
        </Field>
        <FormButtons onCancel={onClose} saving={saving} label={income ? 'Save Changes' : 'Save Earning'} />
      </form>
    </Modal>
  );
};

export default VehicleIncomeForm;
