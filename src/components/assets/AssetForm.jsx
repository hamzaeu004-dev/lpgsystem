import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { FaBuilding } from 'react-icons/fa';
import { Field, Modal, ModalActions, fmt, inputCls } from '../common/ui';
import { assetAPI } from '../../features/assets/assetAPI';

const CATEGORIES = ['Furniture', 'Machine / Equipment', 'Shop / Land', 'Electronics', 'Other'];

/** Add or edit one asset (not cylinders or vehicles, they come from their own pages). */
const AssetForm = ({ asset, onClose, onSaved }) => {
  const [form, setForm] = useState({
    name: asset?.name || '',
    category: asset?.category || '',
    quantity: asset?.quantity || 1,
    unit_value: asset ? Number(asset.unit_value) : '',
    purchase_date: asset?.purchase_date || '',
    note: asset?.note || '',
  });
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      if (asset) await assetAPI.update(asset.id, form);
      else await assetAPI.create(form);
      toast.success(asset ? 'Asset updated.' : 'Asset added.');
      onSaved();
    } catch {
      setSaving(false); // message shown by interceptor
    }
  };

  return (
    <Modal title={asset ? 'Edit Asset' : 'Add Asset'} subtitle="Only a record of value, no cash goes out" icon={FaBuilding} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Asset name" required>
          <input required maxLength={100} value={form.name} onChange={set('name')} placeholder="e.g. Generator" className={inputCls} />
        </Field>
        <Field label="Category">
          <input list="asset-categories" maxLength={50} value={form.category} onChange={set('category')} placeholder="Choose or write" className={inputCls} />
          <datalist id="asset-categories">
            {CATEGORIES.map((c) => <option key={c} value={c} />)}
          </datalist>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Quantity" required>
            <input type="number" required min="1" step="1" value={form.quantity} onChange={set('quantity')} className={inputCls} />
          </Field>
          <Field label="Value of one (Rs)" required>
            <input type="number" required min="0" step="0.01" value={form.unit_value} onChange={set('unit_value')} className={inputCls} />
          </Field>
        </div>
        <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
          Total value: {fmt((Number(form.quantity) || 0) * (Number(form.unit_value) || 0))}
        </p>
        <Field label="Buying date">
          <input type="date" value={form.purchase_date} onChange={set('purchase_date')} className={inputCls} />
        </Field>
        <Field label="Note">
          <input maxLength={255} value={form.note} onChange={set('note')} className={inputCls} />
        </Field>
        <ModalActions onCancel={onClose} submitLabel={saving ? 'Saving...' : asset ? 'Save Changes' : 'Add Asset'} />
      </form>
    </Modal>
  );
};

export default AssetForm;
