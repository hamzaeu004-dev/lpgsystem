import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { FaTimes } from 'react-icons/fa';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { productSaleAPI } from '../../features/productSales/productSaleAPI';
import { fetchCustomers } from '../../features/customers/customerSlice';
import { formatCurrency } from '../../utils/helpers';
import { PAYMENT_METHODS } from '../../utils/constants';
import SaleProductsSection, { productPayload, productRowsTotal } from '../sales/SaleProductsSection';
import DiscountField, { discountError } from '../sales/DiscountField';

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7] disabled:opacity-50 disabled:cursor-not-allowed';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';

const customerModes = [
  { key: 'walk_in', label: 'Walk-in (pays now)' },
  { key: 'registered', label: 'Registered customer' },
  { key: 'new', label: 'New customer' },
];

/**
 * Sell only products (spare parts etc.) from the Products page. No gas or cylinder.
 * product: optional, the product whose Sell button was clicked (already added as the first line).
 * Customer modes work like the gas sale: walk-in pays in full, a customer can leave the rest on their ledger.
 */
const ProductSaleForm = ({ product, branches, defaultBranchId, onClose, onSaved }) => {
  const dispatch = useDispatch();
  const { customers } = useSelector((state) => state.customers);

  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState('walk_in');
  const [form, setForm] = useState({
    branch_id: defaultBranchId || branches.find((b) => b.status)?.id || '',
    customer_id: '',
    sale_date: format(new Date(), 'yyyy-MM-dd'),
    description: '',
    discount: '',
    paid_amount: '',
    payment_method: 'cash',
    reference_no: '',
  });
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '', type: 'domestic', address: '' });
  const [rows, setRows] = useState(() =>
    product ? [{ product_id: product.id, quantity: 1, rate: Number(product.sale_price) || '' }] : [{ product_id: '', quantity: 1, rate: '' }]
  );

  // Customer list for the "Registered customer" option
  useEffect(() => {
    dispatch(fetchCustomers());
  }, [dispatch]);

  const customerOptions = useMemo(
    // Only the selected branch's customers (each customer belongs to one branch)
    () => [...customers]
      .filter((c) => c.status && c.branch_id === Number(form.branch_id))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [customers, form.branch_id]
  );
  const selectedCustomer = customers.find((c) => c.id === Number(form.customer_id));

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const isWalkIn = mode === 'walk_in';
  const billAmount = productRowsTotal(rows); // before the discount
  const total = Math.round((billAmount - (Number(form.discount) || 0)) * 100) / 100;
  // Walk-in always pays the full amount
  const paid = isWalkIn ? total : Number(form.paid_amount) || 0;
  const before = mode === 'registered' && selectedCustomer ? Number(selectedCustomer.balance || 0) : 0;
  const balanceAfter = Math.round((before + total - paid) * 100) / 100;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const products = productPayload(rows);
    if (products.length === 0) {
      toast.error('Add at least one product.');
      return;
    }
    const ids = products.map((p) => p.product_id);
    if (new Set(ids).size !== ids.length) {
      toast.error('The same product is added twice. Increase the quantity instead.');
      return;
    }
    if (discountError(form.discount, billAmount)) {
      toast.error(discountError(form.discount, billAmount));
      return;
    }
    if (paid > total) {
      toast.error('Paid amount cannot be more than the bill.');
      return;
    }

    const data = {
      branch_id: Number(form.branch_id),
      sale_date: form.sale_date,
      description: form.description || null,
      reference_no: form.reference_no || null,
      discount: Number(form.discount) || 0,
      products,
    };
    if (!isWalkIn) data.paid_amount = paid;
    // Walk-in: method always needed. Customer: only when something is paid now.
    if (isWalkIn || paid > 0) data.payment_method = form.payment_method;
    if (mode === 'registered') data.customer_id = Number(form.customer_id);
    if (mode === 'new') {
      data.new_customer = {
        name: newCustomer.name.trim(),
        phone: newCustomer.phone.trim(),
        type: newCustomer.type,
        address: newCustomer.address || null,
      };
    }

    setSaving(true);
    try {
      const res = await productSaleAPI.create(data);
      toast.success(`Sale ${res.data.product_sale.invoice_number} saved.`);
      onSaved(isWalkIn ? null : res.data.product_sale.id); // a registered customer can get the bill as a message
    } catch {
      // e.g. "Only 2 ... in stock in this branch" — shown by interceptor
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
          className="relative my-auto w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
            <div>
              <h3 className="text-xl font-bold">Sell Products</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Spare parts and other products, without gas or cylinder</p>
            </div>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer">
              <FaTimes />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Customer mode */}
            <div className="flex flex-wrap gap-2">
              {customerModes.map((m) => (
                <button key={m.key} type="button" onClick={() => setMode(m.key)}
                  className={`px-4 py-2 rounded-xl text-sm font-bold border cursor-pointer transition-colors ${mode === m.key
                    ? 'bg-[#9B1C1C] text-white border-[#9B1C1C]'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                  {m.label}
                </button>
              ))}
            </div>

            {mode === 'registered' && (
              <div>
                <label className={labelClass}>Customer</label>
                <select required value={form.customer_id} onChange={(e) => setField('customer_id', e.target.value)} className={`${inputClass} cursor-pointer`}>
                  <option value="">Select customer</option>
                  {customerOptions.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} · {c.phone}</option>
                  ))}
                </select>
                {selectedCustomer && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Current balance:{' '}
                    <strong className={Number(selectedCustomer.balance) > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}>
                      {formatCurrency(Number(selectedCustomer.balance || 0))}
                    </strong>
                  </p>
                )}
              </div>
            )}

            {mode === 'new' && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700">
                <div>
                  <label className={labelClass}>Name</label>
                  <input type="text" required value={newCustomer.name} onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Phone</label>
                  <input type="text" required placeholder="03001234567" value={newCustomer.phone} onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Type</label>
                  <select value={newCustomer.type} onChange={(e) => setNewCustomer({ ...newCustomer, type: e.target.value })} className={`${inputClass} cursor-pointer`}>
                    <option value="domestic">Domestic</option>
                    <option value="commercial">Commercial</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Address</label>
                  <input type="text" placeholder="Optional" value={newCustomer.address} onChange={(e) => setNewCustomer({ ...newCustomer, address: e.target.value })} className={inputClass} />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <div>
                <label className={labelClass}>Branch</label>
                <select required value={form.branch_id} disabled={branches.length <= 1}
                  onChange={(e) => setForm((f) => ({ ...f, branch_id: e.target.value, customer_id: '' }))} className={`${inputClass} cursor-pointer`}>
                  <option value="">Select branch</option>
                  {branches.filter((b) => b.status || b.id === Number(form.branch_id)).map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Date</label>
                <input type="date" required value={form.sale_date} onChange={(e) => setField('sale_date', e.target.value)} className={inputClass} />
              </div>
              <div className="col-span-2 md:col-span-1">
                <label className={labelClass}>Note</label>
                <input type="text" placeholder="Optional" value={form.description} onChange={(e) => setField('description', e.target.value)} className={inputClass} />
              </div>
            </div>

            <SaleProductsSection title="Products" branchId={form.branch_id} rows={rows} setRows={setRows} />

            <DiscountField value={form.discount} billAmount={billAmount} onChange={setField} />

            <div className="text-right text-lg">
              {Number(form.discount) > 0 && (
                <span className="text-sm text-slate-500 mr-3">
                  Products {formatCurrency(billAmount)} − Discount {formatCurrency(Number(form.discount))} =
                </span>
              )}
              Total: <strong className="text-[#9B1C1C] dark:text-red-400">{formatCurrency(total)}</strong>
            </div>

            {/* Payment */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
              <div>
                <label className={labelClass}>Paid now</label>
                {isWalkIn ? (
                  <p className="mt-1 py-2 text-sm font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(total)} (full)</p>
                ) : (
                  <div className="flex gap-1">
                    <input type="number" min="0" step="0.01" placeholder="0" value={form.paid_amount}
                      onChange={(e) => setField('paid_amount', e.target.value)} className={inputClass} />
                    <button type="button" onClick={() => setField('paid_amount', total)}
                      className="mt-1 px-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                      title="Pay the full bill">
                      Full
                    </button>
                  </div>
                )}
              </div>
              <div>
                <label className={labelClass}>Method</label>
                <select disabled={!isWalkIn && paid <= 0} value={form.payment_method} onChange={(e) => setField('payment_method', e.target.value)} className={`${inputClass} cursor-pointer`}>
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Reference</label>
                <input type="text" disabled={!isWalkIn && paid <= 0} placeholder="Optional" value={form.reference_no}
                  onChange={(e) => setField('reference_no', e.target.value)} className={inputClass} />
              </div>
              <div className="text-sm text-right pb-2">
                {isWalkIn ? (
                  <span className="text-slate-500">No credit for walk-in customers</span>
                ) : (
                  <>
                    Customer balance after save:{' '}
                    <strong className={balanceAfter > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}>
                      {formatCurrency(balanceAfter)}
                    </strong>
                  </>
                )}
              </div>
            </div>

            <div className="pt-2 form-actions flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={onClose}
                className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
                {saving ? 'Saving...' : 'Save Sale'}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
};

export default ProductSaleForm;
