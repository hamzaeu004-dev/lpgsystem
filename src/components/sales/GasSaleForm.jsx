import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { FaTimes } from 'react-icons/fa';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { gasSaleAPI } from '../../features/gasSales/gasSaleAPI';
import { openCylinderAPI } from '../../features/openCylinders/openCylinderAPI';
import { formatCurrency } from '../../utils/helpers';
import { PAYMENT_METHODS } from '../../utils/constants';
import SaleProductsSection, { productRowsFromBill, productPayload, productRowsTotal } from './SaleProductsSection';
import ServiceChargesFields from './ServiceChargesFields';
import DiscountField, { discountError } from './DiscountField';
import { useSalePrices } from '../../features/salePrices/salePriceAPI';
import { can } from '../../utils/permissions';

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7] disabled:opacity-50 disabled:cursor-not-allowed';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';

const customerModes = [
  { key: 'walk_in', label: 'Walk-in (pays now)' },
  { key: 'registered', label: 'Registered customer' },
  { key: 'new', label: 'New customer' },
];

/**
 * Add / edit a loose parchun sale (by kg).
 * Customer modes:
 *  - walk_in: no name, must pay the full amount now (backend sets paid = total)
 *  - registered: pick a customer, can pay part and leave the rest as credit
 *  - new: register the walk-in right here (name + phone), then credit is allowed
 * When editing, the customer cannot be changed (backend does not allow it).
 */
const GasSaleForm = ({ gasSale, onClose, onSaved }) => {
  const isEdit = Boolean(gasSale);
  const { shops } = useSelector((state) => state.shops);
  const { customers } = useSelector((state) => state.customers);

  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState(isEdit ? (gasSale.customer_id ? 'registered' : 'walk_in') : 'walk_in');
  const [form, setForm] = useState(() =>
    isEdit
      ? {
          branch_id: gasSale.branch_id,
          customer_id: gasSale.customer_id || '',
          sale_date: gasSale.sale_date,
          quantity_kg: Number(gasSale.quantity_kg),
          rate: Number(gasSale.rate),
          description: gasSale.description || '',
          service_charges: Number(gasSale.service_charges) || '',
          service_note: gasSale.service_note || '',
          discount: Number(gasSale.discount) || '',
          paid_amount: Number(gasSale.paid_amount) || '',
          payment_method: gasSale.payment_method || 'cash',
          reference_no: gasSale.reference_no || '',
        }
      : {
          branch_id: shops.find((s) => s.status)?.id || '',
          customer_id: '',
          sale_date: format(new Date(), 'yyyy-MM-dd'),
          quantity_kg: '',
          rate: '',
          description: '',
          service_charges: '',
          service_note: '',
          discount: '',
          paid_amount: '',
          payment_method: 'cash',
          reference_no: '',
        }
  );
  // Gas price per kg from the Sale Prices form; a new sale starts with it
  const setPrice = useSalePrices()?.gas_per_kg ?? null;
  const atSetPrice = setPrice !== null && Number(form.rate) === setPrice;
  useEffect(() => {
    if (setPrice !== null) setForm((f) => (f.rate === '' ? { ...f, rate: setPrice } : f));
  }, [setPrice]);

  // Products sold on this bill (pipe, regulator etc.). Optional.
  const originalProductRows = useMemo(() => productRowsFromBill(gasSale), [gasSale]);
  const [productRows, setProductRows] = useState(originalProductRows);
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '', type: 'domestic', address: '' });

  const customerOptions = useMemo(
    // Only the selected branch's customers (each customer belongs to one branch)
    () => [...customers]
      .filter((c) => c.id === Number(form.customer_id) || (c.status && c.branch_id === Number(form.branch_id)))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [customers, form.customer_id, form.branch_id]
  );
  const selectedCustomer = customers.find((c) => c.id === Number(form.customer_id));

  // Gas left in the branch's open cylinders (a new sale cannot be more than this)
  const [openGasKg, setOpenGasKg] = useState(null);
  useEffect(() => {
    if (!form.branch_id) {
      setOpenGasKg(null);
      return;
    }
    let active = true;
    openCylinderAPI
      .getAll({ branch_id: form.branch_id })
      .then((res) => {
        if (active) setOpenGasKg(Number(res.data.available_kg));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [form.branch_id]);
  const notEnoughGas = !isEdit && openGasKg !== null && Number(form.quantity_kg || 0) > openGasKg; // checked again on save

  // The registered customer's last parchun sale (kg, rate, total), so staff can see the last price.
  // When editing, the sale being edited is skipped. undefined = still loading, null = no earlier sale.
  const [lastGasSale, setLastGasSale] = useState(null);
  useEffect(() => {
    if (mode !== 'registered' || !form.customer_id) {
      setLastGasSale(null);
      return;
    }
    let active = true;
    setLastGasSale(undefined);
    gasSaleAPI
      .getAll({ customer_id: form.customer_id })
      .then((res) => {
        // Backend sends the newest sale first
        if (active) setLastGasSale(res.data.gas_sales.find((s) => !isEdit || s.id !== gasSale.id) || null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [mode, form.customer_id, isEdit, gasSale]);

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const isWalkIn = mode === 'walk_in';
  const gasKg = Number(form.quantity_kg) || 0;
  const hasProducts = productRows.some((r) => r.product_id);
  const gasTotal = Math.round(gasKg * (Number(form.rate) || 0) * 100) / 100;
  const productsTotal = productRowsTotal(productRows);
  const serviceCharges = Number(form.service_charges) || 0; // optional repair / service on the same bill
  const billAmount = gasTotal + productsTotal + serviceCharges; // before the discount
  const total = Math.round((billAmount - (Number(form.discount) || 0)) * 100) / 100;
  // Walk-in always pays the full amount
  const paid = isWalkIn ? total : Number(form.paid_amount) || 0;

  // Customer ledger preview (the backend does the real check).
  // "before" = customer's balance without this sale. When editing, the customer's current balance
  // already includes this sale's old unpaid part, so take it out first.
  // It can be negative: e.g. this bill was already paid later from the ledger.
  const oldUnpaid = isEdit ? Number(gasSale.total_amount) - Number(gasSale.paid_amount) : 0;
  const before = mode === 'registered' && selectedCustomer ? Number(selectedCustomer.balance || 0) - oldUnpaid : 0;
  const udhaarAfter = Math.round((before + total - paid) * 100) / 100;
  // Paying more than this would make the ledger go below zero (advance is not allowed)
  const maxPaid = Math.max(0, Math.min(total, Math.round((before + total) * 100) / 100));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (gasKg <= 0 && !hasProducts && serviceCharges <= 0) {
      toast.error('Enter the gas quantity, add a product or add service charges.');
      return;
    }
    if (notEnoughGas) {
      toast.error(openGasKg > 0
        ? `Only ${openGasKg.toLocaleString(undefined, { maximumFractionDigits: 3 })} kg gas is left in open cylinders. Enter less or open a new cylinder.`
        : 'No gas left in open cylinders. Open a new cylinder first.');
      return;
    }
    const ids = productRows.filter((r) => r.product_id).map((r) => Number(r.product_id));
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
    if (!isWalkIn && paid > maxPaid) {
      toast.error(`Customer ledger allows at most ${formatCurrency(maxPaid)} now. Part of this bill is already paid from the ledger.`);
      return;
    }

    const data = {
      sale_date: form.sale_date,
      quantity_kg: gasKg,
      rate: Number(form.rate) || 0,
      products: productPayload(productRows),
      service_charges: serviceCharges,
      service_note: serviceCharges > 0 ? form.service_note.trim() || null : null,
      discount: Number(form.discount) || 0,
      description: form.description || null,
      reference_no: form.reference_no || null,
    };
    if (!isWalkIn) data.paid_amount = paid;
    // Walk-in: method always needed. Customer: only when something is paid now.
    if (isWalkIn || paid > 0) data.payment_method = form.payment_method;

    if (!isEdit) {
      data.branch_id = Number(form.branch_id);
      if (mode === 'registered') data.customer_id = Number(form.customer_id);
      if (mode === 'new') {
        data.new_customer = {
          name: newCustomer.name.trim(),
          phone: newCustomer.phone.trim(),
          type: newCustomer.type,
          address: newCustomer.address || null,
        };
      }
    }

    setSaving(true);
    try {
      let newSaleId = null;
      if (isEdit) {
        await gasSaleAPI.update(gasSale.id, data);
        toast.success('Parchun sale updated.');
      } else {
        const res = await gasSaleAPI.create(data);
        toast.success(`Parchun sale ${res.data.gas_sale.invoice_number} saved.`);
        if (!isWalkIn) newSaleId = res.data.gas_sale.id; // a registered customer can get the bill as a message
      }
      onSaved(newSaleId);
    } catch {
      // e.g. "phone number is already registered" — shown by interceptor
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
              <h3 className="text-xl font-bold">{isEdit ? `Edit Parchun Sale ${gasSale.invoice_number}` : 'New Parchun Sale'}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Customer brings own cylinder; gas is filled by kg</p>
            </div>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer">
              <FaTimes />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Customer mode */}
            <div className="flex flex-wrap gap-2">
              {customerModes.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  disabled={isEdit && m.key !== mode}
                  onClick={() => setMode(m.key)}
                  className={`px-4 py-2 rounded-xl text-sm font-bold border cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${mode === m.key
                      ? 'bg-[#9B1C1C] text-white border-[#9B1C1C]'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {mode === 'registered' && (
              <div>
                <label className={labelClass}>Customer</label>
                <select required disabled={isEdit} value={form.customer_id} onChange={(e) => setField('customer_id', e.target.value)} className={`${inputClass} cursor-pointer`}>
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
                {selectedCustomer && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Last gas purchase:{' '}
                    {lastGasSale === undefined ? (
                      <span>loading...</span>
                    ) : lastGasSale ? (
                      <>
                        <strong className="text-slate-700 dark:text-slate-200">{lastGasSale.sale_date}</strong>
                        {' '}({lastGasSale.invoice_number}) · {Number(lastGasSale.quantity_kg)} kg @ {formatCurrency(Number(lastGasSale.rate))}/kg
                        {' '}· Bill <strong className="text-slate-700 dark:text-slate-200">{formatCurrency(Number(lastGasSale.total_amount))}</strong>
                      </>
                    ) : (
                      <span>first gas purchase</span>
                    )}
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

            {/* Sale fields */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className={labelClass}>Branch</label>
                <select required disabled={isEdit} value={form.branch_id} onChange={(e) => setForm((f) => ({ ...f, branch_id: e.target.value, customer_id: '' }))} className={`${inputClass} cursor-pointer`}>
                  <option value="">Select</option>
                  {shops.filter((s) => s.status || s.id === form.branch_id).map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Date</label>
                <input type="date" required value={form.sale_date} onChange={(e) => setField('sale_date', e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Gas (kg)</label>
                <input type="number" required={!hasProducts && serviceCharges <= 0} min="0" step="0.01" placeholder={hasProducts || serviceCharges > 0 ? '0 = no gas' : 'e.g. 5'} value={form.quantity_kg}
                  onChange={(e) => setField('quantity_kg', e.target.value)}
                  className={`${inputClass} ${notEnoughGas ? '!border-red-500 !ring-2 !ring-red-500/30' : ''}`} />
                {notEnoughGas ? (
                  <p role="alert" className="text-[11px] mt-1 px-2 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 font-bold">
                    {openGasKg > 0
                      ? `Only ${openGasKg.toLocaleString(undefined, { maximumFractionDigits: 3 })} kg gas left. Enter less or open a new cylinder.`
                      : 'No gas left in open cylinders. Open a new cylinder first.'}
                  </p>
                ) : !isEdit && openGasKg !== null && (
                  <p className={`text-[11px] mt-1 ${notEnoughGas || openGasKg === 0 ? 'text-red-500 font-bold' : 'text-slate-400'}`}>
                    {openGasKg === 0
                      ? 'No open cylinder. Open one first.'
                      : `Open cylinders: ${openGasKg.toLocaleString(undefined, { maximumFractionDigits: 3 })} kg left`}
                  </p>
                )}
              </div>
              <div>
                <label className={labelClass}>Rate per kg</label>
                <input type="number" required={gasKg > 0} min={gasKg > 0 ? '0.01' : '0'} step="0.01" placeholder="e.g. 320" value={form.rate}
                  onChange={(e) => setField('rate', e.target.value)} className={`${inputClass} read-only:opacity-70`}
                  readOnly={atSetPrice && !can('sale-prices.update')} title={atSetPrice ? 'This is the set price. Use Discount to take less.' : undefined} />
                {setPrice !== null && !atSetPrice && (
                  <button type="button" onClick={() => setField('rate', setPrice)} title="Use the set price"
                    className="mt-1 text-[11px] font-bold text-amber-600 dark:text-amber-400 underline cursor-pointer">
                    Set price: {formatCurrency(setPrice)}
                  </button>
                )}
              </div>
              <div className="col-span-2 md:col-span-4">
                <label className={labelClass}>Note</label>
                <input type="text" placeholder="Optional" value={form.description} onChange={(e) => setField('description', e.target.value)} className={inputClass} />
              </div>
            </div>

            {/* Products bought with the gas (optional) */}
            <SaleProductsSection branchId={form.branch_id} rows={productRows} setRows={setProductRows} originalRows={originalProductRows} />

            {/* Repair / service done for the customer (optional) */}
            <ServiceChargesFields charges={form.service_charges} note={form.service_note} onChange={setField} />

            <DiscountField value={form.discount} billAmount={billAmount} onChange={setField} />

            <div className="text-right text-lg">
              {(hasProducts || serviceCharges > 0 || Number(form.discount) > 0) && (
                <span className="text-sm text-slate-500 mr-3">
                  Gas {formatCurrency(gasTotal)}
                  {hasProducts && ` + Products ${formatCurrency(productsTotal)}`}
                  {serviceCharges > 0 && ` + Service ${formatCurrency(serviceCharges)}`}
                  {Number(form.discount) > 0 && ` − Discount ${formatCurrency(Number(form.discount))}`} =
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
                    <button type="button" onClick={() => setField('paid_amount', maxPaid)}
                      className="mt-1 px-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                      title="Pay the most allowed">
                      Full
                    </button>
                  </div>
                )}
                {!isWalkIn && maxPaid < total && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">Max: {formatCurrency(maxPaid)} (rest already paid from ledger)</p>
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
                    <strong className={udhaarAfter > 0 ? 'text-rose-600 dark:text-rose-400' : udhaarAfter < 0 ? 'text-red-600' : 'text-emerald-600 dark:text-emerald-400'}>
                      {formatCurrency(udhaarAfter)}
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

export default GasSaleForm;
