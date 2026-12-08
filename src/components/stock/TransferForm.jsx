import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Field, Modal, inputCls } from '../common/ui';
import { Choice, FormButtons } from '../common/FormParts';
import { cylinderAPI } from '../../features/cylinders/cylinderAPI';
import { sizeLabel, stockTransferAPI } from '../../features/stockTransfers/stockTransferAPI';

/**
 * Send cylinders to another branch. They leave this branch's stock now and
 * enter the other branch's stock when it presses Received.
 */
const TransferForm = ({ branches, branchId, onClose, onSaved }) => {
  // A branch user has only their own branch here, so they always send from it
  const { shops } = useSelector((state) => state.shops);
  const senders = shops.filter((s) => s.status);

  const [form, setForm] = useState({
    branch_id: branchId || senders[0]?.id || '',
    to_branch_id: '',
    stock_id: '',
    condition: 'filled',
    quantity: '',
    note: '',
  });
  const [stocks, setStocks] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  // What the sending branch has
  useEffect(() => {
    if (!form.branch_id) return undefined;
    let active = true;
    setStocks(null);
    cylinderAPI.getStock(form.branch_id)
      .then((res) => active && setStocks(res.data.stocks.filter((s) => s.total_cylinders > 0)))
      .catch(() => active && setStocks([]));
    return () => {
      active = false;
    };
  }, [form.branch_id]);

  const receivers = branches.filter((b) => b.id !== Number(form.branch_id));
  const stock = stocks?.find((s) => s.id === Number(form.stock_id));
  const available = stock ? stock[`${form.condition}_quantity`] : null;

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await stockTransferAPI.send({
        branch_id: Number(form.branch_id),
        to_branch_id: Number(form.to_branch_id),
        cylinder_size_id: stock.cylinder_size_id,
        regulator_number: stock.regulator_number,
        condition: form.condition,
        quantity: Number(form.quantity),
        note: form.note.trim() || null,
      });
      toast.success(res.message);
      onSaved();
    } catch {
      setSaving(false); // error is shown by the interceptor
    }
  };

  return (
    <Modal title="Transfer Cylinders" subtitle="Give cylinders to another branch" onClose={onClose} maxWidth="max-w-lg">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="From branch" required>
            <select required disabled={senders.length < 2} value={form.branch_id} className={`${inputCls} cursor-pointer disabled:opacity-60`}
              onChange={(e) => setForm((f) => ({ ...f, branch_id: e.target.value, to_branch_id: '', stock_id: '' }))}>
              {senders.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          <Field label="To branch" required>
            <select required value={form.to_branch_id} onChange={(e) => set('to_branch_id', e.target.value)} className={`${inputCls} cursor-pointer`}>
              <option value="">Select branch</option>
              {receivers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Field>
        </div>

        <Field label="Cylinder" required>
          <select required value={form.stock_id} onChange={(e) => set('stock_id', e.target.value)} className={`${inputCls} cursor-pointer`}>
            <option value="">{!stocks ? 'Loading...' : stocks.length ? 'Select cylinder' : 'No cylinders in this branch'}</option>
            {(stocks || []).map((s) => (
              <option key={s.id} value={s.id}>
                {sizeLabel(s.cylinder_size, s.weight)}, reg {s.regulator_number} (filled {s.filled_quantity}, empty {s.empty_quantity})
              </option>
            ))}
          </select>
        </Field>

        <Choice value={form.condition} onChange={(v) => set('condition', v)}
          options={[{ value: 'filled', label: 'Filled' }, { value: 'empty', label: 'Empty' }]} />

        <div className="grid grid-cols-2 gap-3">
          <Field label="Quantity" required>
            <input type="number" required min="1" max={available ?? undefined} step="1" inputMode="numeric" value={form.quantity}
              onChange={(e) => set('quantity', e.target.value)} className={inputCls} />
            {available !== null && (
              <span className={`block text-xs mt-1 ${available > 0 ? 'text-slate-500' : 'text-rose-600'}`}>{available} {form.condition} in stock</span>
            )}
          </Field>
          <Field label="Note">
            <input type="text" maxLength={255} placeholder="Optional" value={form.note} onChange={(e) => set('note', e.target.value)} className={inputCls} />
          </Field>
        </div>

        <FormButtons onCancel={onClose} saving={saving || available === 0} label="Send Cylinders" />
      </form>
    </Modal>
  );
};

export default TransferForm;
