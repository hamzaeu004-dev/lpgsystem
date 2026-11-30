import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { FaTimes, FaPlus, FaTrash } from 'react-icons/fa';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { cylinderSaleAPI } from '../../features/cylinderSales/cylinderSaleAPI';
import { cylinderAPI } from '../../features/cylinders/cylinderAPI';
import { formatCurrency } from '../../utils/helpers';
import { PAYMENT_METHODS } from '../../utils/constants';

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7] disabled:opacity-50 disabled:cursor-not-allowed';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';
const colLabel = 'text-[10px] font-bold uppercase text-slate-400';

const emptyItem = { cylinder_size_id: '', regulator_number: 20, quantity: 1, rate_type: 'per_cylinder', rate: '', empty_returned: 1 };
const stockKey = (sizeId, reg) => `${Number(sizeId)}-${Number(reg)}`;

/**
 * Add / edit a cylinder sale to a registered customer.
 * Each row: size, regulator, quantity, rate (per cylinder or per kg) and empties returned.
 * Empties not returned stay pending on the customer; the unpaid amount goes to their khata.
 * Branch and customer cannot be changed when editing (backend does not allow it).
 */
const CylinderSaleForm = ({ sale, onClose, onSaved }) => {
  const isEdit = Boolean(sale);
  const { shops } = useSelector((state) => state.shops);
  const { customers } = useSelector((state) => state.customers);
  const { sizes } = useSelector((state) => state.cylinders);

  const [saving, setSaving] = useState(false);
  const [stock, setStock] = useState({}); // "sizeId-reg" => filled quantity in the selected branch
  const [form, setForm] = useState(() =>
    isEdit
      ? {
          branch_id: sale.branch_id,
          customer_id: sale.customer_id,
          sale_date: sale.sale_date,
          description: sale.description || '',
          paid_amount: Number(sale.paid_amount) || '',
          payment_method: sale.payment?.payment_method || 'cash',
          reference_no: sale.payment?.reference_no || '',
        }
      : {
          branch_id: shops.find((s) => s.status)?.id || '',
          customer_id: '',
          sale_date: format(new Date(), 'yyyy-MM-dd'),
          description: '',
          paid_amount: '',
          payment_method: 'cash',
          reference_no: '',
        }
  );
  const [items, setItems] = useState(() =>
    isEdit
      ? sale.items.map((i) => ({
          cylinder_size_id: i.cylinder_size_id,
          regulator_number: i.regulator_number,
          quantity: i.quantity,
          rate_type: i.rate_type,
          rate: Number(i.rate),
          empty_returned: i.empty_returned,
        }))
      : [{ ...emptyItem }]
  );

  // Filled stock of the selected branch, to show next to each row
  useEffect(() => {
    if (!form.branch_id) return;
    let active = true;
    cylinderAPI
      .getStock(form.branch_id)
      .then((res) => {
        if (!active) return;
        const map = {};
        res.data.stocks.forEach((s) => {
          map[stockKey(s.cylinder_size_id, s.regulator_number)] = s.filled_quantity;
        });
        // When editing, this sale's own cylinders are already taken out of stock; count them as available
        if (isEdit) {
          sale.items.forEach((i) => {
            const key = stockKey(i.cylinder_size_id, i.regulator_number);
            map[key] = (map[key] || 0) + i.quantity;
          });
        }
        setStock(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [form.branch_id, isEdit, sale]);

  const sizeOptions = useMemo(() => {
    const usedIds = items.map((i) => Number(i.cylinder_size_id));
    return sizes.filter((s) => s.status || usedIds.includes(s.id));
  }, [sizes, items]);

  const customerOptions = useMemo(
    () => [...customers].filter((c) => c.status || c.id === form.customer_id).sort((a, b) => a.name.localeCompare(b.name)),
    [customers, form.customer_id]
  );
  const selectedCustomer = customers.find((c) => c.id === Number(form.customer_id));

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const setItem = (index, key, value) =>
    setItems((list) =>
      list.map((item, i) => {
        if (i !== index) return item;
        const next = { ...item, [key]: value };
        // Usually all empties come back: keep "empty returned" following the quantity until the user changes it
        if (key === 'quantity' && Number(item.empty_returned) === Number(item.quantity)) {
          next.empty_returned = value;
        }
        return next;
      })
    );

  // Live preview. per_kg: quantity x weight x rate, per_cylinder: quantity x rate
  const rowTotal = (item) => {
    const qty = Number(item.quantity) || 0;
    const rate = Number(item.rate) || 0;
    if (item.rate_type === 'per_kg') {
      const size = sizes.find((s) => s.id === Number(item.cylinder_size_id));
      return size ? qty * Number(size.weight) * rate : 0;
    }
    return qty * rate;
  };
  const totalAmount = items.reduce((sum, item) => sum + rowTotal(item), 0);
  const totalQty = items.reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
  const pendingEmpties = items.reduce((sum, i) => sum + Math.max((Number(i.quantity) || 0) - (Number(i.empty_returned) || 0), 0), 0);
  const paid = Number(form.paid_amount) || 0;

  // Customer khata preview (the backend does the real check).
  // "before" = customer's udhaar without this sale. When editing, the current balance already
  // includes this sale's old unpaid part, so take it out first. It can be negative when this
  // bill was already paid later from the khata.
  const oldUnpaid = isEdit ? Number(sale.total_amount) - Number(sale.paid_amount) : 0;
  const before = selectedCustomer ? Number(selectedCustomer.balance || 0) - oldUnpaid : 0;
  const roundedTotal = Math.round(totalAmount * 100) / 100;
  const udhaarAfter = Math.round((before + roundedTotal - paid) * 100) / 100;
  // Paying more than this would make the khata go below zero (advance is not allowed)
  const maxPaid = Math.max(0, Math.min(roundedTotal, Math.round((before + roundedTotal) * 100) / 100));

  const handleSubmit = async (e) => {
    e.preventDefault();

    const keys = items.map((i) => stockKey(i.cylinder_size_id, i.regulator_number));
    if (new Set(keys).size !== keys.length) {
      toast.error('Same cylinder size and regulator is added twice. Increase the quantity instead.');
      return;
    }
    if (items.some((i) => Number(i.empty_returned) > Number(i.quantity))) {
      toast.error('Empty returned cannot be more than the quantity sold.');
      return;
    }
    if (paid > totalAmount) {
      toast.error('Paid amount cannot be more than the bill.');
      return;
    }
    if (paid > maxPaid) {
      toast.error(`Customer khata allows at most ${formatCurrency(maxPaid)} now. This bill is already paid from the khata.`);
      return;
    }

    const data = {
      sale_date: form.sale_date,
      description: form.description || null,
      items: items.map((i) => ({
        cylinder_size_id: Number(i.cylinder_size_id),
        regulator_number: Number(i.regulator_number),
        quantity: Number(i.quantity),
        rate_type: i.rate_type,
        rate: Number(i.rate),
        empty_returned: Number(i.empty_returned) || 0,
      })),
      paid_amount: paid,
      reference_no: form.reference_no || null,
    };
    if (paid > 0) data.payment_method = form.payment_method;
    if (!isEdit) {
      data.branch_id = Number(form.branch_id);
      data.customer_id = Number(form.customer_id);
    }

    setSaving(true);
    try {
      if (isEdit) {
        await cylinderSaleAPI.update(sale.id, data);
        toast.success('Sale updated. Stock and customer khata adjusted.');
      } else {
        const res = await cylinderSaleAPI.create(data);
        toast.success(`Sale ${res.data.sale.invoice_number} saved.`);
      }
      onSaved();
    } catch {
      // e.g. "only 2 filled cylinder(s) in this branch" — shown by interceptor
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 w-screen h-screen z-[9999] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative my-auto w-full max-w-4xl bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
            <div>
              <h3 className="text-xl font-bold">{isEdit ? `Edit Sale ${sale.invoice_number}` : 'New Cylinder Sale'}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Filled cylinders out, empties back. Invoice number is created automatically.</p>
            </div>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer">
              <FaTimes />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Header fields */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className={labelClass}>Branch</label>
                <select required disabled={isEdit} value={form.branch_id} onChange={(e) => setField('branch_id', e.target.value)} className={`${inputClass} cursor-pointer`}>
                  <option value="">Select branch</option>
                  {shops.filter((s) => s.status || s.id === form.branch_id).map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="col-span-2 md:col-span-1">
                <label className={labelClass}>Customer</label>
                <select required disabled={isEdit} value={form.customer_id} onChange={(e) => setField('customer_id', e.target.value)} className={`${inputClass} cursor-pointer`}>
                  <option value="">Select customer</option>
                  {customerOptions.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} · {c.phone}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Date</label>
                <input type="date" required value={form.sale_date} onChange={(e) => setField('sale_date', e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Note</label>
                <input type="text" placeholder="Optional" value={form.description} onChange={(e) => setField('description', e.target.value)} className={inputClass} />
              </div>
            </div>
            {selectedCustomer && (
              <p className="text-xs text-slate-500 dark:text-slate-400 -mt-2">
                {selectedCustomer.type === 'commercial' ? 'Commercial' : 'Domestic'} customer · current udhaar{' '}
                <strong className={Number(selectedCustomer.balance) > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}>
                  {formatCurrency(Number(selectedCustomer.balance || 0))}
                </strong>
              </p>
            )}

            {/* Items */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className={labelClass}>Cylinders sold</span>
                <button type="button" onClick={() => setItems((list) => [...list, { ...emptyItem }])}
                  className="flex items-center gap-1 text-xs font-bold text-[#9B1C1C] dark:text-red-400 hover:underline cursor-pointer">
                  <FaPlus size={10} /> Add row
                </button>
              </div>

              <div className="hidden md:grid grid-cols-12 gap-2 mb-1 px-1">
                <span className={`${colLabel} col-span-3`}>Cylinder</span>
                <span className={`${colLabel} col-span-1`}>Reg</span>
                <span className={`${colLabel} col-span-1`}>Qty</span>
                <span className={`${colLabel} col-span-2`}>Rate type</span>
                <span className={`${colLabel} col-span-2`}>Rate</span>
                <span className={`${colLabel} col-span-1`}>Empty back</span>
                <span className={`${colLabel} col-span-1 text-right`}>Total</span>
              </div>

              <div className="space-y-2">
                {items.map((item, index) => {
                  const available = item.cylinder_size_id ? stock[stockKey(item.cylinder_size_id, item.regulator_number)] ?? 0 : null;
                  const short = available !== null && Number(item.quantity) > available;
                  return (
                    <div key={index}>
                      <div className="grid grid-cols-12 gap-2 items-center">
                        <select required value={item.cylinder_size_id} onChange={(e) => setItem(index, 'cylinder_size_id', e.target.value)}
                          className={`${inputClass} !mt-0 col-span-3 cursor-pointer`}>
                          <option value="">Size</option>
                          {sizeOptions.map((s) => (
                            <option key={s.id} value={s.id}>{s.name} ({Number(s.weight)} kg)</option>
                          ))}
                        </select>
                        <select value={item.regulator_number} onChange={(e) => setItem(index, 'regulator_number', e.target.value)}
                          className={`${inputClass} !mt-0 col-span-1 cursor-pointer !px-1`}>
                          <option value={20}>20</option>
                          <option value={22}>22</option>
                        </select>
                        <input type="number" required min="1" value={item.quantity} onChange={(e) => setItem(index, 'quantity', e.target.value)}
                          className={`${inputClass} !mt-0 col-span-1 !px-2`} title="Quantity" />
                        <select value={item.rate_type} onChange={(e) => setItem(index, 'rate_type', e.target.value)}
                          className={`${inputClass} !mt-0 col-span-2 cursor-pointer`}>
                          <option value="per_cylinder">Per cylinder</option>
                          <option value="per_kg">Per kg</option>
                        </select>
                        <input type="number" required min="0.01" step="0.01" placeholder={item.rate_type === 'per_kg' ? 'Rs / kg' : 'Rs / cylinder'}
                          value={item.rate} onChange={(e) => setItem(index, 'rate', e.target.value)} className={`${inputClass} !mt-0 col-span-2`} />
                        <input type="number" required min="0" max={item.quantity} value={item.empty_returned}
                          onChange={(e) => setItem(index, 'empty_returned', e.target.value)}
                          className={`${inputClass} !mt-0 col-span-1 !px-2`} title="Empty cylinders the customer gave back now" />
                        <div className="col-span-1 text-right text-sm font-bold">{formatCurrency(rowTotal(item))}</div>
                        <button type="button" disabled={items.length === 1} onClick={() => setItems((list) => list.filter((_, i) => i !== index))}
                          title="Remove row"
                          className="col-span-1 justify-self-center p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed">
                          <FaTrash size={12} />
                        </button>
                      </div>
                      {available !== null && (
                        <p className={`text-[11px] mt-0.5 ml-1 ${short ? 'text-red-500 font-bold' : 'text-slate-400'}`}>
                          In stock: {available} filled{short ? ' — not enough' : ''}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex justify-end gap-6 text-sm border-t border-slate-100 dark:border-slate-800 pt-3">
                <span>Cylinders: <strong>{totalQty}</strong></span>
                <span>Pending empty: <strong className={pendingEmpties > 0 ? 'text-amber-600 dark:text-amber-400' : ''}>{pendingEmpties}</strong></span>
                <span>Bill: <strong className="text-rose-600 dark:text-rose-400">{formatCurrency(totalAmount)}</strong></span>
              </div>
            </div>

            {/* Payment at sale */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
              <div>
                <label className={labelClass}>Paid now</label>
                <div className="flex gap-1">
                  <input type="number" min="0" step="0.01" placeholder="0" value={form.paid_amount}
                    onChange={(e) => setField('paid_amount', e.target.value)} className={inputClass} />
                  <button type="button" onClick={() => setField('paid_amount', maxPaid)}
                    className="mt-1 px-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                    title="Pay the most allowed">
                    Full
                  </button>
                </div>
                {maxPaid < roundedTotal && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">Max: {formatCurrency(maxPaid)} (rest already paid from khata)</p>
                )}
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
                Customer udhaar after save:{' '}
                <strong className={udhaarAfter > 0 ? 'text-rose-600 dark:text-rose-400' : udhaarAfter < 0 ? 'text-red-600' : 'text-emerald-600 dark:text-emerald-400'}>
                  {formatCurrency(udhaarAfter)}
                </strong>
              </div>
            </div>

            <div className="pt-2 flex justify-end space-x-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={onClose}
                className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
                {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Save Sale'}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
};

export default CylinderSaleForm;
