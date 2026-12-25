import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { FaUserTie } from 'react-icons/fa';
import { Field, Modal, ModalActions, inputCls } from '../common/ui';
import { payrollAPI } from '../../features/payroll/payrollAPI';

/** Add or edit one staff member */
const StaffForm = ({ staff, onClose, onSaved }) => {
  const { shops } = useSelector((state) => state.shops);
  const [form, setForm] = useState({
    name: staff?.name || '',
    phone: staff?.phone || '',
    designation: staff?.designation || '',
    branch_id: staff?.branch_id ? String(staff.branch_id) : '',
    monthly_salary: staff ? Number(staff.monthly_salary) : '',
    joined_on: staff?.joined_on || '',
    note: staff?.note || '',
    status: staff ? staff.status : true,
  });
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      if (staff) await payrollAPI.update(staff.id, form);
      else await payrollAPI.create(form);
      toast.success(staff ? 'Staff updated.' : 'Staff added.');
      onSaved();
    } catch {
      setSaving(false); // message shown by interceptor
    }
  };

  return (
    <Modal title={staff ? 'Edit Staff' : 'Add Staff'} icon={FaUserTie} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name" required>
          <input required maxLength={100} value={form.name} onChange={set('name')} className={inputCls} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Phone">
            <input maxLength={20} value={form.phone} onChange={set('phone')} className={inputCls} />
          </Field>
          <Field label="Work / Post">
            <input maxLength={50} value={form.designation} onChange={set('designation')} placeholder="e.g. Salesman" className={inputCls} />
          </Field>
          <Field label="Monthly salary (Rs)" required>
            <input type="number" required min="0" step="0.01" value={form.monthly_salary} onChange={set('monthly_salary')} className={inputCls} />
          </Field>
          <Field label="Joining date">
            <input type="date" value={form.joined_on} onChange={set('joined_on')} className={inputCls} />
          </Field>
        </div>
        <Field label="Branch">
          <select value={form.branch_id} onChange={set('branch_id')} className={`${inputCls} cursor-pointer`}>
            <option value="">No branch</option>
            {shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Note">
          <input maxLength={255} value={form.note} onChange={set('note')} className={inputCls} />
        </Field>
        {staff && (
          <label className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
            <input type="checkbox" checked={!form.status} onChange={(e) => setForm({ ...form, status: !e.target.checked })} />
            Has left the job
          </label>
        )}
        <ModalActions onCancel={onClose} submitLabel={saving ? 'Saving...' : staff ? 'Save Changes' : 'Add Staff'} />
      </form>
    </Modal>
  );
};

export default StaffForm;
