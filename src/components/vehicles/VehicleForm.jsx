import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { FaTruck } from 'react-icons/fa';
import { Field, Modal, inputCls } from '../common/ui';
import { FormButtons } from '../common/FormParts';
import { VEHICLE_TYPES, vehicleAPI } from '../../features/vehicles/vehicleAPI';

/** New vehicle, or edit one */
const VehicleForm = ({ vehicle = null, onClose, onSaved }) => {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: vehicle?.name || '',
    plate_number: vehicle?.plate_number || '',
    type: vehicle?.type || 'pickup',
    driver_name: vehicle?.driver_name || '',
    driver_phone: vehicle?.driver_phone || '',
    purchase_price: vehicle?.purchase_price || '',
    purchase_date: vehicle?.purchase_date || '',
    note: vehicle?.note || '',
    status: vehicle ? vehicle.status : true,
  });
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e) => {
    e.preventDefault();
    const data = {
      ...form,
      purchase_price: Number(form.purchase_price) || 0,
      purchase_date: form.purchase_date || null,
      driver_name: form.driver_name.trim() || null,
      driver_phone: form.driver_phone.trim() || null,
      note: form.note.trim() || null,
    };
    setSaving(true);
    try {
      const res = vehicle ? await vehicleAPI.update(vehicle.id, data) : await vehicleAPI.create(data);
      toast.success(res.message);
      onSaved(res.data?.id);
    } catch {
      setSaving(false); // message shown by interceptor
    }
  };

  return (
    <Modal title={vehicle ? 'Edit Vehicle' : 'New Vehicle'} subtitle="Its fuel, repair, documents and driver salary are added after saving" icon={FaTruck} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Vehicle name" required>
            <input type="text" required maxLength={100} placeholder="e.g. Hilux" value={form.name} onChange={(e) => set('name', e.target.value)} className={inputCls} />
          </Field>
          <Field label="Number plate" required>
            <input type="text" required maxLength={30} placeholder="e.g. LEA-1234" value={form.plate_number} onChange={(e) => set('plate_number', e.target.value)} className={`${inputCls} uppercase`} />
          </Field>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Type" required>
            <select value={form.type} onChange={(e) => set('type', e.target.value)} className={`${inputCls} cursor-pointer`}>
              {VEHICLE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </Field>
          <Field label="Buying price (Rs)">
            <input type="number" min="0" step="1" inputMode="numeric" placeholder="Rs 0" value={form.purchase_price} onChange={(e) => set('purchase_price', e.target.value)} className={inputCls} />
          </Field>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Buying date">
            <input type="date" value={form.purchase_date} onChange={(e) => set('purchase_date', e.target.value)} className={inputCls} />
          </Field>
          <Field label="Driver (optional)">
            <input type="text" maxLength={100} placeholder="Driver name" value={form.driver_name} onChange={(e) => set('driver_name', e.target.value)} className={inputCls} />
          </Field>
        </div>
        <Field label="Driver phone (optional)">
          <input type="text" maxLength={30} placeholder="03001234567" value={form.driver_phone} onChange={(e) => set('driver_phone', e.target.value)} className={inputCls} />
        </Field>
        <Field label="Note (optional)">
          <input type="text" maxLength={255} value={form.note} onChange={(e) => set('note', e.target.value)} className={inputCls} />
        </Field>
        {vehicle && (
          <label className="flex items-center gap-2.5 text-sm font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
            <input type="checkbox" checked={form.status} onChange={(e) => set('status', e.target.checked)} className="w-4 h-4 accent-[#9B1C1C] cursor-pointer" />
            In use (untick when the vehicle is not used any more)
          </label>
        )}
        <FormButtons onCancel={onClose} saving={saving} label={vehicle ? 'Save Changes' : 'Save Vehicle'} />
      </form>
    </Modal>
  );
};

export default VehicleForm;
