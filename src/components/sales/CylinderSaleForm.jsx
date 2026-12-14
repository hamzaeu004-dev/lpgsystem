import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { FaTimes, FaPlus, FaTrash } from 'react-icons/fa';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { cylinderSaleAPI } from '../../features/cylinderSales/cylinderSaleAPI';
import { cylinderAPI } from '../../features/cylinders/cylinderAPI';
import { customerAPI } from '../../features/customers/customerAPI';
import { formatCurrency, cylinderList } from '../../utils/helpers';
import { PAYMENT_METHODS } from '../../utils/constants';
import SaleProductsSection, { productRowsFromBill, productPayload, productRowsTotal } from './SaleProductsSection';
import ServiceChargesFields from './ServiceChargesFields';
import DiscountField, { discountError } from './DiscountField';
import { useSalePrices } from '../../features/salePrices/salePriceAPI';
import { can } from '../../utils/permissions';
import RowField, { billRowClass } from '../common/RowField';

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7] disabled:opacity-50 disabled:cursor-not-allowed';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';
const colLabel = 'text-[10px] font-bold uppercase text-slate-400';

const emptyItem = {
  cylinder_size_id: '', regulator_number: 20, sale_for: 'home', quantity: 1, rate_type: 'per_cylinder', rate: '', empty_returned: 1,
  empty_cylinder_size_id: '', empty_regulator_number: '', // the customer's cylinder, only when different from the one sold
};
/** The price set in the Sale Prices form for this row, or null. Per kg uses the gas price. */
const setPriceOf = (prices, item) =>
  (item.rate_type === 'per_kg' ? prices?.gas_per_kg : prices?.cylinders?.[item.cylinder_size_id]) ?? null;

const stockKey = (sizeId, reg) => `${Number(sizeId)}-${Number(reg)}`;

/**
 * Add / edit a cylinder sale to a registered customer.
 * Each row: size, regulator, quantity, rate (per cylinder or per kg) and empties returned.
 * Empties not returned stay pending on the customer; the unpaid amount goes to their ledger.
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
          service_charges: Number(sale.service_charges) || '',
          service_note: sale.service_note || '',
          discount: Number(sale.discount) || '',
          paid_amount: Number(sale.paid_amount) || '',
          payment_method: sale.payment?.payment_method || 'cash',
          reference_no: sale.payment?.reference_no || '',
        }
      : {
          branch_id: shops.find((s) => s.status)?.id || '',
          customer_id: '',
          sale_date: format(new Date(), 'yyyy-MM-dd'),
          description: '',
          service_charges: '',
          service_note: '',
          discount: '',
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
          sale_for: i.sale_for || 'home',
          quantity: i.quantity,
          rate_type: i.rate_type,
          rate: Number(i.rate),
          empty_returned: i.empty_returned,
          empty_cylinder_size_id: i.empty_cylinder_size_id || '',
          empty_regulator_number: i.empty_regulator_number || '',
        }))
      : [{ ...emptyItem }]
  );

  // Prices from the Sale Prices form. Rows already picked while they were loading get their rate now.
  const prices = useSalePrices();
  useEffect(() => {
    if (prices) setItems((list) => list.map((i) => (i.rate === '' ? { ...i, rate: setPriceOf(prices, i) ?? '' } : i)));
  }, [prices]);

  // Products sold on this bill (pipe, regulator etc.). Optional.
  const originalProductRows = useMemo(() => productRowsFromBill(sale), [sale]);
  const [productRows, setProductRows] = useState(originalProductRows);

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
    // Only the selected branch's customers (each customer belongs to one branch)
    () => [...customers]
      .filter((c) => c.id === Number(form.customer_id) || (c.status && c.branch_id === Number(form.branch_id)))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [customers, form.customer_id, form.branch_id]
  );
  const selectedCustomer = customers.find((c) => c.id === Number(form.customer_id));

  // All empty cylinders this customer still has to return (from every old sale), shown under the customer
  const [customerPending, setCustomerPending] = useState([]);
  useEffect(() => {
    if (!form.customer_id) {
      setCustomerPending([]);
      return;
    }
    let active = true;
    customerAPI
      .getLedger(form.customer_id)
      .then((res) => {
        if (active) setCustomerPending(res.data.pending_cylinders || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [form.customer_id]);
  const customerPendingTotal = customerPending.reduce((sum, p) => sum + Number(p.pending), 0);

  // The customer's last cylinder sale (date, items, rates, total), so staff can see the last price.
  // When editing, the sale being edited is skipped. undefined = still loading, null = no earlier sale.
  const [lastSale, setLastSale] = useState(null);
  useEffect(() => {
    if (!form.customer_id) {
      setLastSale(null);
      return;
    }
    let active = true;
    setLastSale(undefined);
    cylinderSaleAPI
      .getAll({ customer_id: form.customer_id })
      .then((res) => {
        // Backend sends the newest sale first
        if (active) setLastSale(res.data.sales.find((s) => !isEdit || s.id !== sale.id) || null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [form.customer_id, isEdit, sale]);

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  // Default Home/Shop for a row: from the customer type (commercial = shop). Each row can still be changed.
  const defaultSaleFor = (customer) => (customer?.type === 'commercial' ? 'shop' : 'home');

  const handleCustomerChange = (customerId) => {
    const customer = customers.find((c) => c.id === Number(customerId));
    setForm((f) => ({ ...f, customer_id: customerId }));
    setItems((list) => list.map((item) => ({ ...item, sale_for: defaultSaleFor(customer) })));
  };
  const setItem = (index, key, value) =>
    setItems((list) =>
      list.map((item, i) => {
        if (i !== index) return item;
        const next = { ...item, [key]: value };
        // Usually all empties come back: keep "empty returned" following the quantity until the user changes it
        if (key === 'quantity' && Number(item.empty_returned) === Number(item.quantity)) {
          next.empty_returned = value;
        }
        // Another cylinder or rate type: take its set price
        if (prices && (key === 'cylinder_size_id' || key === 'rate_type')) {
          next.rate = setPriceOf(prices, next) ?? '';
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
  const cylindersTotal = items.reduce((sum, item) => sum + rowTotal(item), 0);
  const productsTotal = productRowsTotal(productRows);
  const serviceCharges = Number(form.service_charges) || 0; // optional repair / service on the same bill
  const billAmount = cylindersTotal + productsTotal + serviceCharges; // before the discount
  const totalAmount = billAmount - (Number(form.discount) || 0);
  const totalQty = items.reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
  const pendingEmpties = items.reduce((sum, i) => sum + Math.max((Number(i.quantity) || 0) - (Number(i.empty_returned) || 0), 0), 0);
  const paid = Number(form.paid_amount) || 0;

  // Customer ledger preview (the backend does the real check).
  // "before" = customer's balance without this sale. When editing, the current balance already
  // includes this sale's old unpaid part, so take it out first. It can be negative when this
  // bill was already paid later from the ledger.
  const oldUnpaid = isEdit ? Number(sale.total_amount) - Number(sale.paid_amount) : 0;
  const before = selectedCustomer ? Number(selectedCustomer.balance || 0) - oldUnpaid : 0;
  const roundedTotal = Math.round(totalAmount * 100) / 100;
  const udhaarAfter = Math.round((before + roundedTotal - paid) * 100) / 100;
  // Paying more than this would make the ledger go below zero (advance is not allowed)
  const maxPaid = Math.max(0, Math.min(roundedTotal, Math.round((before + roundedTotal) * 100) / 100));

  const handleSubmit = async (e) => {
    e.preventDefault();

    const keys = items.map((i) => `${stockKey(i.cylinder_size_id, i.regulator_number)}-${i.sale_for}`);
    if (new Set(keys).size !== keys.length) {
      toast.error('Same cylinder, regulator and Home/Shop is added twice. Increase the quantity instead.');
      return;
    }
    const productIds = productRows.filter((r) => r.product_id).map((r) => Number(r.product_id));
    if (new Set(productIds).size !== productIds.length) {
      toast.error('The same product is added twice. Increase the quantity instead.');
      return;
    }
    if (items.some((i) => Number(i.empty_returned) > Number(i.quantity))) {
      toast.error('Empty returned cannot be more than the quantity sold.');
      return;
    }
    if (discountError(form.discount, billAmount)) {
      toast.error(discountError(form.discount, billAmount));
      return;
    }
    if (paid > totalAmount) {
      toast.error('Paid amount cannot be more than the bill.');
      return;
    }
    if (paid > maxPaid) {
      toast.error(`Customer ledger allows at most ${formatCurrency(maxPaid)} now. Part of this bill is already paid from the ledger.`);
      return;
    }

    const data = {
      sale_date: form.sale_date,
      description: form.description || null,
      items: items.map((i) => ({
        cylinder_size_id: Number(i.cylinder_size_id),
        regulator_number: Number(i.regulator_number),
        sale_for: i.sale_for,
        quantity: Number(i.quantity),
        rate_type: i.rate_type,
        rate: Number(i.rate),
        empty_returned: Number(i.empty_returned) || 0,
        // Record only: which cylinder the customer gave (not sent = same as sold)
        empty_cylinder_size_id: Number(i.empty_returned) > 0 && i.empty_cylinder_size_id ? Number(i.empty_cylinder_size_id) : null,
        empty_regulator_number: Number(i.empty_returned) > 0 && i.empty_cylinder_size_id ? Number(i.empty_regulator_number || i.regulator_number) : null,
      })),
      products: productPayload(productRows),
      service_charges: serviceCharges,
      service_note: serviceCharges > 0 ? form.service_note.trim() || null : null,
      discount: Number(form.discount) || 0,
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
      let newSaleId = null;
      if (isEdit) {
        await cylinderSaleAPI.update(sale.id, data);
        toast.success('Sale updated. Stock and customer ledger adjusted.');
      } else {
        const res = await cylinderSaleAPI.create(data);
        toast.success(`Sale ${res.data.sale.invoice_number} saved.`);
        newSaleId = res.data.sale.id;
      }
      onSaved(newSaleId);
    } catch {
      // e.g. "only 2 filled cylinder(s) in this branch" — shown by interceptor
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
                <select required disabled={isEdit} value={form.branch_id} onChange={(e) => setForm((f) => ({ ...f, branch_id: e.target.value, customer_id: '' }))} className={`${inputClass} cursor-pointer`}>
                  <option value="">Select branch</option>
                  {shops.filter((s) => s.status || s.id === form.branch_id).map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="col-span-2 md:col-span-1">
                <label className={labelClass}>Customer</label>
                <select required disabled={isEdit} value={form.customer_id} onChange={(e) => handleCustomerChange(e.target.value)} className={`${inputClass} cursor-pointer`}>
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

            {/* One short line about the selected customer: balance, pending empties, important note */}
            {selectedCustomer && (
              <div className="-mt-2 text-xs text-slate-500 dark:text-slate-400 space-y-0.5">
                <p>
                  Balance:{' '}
                  <strong className={Number(selectedCustomer.balance) > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}>
                    {formatCurrency(Number(selectedCustomer.balance || 0))}
                  </strong>
                  {' · '}Pending empty:{' '}
                  {customerPendingTotal === 0 ? (
                    <strong className="text-emerald-600 dark:text-emerald-400">None</strong>
                  ) : (
                    <strong className="text-amber-600 dark:text-amber-400">
                      {customerPending.map((p) => `${p.pending} × ${p.cylinder_size} reg ${p.regulator_number}`).join(', ')}
                    </strong>
                  )}
                </p>
                {/* Last purchase: what they took, at what rate, and the bill */}
                <p>
                  Last purchase:{' '}
                  {lastSale === undefined ? (
                    <span>loading...</span>
                  ) : lastSale ? (
                    <>
                      <strong className="text-slate-700 dark:text-slate-200">{lastSale.sale_date}</strong>
                      {' '}({lastSale.invoice_number}) ·{' '}
                      {lastSale.items.map((i) => (
                        `${i.quantity} × ${i.cylinder_size?.name} reg ${i.regulator_number} @ ${formatCurrency(Number(i.rate))}/${i.rate_type === 'per_kg' ? 'kg' : 'cyl'}`
                      )).join(', ')}
                      {' '}· Bill <strong className="text-slate-700 dark:text-slate-200">{formatCurrency(Number(lastSale.total_amount))}</strong>
                    </>
                  ) : (
                    <span>first purchase</span>
                  )}
                </p>
                {/* From the customer's last cylinder sale */}
                {(selectedCustomer.uses_ours?.length > 0 || selectedCustomer.gave_us?.length > 0) && (
                  <p>
                    Uses ours: <strong className="text-slate-700 dark:text-slate-200">{cylinderList(selectedCustomer.uses_ours) || 'none'}</strong>
                    {' · '}Gave us: <strong className="text-slate-700 dark:text-slate-200">{cylinderList(selectedCustomer.gave_us) || 'none'}</strong>
                  </p>
                )}
                {selectedCustomer.notes && (
                  <p className="text-amber-700 dark:text-amber-400">Note: {selectedCustomer.notes}</p>
                )}
              </div>
            )}

            {/* Items */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className={labelClass}>Cylinders sold</span>
                <button type="button" onClick={() => setItems((list) => [...list, { ...emptyItem, sale_for: defaultSaleFor(selectedCustomer) }])}
                  className="flex items-center gap-1 text-xs font-bold text-[#9B1C1C] dark:text-red-400 hover:underline cursor-pointer">
                  <FaPlus size={10} /> Add row
                </button>
              </div>

              <div className="hidden lg:grid grid-cols-12 gap-2 mb-1 px-1">
                <span className={`${colLabel} col-span-2`}>Cylinder</span>
                <span className={`${colLabel} col-span-1`}>Reg</span>
                <span className={`${colLabel} col-span-1`}>For</span>
                <span className={`${colLabel} col-span-1`}>Qty</span>
                <span className={`${colLabel} col-span-2`}>Rate type</span>
                <span className={`${colLabel} col-span-2`}>Rate</span>
                <span className={`${colLabel} col-span-1`}>Empty back</span>
                <span className={`${colLabel} col-span-1 text-right`}>Total</span>
              </div>

              <div className="space-y-2">
                {items.map((item, index) => {
                  const available = item.cylinder_size_id ? stock[stockKey(item.cylinder_size_id, item.regulator_number)] ?? 0 : null;
                  // Home and shop rows of the same size + reg take from the same stock, so compare their total
                  const sameStockQty = items
                    .filter((i) => stockKey(i.cylinder_size_id, i.regulator_number) === stockKey(item.cylinder_size_id, item.regulator_number))
                    .reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
                  const short = available !== null && sameStockQty > available;
                  const setPrice = setPriceOf(prices, item);
                  const atSetPrice = setPrice !== null && Number(item.rate) === setPrice;
                  return (
                    <div key={index}>
                      <div className={billRowClass}>
                        <RowField label="Cylinder" className="col-span-4 lg:col-span-2">
                          <select required value={item.cylinder_size_id} onChange={(e) => setItem(index, 'cylinder_size_id', e.target.value)}
                            className={`${inputClass} !mt-0 cursor-pointer`}>
                            <option value="">Weight</option>
                            {sizeOptions.map((s) => (
                              <option key={s.id} value={s.id}>{s.name} ({Number(s.weight)} kg)</option>
                            ))}
                          </select>
                        </RowField>
                        <RowField label="Reg" className="col-span-2 lg:col-span-1">
                          <select value={item.regulator_number} onChange={(e) => setItem(index, 'regulator_number', e.target.value)}
                            className={`${inputClass} !mt-0 cursor-pointer lg:!px-1`}>
                            <option value={20}>20</option>
                            <option value={22}>22</option>
                          </select>
                        </RowField>
                        <RowField label="For" className="col-span-3 lg:col-span-1">
                          <select value={item.sale_for} onChange={(e) => setItem(index, 'sale_for', e.target.value)}
                            className={`${inputClass} !mt-0 cursor-pointer lg:!px-1 lg:!text-xs`} title="This cylinder is for home or shop">
                            <option value="home">Home</option>
                            <option value="shop">Shop</option>
                          </select>
                        </RowField>
                        <RowField label="Qty" className="col-span-3 lg:col-span-1">
                          <input type="number" required min="1" value={item.quantity} onChange={(e) => setItem(index, 'quantity', e.target.value)}
                            className={`${inputClass} !mt-0 !px-2`} title="Quantity" />
                        </RowField>
                        <RowField label="Rate type" className="col-span-3 lg:col-span-2">
                          <select value={item.rate_type} onChange={(e) => setItem(index, 'rate_type', e.target.value)}
                            className={`${inputClass} !mt-0 cursor-pointer`}>
                            <option value="per_cylinder">Per cylinder</option>
                            <option value="per_kg">Per kg</option>
                          </select>
                        </RowField>
                        <RowField label="Rate" className="col-span-3 lg:col-span-2">
                          <input type="number" required min="0.01" step="0.01" placeholder={item.rate_type === 'per_kg' ? 'Rs / kg' : 'Rs / cylinder'}
                            value={item.rate} onChange={(e) => setItem(index, 'rate', e.target.value)} className={`${inputClass} !mt-0 read-only:opacity-70`}
                            readOnly={atSetPrice && !can('sale-prices.update')} title={atSetPrice ? 'This is the set price. Use Discount to take less.' : undefined} />
                        </RowField>
                        <RowField label="Empty back" className="col-span-2 lg:col-span-1">
                          <input type="number" required min="0" max={item.quantity} value={item.empty_returned}
                            onChange={(e) => setItem(index, 'empty_returned', e.target.value)}
                            className={`${inputClass} !mt-0 !px-2`} title="Empty cylinders the customer gave back now" />
                        </RowField>
                        <RowField label="Total" className="col-span-3 lg:col-span-1 text-right">
                          <div className="pb-2.5 lg:pb-0 text-sm font-bold">{formatCurrency(rowTotal(item))}</div>
                        </RowField>
                        <button type="button" disabled={items.length === 1} onClick={() => setItems((list) => list.filter((_, i) => i !== index))}
                          title="Remove row"
                          className="col-span-1 justify-self-center p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed">
                          <FaTrash size={12} />
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-0.5 ml-1">
                        {available !== null && (
                          <p className={`text-[11px] ${short ? 'text-red-500 font-bold' : 'text-slate-400'}`}>
                            In stock: {available} filled{short ? ' — not enough' : ''}
                          </p>
                        )}
                        {setPrice !== null && !atSetPrice && (
                          <button type="button" onClick={() => setItem(index, 'rate', setPrice)} title="Use the set price"
                            className="text-[11px] font-bold text-amber-600 dark:text-amber-400 underline cursor-pointer">
                            Set price: {formatCurrency(setPrice)}
                          </button>
                        )}
                        {/* Which cylinder the customer gave us (record only) */}
                        {Number(item.empty_returned) > 0 && (
                          <label className="text-[11px] text-slate-500 flex items-center gap-1.5">
                            Customer gave:
                            <select value={item.empty_cylinder_size_id} onChange={(e) => setItem(index, 'empty_cylinder_size_id', e.target.value)}
                              className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-1.5 py-0.5 text-[11px] cursor-pointer">
                              <option value="">Same as sold</option>
                              {sizes.map((s) => (
                                <option key={s.id} value={s.id}>{s.name} ({Number(s.weight)} kg)</option>
                              ))}
                            </select>
                            {item.empty_cylinder_size_id && (
                              <select value={item.empty_regulator_number || item.regulator_number} onChange={(e) => setItem(index, 'empty_regulator_number', e.target.value)}
                                className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-1.5 py-0.5 text-[11px] cursor-pointer">
                                <option value={20}>reg 20</option>
                                <option value={22}>reg 22</option>
                              </select>
                            )}
                          </label>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap justify-end gap-x-6 gap-y-1 text-sm border-t border-slate-100 dark:border-slate-800 pt-3">
                <span>Cylinders: <strong>{totalQty}</strong></span>
                <span>Pending from this sale: <strong className={pendingEmpties > 0 ? 'text-amber-600 dark:text-amber-400' : ''}>{pendingEmpties}</strong></span>
                <span>Cylinders total: <strong>{formatCurrency(cylindersTotal)}</strong></span>
              </div>
            </div>

            {/* Products bought with the cylinders (optional) */}
            <SaleProductsSection branchId={form.branch_id} rows={productRows} setRows={setProductRows} originalRows={originalProductRows} />

            {/* Repair / service done for the customer (optional) */}
            <ServiceChargesFields charges={form.service_charges} note={form.service_note} onChange={setField} />

            <DiscountField value={form.discount} billAmount={billAmount} onChange={setField} />

            <div className="text-right text-lg">
              {(productsTotal > 0 || serviceCharges > 0 || Number(form.discount) > 0) && (
                <span className="text-sm text-slate-500 mr-3">
                  Cylinders {formatCurrency(cylindersTotal)}
                  {productsTotal > 0 && ` + Products ${formatCurrency(productsTotal)}`}
                  {serviceCharges > 0 && ` + Service ${formatCurrency(serviceCharges)}`}
                  {Number(form.discount) > 0 && ` − Discount ${formatCurrency(Number(form.discount))}`} =
                </span>
              )}
              Bill: <strong className="text-[#9B1C1C] dark:text-red-400">{formatCurrency(totalAmount)}</strong>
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
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">Max: {formatCurrency(maxPaid)} (rest already paid from ledger)</p>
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
                Customer balance after save:{' '}
                <strong className={udhaarAfter > 0 ? 'text-rose-600 dark:text-rose-400' : udhaarAfter < 0 ? 'text-red-600' : 'text-emerald-600 dark:text-emerald-400'}>
                  {formatCurrency(udhaarAfter)}
                </strong>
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

export default CylinderSaleForm;
