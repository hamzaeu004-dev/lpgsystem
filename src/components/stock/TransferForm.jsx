import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { FaPlus, FaTrash } from 'react-icons/fa';
import { Field, Modal, inputCls } from '../common/ui';
import { FormButtons } from '../common/FormParts';
import { cylinderAPI } from '../../features/cylinders/cylinderAPI';
import { sizeLabel, stockTransferAPI } from '../../features/stockTransfers/stockTransferAPI';

const emptyRow = { pick: '', quantity: '' }; // pick = "stockId-filled" or "stockId-empty"

/**
 * Send cylinders to another branch, one row per kind of cylinder. They leave this branch's stock now and
 * enter the other branch's stock when it presses Received.
 */
const TransferForm = ({ branches, branchId, onClose, onSaved }) => {
  // A branch user has only their own branch here, so they always send from it
  const { shops } = useSelector((state) => state.shops);
  const senders = shops.filter((s) => s.status);

  const [form, setForm] = useState({
    branch_id: branchId || senders[0]?.id || '',
    to_branch_id: '',
    note: '',
  });
  const [rows, setRows] = useState([emptyRow]);
  const [stocks, setStocks] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const setRow = (index, key, value) => setRows((list) => list.map((r, i) => (i === index ? { ...r, [key]: value } : r)));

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

  // Everything that can be sent: filled first, then empty
  const options = ['filled', 'empty'].flatMap((condition) =>
    (stocks || [])
      .filter((s) => s[`${condition}_quantity`] > 0)
      .map((s) => ({ key: `${s.id}-${condition}`, condition, stock: s, available: s[`${condition}_quantity`] }))
  );
  const optionOf = (row) => options.find((o) => o.key === row.pick);
  const total = rows.reduce((sum, r) => sum + (Number(r.quantity) || 0), 0);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await stockTransferAPI.send({
        branch_id: Number(form.branch_id),
        to_branch_id: Number(form.to_branch_id),
        note: form.note.trim() || null,
        items: rows.map((r) => {
          const { stock, condition } = optionOf(r);
          return {
            cylinder_size_id: stock.cylinder_size_id,
            regulator_number: stock.regulator_number,
            condition,
            quantity: Number(r.quantity),
          };
        }),
      });
      toast.success(res.message);
      onSaved();
    } catch {
      setSaving(false); // error is shown by the interceptor
    }
  };

  return (
    <Modal title="Transfer Cylinders" subtitle="Give cylinders to another branch" onClose={onClose} maxWidth="max-w-xl">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="From branch" required>
            <select required disabled={senders.length < 2} value={form.branch_id} className={`${inputCls} cursor-pointer disabled:opacity-60`}
              onChange={(e) => {
                setForm((f) => ({ ...f, branch_id: e.target.value, to_branch_id: '' }));
                setRows([emptyRow]);
              }}>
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

        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-semibold">Cylinders</span>
            <button type="button" disabled={rows.length >= options.length} onClick={() => setRows((list) => [...list, emptyRow])}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#9B1C1C] dark:border-red-400 text-xs font-bold text-[#9B1C1C] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
              <FaPlus size={10} /> Add cylinder
            </button>
          </div>
          <div className="space-y-2">
            {rows.map((row, index) => {
              const available = optionOf(row)?.available;
              // A cylinder picked in another row is not shown again
              const free = options.filter((o) => o.key === row.pick || !rows.some((r) => r.pick === o.key));
              return (
                <div key={index} className="flex flex-wrap sm:flex-nowrap items-start gap-2 p-2.5 sm:p-0 rounded-xl border sm:border-0 border-slate-200 dark:border-slate-700">
                  <select required aria-label="Cylinder" value={row.pick} onChange={(e) => setRow(index, 'pick', e.target.value)}
                    className={`${inputCls} basis-full sm:basis-0 sm:flex-1 min-w-0 cursor-pointer`}>
                    <option value="">{!stocks ? 'Loading...' : options.length ? 'Select cylinder' : 'No cylinders in this branch'}</option>
                    {['filled', 'empty'].map((condition) => (
                      <optgroup key={condition} label={condition === 'filled' ? 'Filled' : 'Empty'}>
                        {free.filter((o) => o.condition === condition).map((o) => (
                          <option key={o.key} value={o.key}>
                            {sizeLabel(o.stock.cylinder_size, o.stock.weight)}, reg {o.stock.regulator_number}, {condition} ({o.available} in stock)
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <div className="flex-1 sm:flex-none sm:w-24">
                    <input type="number" required min="1" max={available} step="1" inputMode="numeric" placeholder="Qty" aria-label="Quantity"
                      value={row.quantity} onChange={(e) => setRow(index, 'quantity', e.target.value)} className={inputCls} />
                    {available && <span className="block text-xs mt-1 text-slate-500 dark:text-slate-400">of {available}</span>}
                  </div>
                  <button type="button" title="Remove row" disabled={rows.length === 1} onClick={() => setRows((list) => list.filter((_, i) => i !== index))}
                    className="p-3 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed">
                    <FaTrash size={12} />
                  </button>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-right text-sm">Total: <strong>{total} cylinder{total === 1 ? '' : 's'}</strong></p>
        </div>

        <Field label="Note">
          <input type="text" maxLength={255} placeholder="Optional" value={form.note} onChange={(e) => set('note', e.target.value)} className={inputCls} />
        </Field>

        <FormButtons onCancel={onClose} saving={saving} label="Send Cylinders" />
      </form>
    </Modal>
  );
};

export default TransferForm;
