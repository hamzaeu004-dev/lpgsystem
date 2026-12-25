import React, { useCallback, useState } from 'react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { FaPlus, FaTimes, FaTruck } from 'react-icons/fa';
import { Field, Modal, fmt, inputCls } from '../common/ui';
import { FormButtons } from '../common/FormParts';
import { vehicleAPI } from '../../features/vehicles/vehicleAPI';
import MoneyFields from './MoneyFields';

const today = () => format(new Date(), 'yyyy-MM-dd');

const TRIP_KINDS = [
  { value: 'fuel', label: 'Petrol / Diesel' },
  { value: 'repair', label: 'Repair' },
  { value: 'other', label: 'Other (toll, food...)' },
];

/** One trip of a vehicle: what it earns, what was spent on it and the money received */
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
  // Expenses of this trip. A saved one has an id, a new one only a key.
  const [rows, setRows] = useState(() => (vehicle.expenses || [])
    .filter((x) => income && x.vehicle_income_id === income.id)
    .map((x) => ({ key: x.id, id: x.id, kind: x.kind, amount: Number(x.amount), title: x.title || '', litres: x.litres ? Number(x.litres) : '', meter: x.meter_reading ?? '' })));
  const addRow = (kind) => setRows((list) => [...list, { key: `n${Date.now()}${list.length}`, kind, amount: '', title: '', litres: '', meter: '' }]);
  const setRow = (key, field, value) => setRows((list) => list.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  const spent = rows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  const hasNewRow = rows.some((r) => !r.id);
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
      ...(!income && received > 0 ? { received } : {}),
      // The drawer is needed when money comes in or a new expense goes out
      ...((!income && received > 0) || hasNewRow ? { branch_id: form.branch_id, payment_method: form.payment_method } : {}),
      expenses: rows.map((r) => ({ id: r.id || null, kind: r.kind, amount: Number(r.amount), title: r.title.trim() || null, litres: r.litres || null, meter_reading: r.meter === '' ? null : Number(r.meter) })),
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
    <Modal title={income ? 'Edit Trip' : 'Add Trip'} subtitle={`${vehicle.name} · ${vehicle.plate_number}`} icon={FaTruck} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Party name" required>
            <input type="text" required maxLength={100} placeholder="Who pays" value={form.party_name} onChange={(e) => set('party_name', e.target.value)} className={inputCls} />
          </Field>
          <Field label="Phone">
            <input type="text" maxLength={30} placeholder="03001234567" value={form.party_phone} onChange={(e) => set('party_phone', e.target.value)} className={inputCls} />
          </Field>
        </div>
        <Field label="Trip (from - to / work)">
          <input type="text" maxLength={255} placeholder="e.g. Lahore to Multan" value={form.title} onChange={(e) => set('title', e.target.value)} className={inputCls} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Trip earning (Rs)" required>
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
          </>
        )}

        <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-3">
          <p className="text-xs font-black text-slate-700 dark:text-slate-200">Trip expenses</p>
          {rows.map((r) => (
            <div key={r.key} className="space-y-2">
            <div className="flex items-center gap-2">
              <select value={r.kind} onChange={(e) => setRow(r.key, 'kind', e.target.value)} aria-label="Expense kind" className={`${inputCls} !w-32 shrink-0 cursor-pointer`}>
                {TRIP_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
              </select>
              <input type="number" required min="1" step="1" inputMode="numeric" placeholder="Rs" aria-label="Expense amount" value={r.amount} onChange={(e) => setRow(r.key, 'amount', e.target.value)} className={`${inputCls} !w-24 shrink-0 font-bold`} />
              {r.kind === 'fuel' ? (
                <input type="number" min="0.01" step="0.01" placeholder="Litres" aria-label="Litres" value={r.litres} onChange={(e) => setRow(r.key, 'litres', e.target.value)} className={`${inputCls} !w-0 flex-1 min-w-0`} />
              ) : (
                <input type="text" maxLength={100} placeholder="Detail" aria-label="Expense detail" value={r.title} onChange={(e) => setRow(r.key, 'title', e.target.value)} className={`${inputCls} !w-0 flex-1 min-w-0`} />
              )}
              <button type="button" onClick={() => setRows((list) => list.filter((x) => x.key !== r.key))} title="Remove" aria-label="Remove expense" className="p-1.5 shrink-0 text-rose-600 cursor-pointer"><FaTimes /></button>
            </div>
            {r.kind === 'fuel' && (
              <input type="number" min="0" step="1" inputMode="numeric" placeholder="Meter reading (km), for the average" aria-label="Meter reading"
                value={r.meter} onChange={(e) => setRow(r.key, 'meter', e.target.value)} className={inputCls} />
            )}
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            {TRIP_KINDS.map((k) => (
              <button key={k.value} type="button" onClick={() => addRow(k.value)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer">
                <FaPlus size={9} /> {k.label}
              </button>
            ))}
          </div>
          <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
            Expense {fmt(spent)} · <span className={(Number(form.total_amount) || 0) < spent ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}>
              {(Number(form.total_amount) || 0) < spent ? 'Loss' : 'Profit'} {fmt(Math.abs((Number(form.total_amount) || 0) - spent))}
            </span>
          </p>
        </div>

        {((!income && received > 0) || hasNewRow) && <MoneyFields branchId={form.branch_id} method={form.payment_method} onChange={set} />}

        <Field label="Note (optional)">
          <input type="text" maxLength={255} value={form.note} onChange={(e) => set('note', e.target.value)} className={inputCls} />
        </Field>
        <FormButtons onCancel={onClose} saving={saving} label={income ? 'Save Changes' : 'Save Trip'} />
      </form>
    </Modal>
  );
};

export default VehicleIncomeForm;
