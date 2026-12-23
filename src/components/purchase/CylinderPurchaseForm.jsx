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

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7] disabled:opacity-50 disabled:cursor-not-allowed';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';
const colLabel = 'text-[10px] font-bold uppercase text-slate-400';

const emptyItem = { cylinder_size_id: '', regulator_number: 20, condition: 'filled', quantity: 1, cylinder_price: '', gas_price: '' };

/**
 * Add / edit a NEW cylinder purchase (from the plant or any vendor).
 * Each row: filled or empty, price of the cylinder and (optional) price of the gas.
 * If the supplier gives one combined price, put it in "Cylinder price" and leave gas empty.
 * Supplier, branch and invoice number cannot be changed when editing.
 * Without the "cylinder-purchases.price" permission the price and payment fields are hidden:
 * the cylinders are saved as "price pending" and the admin sets the prices later.
 */
const CylinderPurchaseForm = ({ purchase, onClose, onSaved }) => {
  const isEdit = Boolean(purchase);
  // A price-pending purchase gets its prices from "Set price", not from Edit
  const showPrice = can('cylinder-purchases.price') && !(isEdit && purchase.status === 'pending_price');
  // Row columns (12-column grid): wider when the price columns are hidden
  const col = showPrice
    ? { size: 'lg:col-span-3', reg: 'lg:col-span-1', cond: 'lg:col-span-2', qty: 'lg:col-span-1' }
    : { size: 'lg:col-span-5', reg: 'lg:col-span-2', cond: 'lg:col-span-2', qty: 'lg:col-span-2' };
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
          condition: i.condition,
          quantity: i.quantity,
          cylinder_price: i.cylinder_price === null ? '' : Number(i.cylinder_price),
          gas_price: Number(i.gas_price) || '',
        }))
      : [{ ...emptyItem }]
  );

  // Active sizes, plus any inactive size already used in this purchase
  const sizeOptions = useMemo(() => {
    const usedIds = items.map((i) => Number(i.cylinder_size_id));
    return sizes.filter((s) => s.status || usedIds.includes(s.id));
  }, [sizes, items]);

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const setInvoice = useCallback((update) => setForm((f) => ({ ...f, invoice_number: update(f.invoice_number) })), []);
  const isAutoInvoice = useAutoInvoice('new_cylinder', form.branch_id, !isEdit, setInvoice);
  const setItem = (index, key, value) =>
    setItems((list) => list.map((item, i) => (i === index ? { ...item, [key]: value } : item)));

  // Live preview: row total = quantity x (cylinder price + gas price). Empty cylinders have no gas.
  const rowTotal = (item) => {
    const gas = item.condition === 'filled' ? Number(item.gas_price) || 0 : 0;
    return (Number(item.quantity) || 0) * ((Number(item.cylinder_price) || 0) + gas);
  };
  const totalAmount = items.reduce((sum, item) => sum + rowTotal(item), 0);
  const filledCount = items.filter((i) => i.condition === 'filled').reduce((s, i) => s + (Number(i.quantity) || 0), 0);
  const emptyCount = items.filter((i) => i.condition === 'empty').reduce((s, i) => s + (Number(i.quantity) || 0), 0);
  const paid = Number(form.paid_amount) || 0;

  const handleSubmit = async (e) => {
    e.preventDefault();

    const keys = items.map((i) => `${i.cylinder_size_id}-${i.regulator_number}-${i.condition}`);
    if (new Set(keys).size !== keys.length) {
      toast.error('Same cylinder, regulator and condition is added twice. Increase the quantity instead.');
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
        condition: i.condition,
        quantity: Number(i.quantity),
        ...(showPrice && {
          cylinder_price: Number(i.cylinder_price),
          gas_price: i.condition === 'filled' ? Number(i.gas_price) || 0 : 0,
        }),
      })),
    };
    if (showPrice) {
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
        await purchaseAPI.updateCylinder(purchase.id, data);
        toast.success(showPrice ? 'Purchase updated. Stock and supplier ledger adjusted.' : 'Purchase updated. Stock adjusted.');
      } else {
        created = (await purchaseAPI.createCylinder(data)).data;
        toast.success(showPrice ? 'New cylinders added to stock.' : 'Cylinders added to stock. The admin will set the price.');
      }
      onSaved(created);
    } catch {
      // e.g. "invoice already taken" — shown by interceptor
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
          className="relative my-auto w-full max-w-4xl bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
            <div>
              <h3 className="text-xl font-bold">{isEdit ? `Edit ${purchase.invoice_number}` : 'New Cylinder Purchase'}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {showPrice ? 'New cylinders come into stock. Nothing is given back.' : 'Enter the stock only. The admin will set the price later.'}
              </p>
            </div>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer">
              <FaTimes />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Header fields */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div>
                <label className={labelClass}>Supplier / Vendor</label>
                <select required disabled={isEdit} value={form.supplier_id} onChange={(e) => setField('supplier_id', e.target.value)} className={`${inputClass} cursor-pointer`}>
                  <option value="">Select</option>
                  {suppliers.filter((s) => s.status || s.id === form.supplier_id).map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Branch</label>
                <select required disabled={isEdit} value={form.branch_id} onChange={(e) => setField('branch_id', e.target.value)} className={`${inputClass} cursor-pointer`}>
                  <option value="">Select</option>
                  {shops.filter((s) => s.status || s.id === form.branch_id).map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Invoice No</label>
                <input type="text" disabled={isEdit} placeholder="Auto" value={form.invoice_number}
                  onChange={(e) => setField('invoice_number', e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Date</label>
                <input type="date" required value={form.purchase_date} onChange={(e) => setField('purchase_date', e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Note</label>
                <input type="text" placeholder="Optional" value={form.description} onChange={(e) => setField('description', e.target.value)} className={inputClass} />
              </div>
            </div>

            {/* Items */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className={labelClass}>Cylinders bought</span>
                <button type="button" onClick={() => setItems((list) => [...list, { ...emptyItem }])}
                  className="flex items-center gap-1 text-xs font-bold text-[#9B1C1C] dark:text-red-400 hover:underline cursor-pointer">
                  <FaPlus size={10} /> Add row
                </button>
              </div>

              <div className="hidden lg:grid grid-cols-12 gap-2 mb-1 px-1">
                <span className={`${colLabel} ${col.size}`}>Cylinder</span>
                <span className={`${colLabel} ${col.reg}`}>Reg</span>
                <span className={`${colLabel} ${col.cond}`}>Condition</span>
                <span className={`${colLabel} ${col.qty}`}>Qty</span>
                {showPrice && (
                  <>
                    <span className={`${colLabel} col-span-2`}>Cylinder price</span>
                    <span className={`${colLabel} col-span-1`}>Gas price</span>
                    <span className={`${colLabel} col-span-1 text-right`}>Total</span>
                  </>
                )}
              </div>

              <div className="space-y-2">
                {items.map((item, index) => (
                  <div key={index} className={billRowClass}>
                    <RowField label="Cylinder" className={`col-span-4 ${col.size}`}>
                      <select required value={item.cylinder_size_id} onChange={(e) => setItem(index, 'cylinder_size_id', e.target.value)}
                        className={`${inputClass} !mt-0 cursor-pointer`}>
                        <option value="">Weight</option>
                        {sizeOptions.map((s) => (
                          <option key={s.id} value={s.id}>{s.name} ({Number(s.weight)} kg)</option>
                        ))}
                      </select>
                    </RowField>
                    <RowField label="Reg" className={`col-span-2 ${col.reg}`}>
                      <select value={item.regulator_number} onChange={(e) => setItem(index, 'regulator_number', e.target.value)}
                        className={`${inputClass} !mt-0 cursor-pointer lg:!px-1`}>
                        {REGULATORS.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </RowField>
                    <RowField label="Condition" className={`col-span-3 ${col.cond}`}>
                      <select value={item.condition} onChange={(e) => setItem(index, 'condition', e.target.value)}
                        className={`${inputClass} !mt-0 cursor-pointer`}>
                        <option value="filled">Filled</option>
                        <option value="empty">Empty</option>
                      </select>
                    </RowField>
                    <RowField label="Qty" className={`col-span-3 ${col.qty}`}>
                      <input type="number" required min="1" value={item.quantity} onChange={(e) => setItem(index, 'quantity', e.target.value)}
                        className={`${inputClass} !mt-0 !px-2`} title="Quantity" />
                    </RowField>
                    {showPrice && (
                    <>
                    <RowField label="Cylinder price" className="col-span-3 lg:col-span-2">
                      <input type="number" required min="0" step="0.01" placeholder="Per cylinder" value={item.cylinder_price}
                        onChange={(e) => setItem(index, 'cylinder_price', e.target.value)} className={`${inputClass} !mt-0`}
                        title="Price of one cylinder (or the full price if the supplier gives one price)" />
                    </RowField>
                    <RowField label="Gas price" className="col-span-3 lg:col-span-1">
                      <input type="number" min="0" step="0.01" placeholder={item.condition === 'empty' ? '-' : '0'} value={item.condition === 'empty' ? '' : item.gas_price}
                        disabled={item.condition === 'empty'} onChange={(e) => setItem(index, 'gas_price', e.target.value)}
                        className={`${inputClass} !mt-0 !px-2`} title="Gas price per cylinder (leave empty if included in cylinder price)" />
                    </RowField>
                    <RowField label="Total" className="col-span-5 lg:col-span-1 text-left lg:text-right">
                      <div className="text-sm font-bold">{formatCurrency(rowTotal(item))}</div>
                    </RowField>
                    </>
                    )}
                    <button type="button" disabled={items.length === 1} onClick={() => setItems((list) => list.filter((_, i) => i !== index))}
                      title="Remove row"
                      className="col-span-1 justify-self-center p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed">
                      <FaTrash size={12} />
                    </button>
                  </div>
                ))}
              </div>
              {showPrice && <p className="mt-2 text-xs text-slate-400">One combined price? Put it in "Cylinder price" and leave "Gas price" empty.</p>}
              <div className="mt-3 flex flex-wrap justify-end gap-x-6 gap-y-1 text-sm border-t border-slate-100 dark:border-slate-800 pt-3">
                <span>Filled: <strong>{filledCount}</strong></span>
                <span>Empty: <strong>{emptyCount}</strong></span>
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

export default CylinderPurchaseForm;
