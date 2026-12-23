import React, { useCallback, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { FaTimes, FaPlus, FaTrash } from 'react-icons/fa';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { purchaseAPI, useAutoInvoice } from '../../features/purchases/purchaseAPI';
import { formatCurrency } from '../../utils/helpers';
import { PAYMENT_METHODS, REGULATORS } from '../../utils/constants';
import { can } from '../../utils/permissions';
import RowField, { billRowClass } from '../common/RowField';
import { RateTypeToggle } from '../common/FormParts';
import { rateForWeight } from './cylinderRate';

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7] disabled:opacity-60 disabled:cursor-not-allowed';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';

const emptyItem = { cylinder_size_id: '', regulator_number: 20, quantity: 1, rate_per_cylinder: '' };

/**
 * Add / edit a gas purchase (refill from the plant).
 * Price = rate per kg x (cylinder weight x quantity). The backend does the final calculation;
 * the numbers here are only a live preview.
 * When editing, supplier, branch and invoice number cannot be changed (backend does not allow it).
 * Without the "gas-purchases.price" permission (e.g. a branch user) the price and payment fields
 * are hidden: the stock is saved as "price pending" and the admin sets the price later.
 */
const PurchaseForm = ({ purchase, onClose, onSaved }) => {
  const isEdit = Boolean(purchase);
  // A price-pending purchase gets its price from "Set price", not from Edit
  const showPrice = can('gas-purchases.price') && !(isEdit && purchase.status === 'pending_price');
  const { shops } = useSelector((state) => state.shops);
  const { suppliers } = useSelector((state) => state.suppliers);
  const { sizes } = useSelector((state) => state.cylinders);

  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(() =>
    isEdit
      ? {
          supplier_id: purchase.supplier_id,
          branch_id: purchase.branch_id,
          invoice_number: purchase.invoice_number,
          purchase_date: purchase.purchase_date,
          rate_per_kg: purchase.rate_per_kg ? Number(purchase.rate_per_kg) : '',
          rate_type: purchase.rate_type || 'per_kg',
          description: purchase.description || '',
          paid_amount: Number(purchase.paid_amount) || '',
          payment_method: purchase.payment?.payment_method || 'cash',
          reference_no: purchase.payment?.reference_no || '',
        }
      : {
          supplier_id: suppliers.find((s) => s.status)?.id || '',
          branch_id: shops.find((s) => s.status)?.id || '',
          invoice_number: '',
          purchase_date: format(new Date(), 'yyyy-MM-dd'),
          rate_per_kg: '',
          rate_type: 'per_kg',
          description: '',
          paid_amount: '',
          payment_method: 'cash',
          reference_no: '',
        }
  );
  const [items, setItems] = useState(() =>
    isEdit
      ? purchase.items.map((i) => ({
          cylinder_size_id: i.cylinder_size_id,
          regulator_number: i.regulator_number,
          quantity: i.quantity,
          rate_per_cylinder: i.rate_per_cylinder ? Number(i.rate_per_cylinder) : '',
        }))
      : [{ ...emptyItem }]
  );

  // Active sizes, plus any inactive size already used in this purchase (so editing still shows it)
  const sizeOptions = useMemo(() => {
    const usedIds = items.map((i) => Number(i.cylinder_size_id));
    return sizes.filter((s) => s.status || usedIds.includes(s.id));
  }, [sizes, items]);

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const setInvoice = useCallback((update) => setForm((f) => ({ ...f, invoice_number: update(f.invoice_number) })), []);
  const isAutoInvoice = useAutoInvoice('refill', form.branch_id, !isEdit, setInvoice);
  // Per cylinder: the 11.8 kg rate typed at the top fills every row by its weight (a row can still be changed)
  const [cylinderRate, setCylinderRate] = useState('');
  const rateOfSize = (baseRate, sizeId) => rateForWeight(baseRate, sizes.find((s) => s.id === Number(sizeId))?.weight);
  const applyCylinderRate = (value) => {
    setCylinderRate(value);
    setItems((list) => list.map((item) => ({ ...item, rate_per_cylinder: rateOfSize(value, item.cylinder_size_id) })));
  };
  const setItem = (index, key, value) =>
    setItems((list) => list.map((item, i) => {
      if (i !== index) return item;
      const changed = { ...item, [key]: value };
      // Another weight has another rate
      if (key === 'cylinder_size_id' && cylinderRate) changed.rate_per_cylinder = rateOfSize(cylinderRate, value);
      return changed;
    }));

  // Live preview of kg and price for each row
  const perCylinder = form.rate_type === 'per_cylinder';
  const rate = Number(form.rate_per_kg) || 0;
  const rows = items.map((item) => {
    const size = sizes.find((s) => s.id === Number(item.cylinder_size_id));
    const kg = size ? Number(size.weight) * (Number(item.quantity) || 0) : 0;
    return { kg, price: perCylinder ? (Number(item.quantity) || 0) * (Number(item.rate_per_cylinder) || 0) : kg * rate };
  });
  const totalKg = rows.reduce((sum, r) => sum + r.kg, 0);
  const totalAmount = rows.reduce((sum, r) => sum + r.price, 0);
  const paid = Number(form.paid_amount) || 0;

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Same size + regulator twice is confusing on the bill; ask the user to add the quantity instead
    const keys = items.map((i) => `${i.cylinder_size_id}-${i.regulator_number}`);
    if (new Set(keys).size !== keys.length) {
      toast.error('Same cylinder weight and regulator is added twice. Increase the quantity instead.');
      return;
    }
    if (showPrice && paid > totalAmount) {
      toast.error('Paid amount cannot be more than the bill.');
      return;
    }

    const data = {
      purchase_date: form.purchase_date,
      description: form.description || null,
      items: items.map((i) => ({
        cylinder_size_id: Number(i.cylinder_size_id),
        regulator_number: Number(i.regulator_number),
        quantity: Number(i.quantity),
        ...(showPrice && perCylinder ? { rate_per_cylinder: Number(i.rate_per_cylinder) } : {}),
      })),
    };
    if (showPrice) {
      data.rate_type = form.rate_type;
      data.rate_per_kg = perCylinder ? null : Number(form.rate_per_kg);
      data.paid_amount = paid;
      data.reference_no = form.reference_no || null;
      if (paid > 0) data.payment_method = form.payment_method;
    }
    if (!isEdit) {
      data.supplier_id = Number(form.supplier_id);
      data.branch_id = Number(form.branch_id);
      // Our own number: the server gives the next free one; a typed number is saved as typed
      data.invoice_number = isAutoInvoice(form.invoice_number) ? null : form.invoice_number.trim() || null;
    }

    setSaving(true);
    let created = null; // a new purchase: its slip opens after saving
    try {
      if (isEdit) {
        await purchaseAPI.update(purchase.id, data);
        toast.success(showPrice ? 'Purchase updated. Stock and supplier ledger adjusted.' : 'Purchase updated. Stock adjusted.');
      } else {
        created = (await purchaseAPI.create(data)).data;
        toast.success(showPrice ? 'Purchase saved. Stock and supplier ledger updated.' : 'Stock added. The admin will set the price.');
      }
      onSaved(created);
    } catch {
      // e.g. "not enough empty cylinders" or "invoice already taken" — shown by interceptor
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative my-auto w-full max-w-3xl bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
            <div>
              <h3 className="text-xl font-bold">{isEdit ? `Edit Purchase ${purchase.invoice_number}` : 'New Gas Purchase'}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {showPrice ? 'Empty cylinders go to the plant and come back filled' : 'Enter the stock only. The admin will set the price later.'}
              </p>
            </div>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer">
              <FaTimes />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Header fields */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <div>
                <label className={labelClass}>Supplier</label>
                <select required disabled={isEdit} value={form.supplier_id} onChange={(e) => setField('supplier_id', e.target.value)} className={`${inputClass} cursor-pointer`}>
                  <option value="">Select supplier</option>
                  {suppliers.filter((s) => s.status || s.id === form.supplier_id).map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Branch (received at)</label>
                <select required disabled={isEdit} value={form.branch_id} onChange={(e) => setField('branch_id', e.target.value)} className={`${inputClass} cursor-pointer`}>
                  <option value="">Select branch</option>
                  {shops.filter((s) => s.status || s.id === form.branch_id).map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Plant Invoice No</label>
                <input type="text" disabled={isEdit} placeholder="Auto" value={form.invoice_number}
                  onChange={(e) => setField('invoice_number', e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Date</label>
                <input type="date" required value={form.purchase_date} onChange={(e) => setField('purchase_date', e.target.value)} className={inputClass} />
              </div>
              {showPrice && (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label className={labelClass}>Rate</label>
                    <RateTypeToggle value={form.rate_type} onChange={(v) => setField('rate_type', v)} />
                  </div>
                  {perCylinder ? (
                    <>
                      <input type="number" min="0.01" step="0.01" placeholder="Rate of 11.8 kg cylinder, e.g. 3500" value={cylinderRate}
                        onChange={(e) => applyCylinderRate(e.target.value)} className={inputClass} />
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Other weights are worked out by kg. You can change any row.</p>
                    </>
                  ) : (
                    <input type="number" required min="0.01" step="0.01" placeholder="Rate per kg, e.g. 300" value={form.rate_per_kg}
                      onChange={(e) => setField('rate_per_kg', e.target.value)} className={inputClass} />
                  )}
                </div>
              )}
              <div>
                <label className={labelClass}>Note (optional)</label>
                <input type="text" value={form.description} onChange={(e) => setField('description', e.target.value)} className={inputClass} />
              </div>
            </div>

            {/* Items */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className={labelClass}>Cylinders refilled</span>
                <button type="button" onClick={() => setItems((list) => [...list, { ...emptyItem }])}
                  className="flex items-center gap-1 text-xs font-bold text-[#9B1C1C] dark:text-red-400 hover:underline cursor-pointer">
                  <FaPlus size={10} /> Add row
                </button>
              </div>
              <div className="space-y-2">
                {items.map((item, index) => (
                  <div key={index} className={billRowClass}>
                    <RowField label="Cylinder" className={`col-span-6 ${showPrice && perCylinder ? 'lg:col-span-3' : 'lg:col-span-4'}`}>
                      <select required value={item.cylinder_size_id} onChange={(e) => setItem(index, 'cylinder_size_id', e.target.value)}
                        className={`${inputClass} !mt-0 cursor-pointer`}>
                        <option value="">Cylinder weight</option>
                        {sizeOptions.map((s) => (
                          <option key={s.id} value={s.id}>{s.name} ({Number(s.weight)} kg)</option>
                        ))}
                      </select>
                    </RowField>
                    <RowField label="Regulator" className="col-span-3 lg:col-span-2">
                      <select value={item.regulator_number} onChange={(e) => setItem(index, 'regulator_number', e.target.value)}
                        className={`${inputClass} !mt-0 cursor-pointer`}>
                        {REGULATORS.map((r) => <option key={r} value={r}>Reg {r}</option>)}
                      </select>
                    </RowField>
                    <RowField label="Qty" className="col-span-3 lg:col-span-2">
                      <input type="number" required min="1" value={item.quantity} onChange={(e) => setItem(index, 'quantity', e.target.value)}
                        className={`${inputClass} !mt-0`} title="Quantity" />
                    </RowField>
                    {showPrice && perCylinder && (
                      <RowField label="Rate / cylinder" className="col-span-3 lg:col-span-2">
                        <input type="number" required min="0.01" step="0.01" placeholder="Rate" value={item.rate_per_cylinder}
                          onChange={(e) => setItem(index, 'rate_per_cylinder', e.target.value)} className={`${inputClass} !mt-0`} title="Rate of one cylinder" />
                      </RowField>
                    )}
                    <div className={`${showPrice && perCylinder ? 'col-span-2 lg:col-span-2' : 'col-span-5 lg:col-span-3'} text-left lg:text-right text-sm`}>
                      {showPrice && <div className="font-bold">{formatCurrency(rows[index].price)}</div>}
                      <div className="text-xs text-slate-400">{rows[index].kg.toFixed(2)} kg</div>
                    </div>
                    <button type="button" disabled={items.length === 1} onClick={() => setItems((list) => list.filter((_, i) => i !== index))}
                      title="Remove row"
                      className="col-span-1 justify-self-center p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed">
                      <FaTrash size={12} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap justify-end gap-x-6 gap-y-1 text-sm border-t border-slate-100 dark:border-slate-800 pt-3">
                <span>Total Gas: <strong>{totalKg.toFixed(2)} kg</strong></span>
                {showPrice && <span>Bill: <strong className="text-rose-600 dark:text-rose-400">{formatCurrency(totalAmount)}</strong></span>}
              </div>
            </div>

            {/* Payment at purchase (only for users who set prices) */}
            {showPrice && (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
              <div>
                <label className={labelClass}>Paid now</label>
                <input type="number" min="0" step="0.01" placeholder="0" value={form.paid_amount}
                  onChange={(e) => setField('paid_amount', e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Method</label>
                <select disabled={paid <= 0} value={form.payment_method} onChange={(e) => setField('payment_method', e.target.value)} className={`${inputClass} cursor-pointer`}>
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Reference</label>
                <input type="text" disabled={paid <= 0} placeholder="Cheque / TRX no" value={form.reference_no}
                  onChange={(e) => setField('reference_no', e.target.value)} className={inputClass} />
              </div>
              <div className="text-sm text-right pb-2">
                Balance due: <strong className="text-rose-600 dark:text-rose-400">{formatCurrency(Math.max(totalAmount - paid, 0))}</strong>
              </div>
            </div>
            )}

            <div className="pt-2 form-actions flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={onClose}
                className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
                {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Save Purchase'}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
};

export default PurchaseForm;
