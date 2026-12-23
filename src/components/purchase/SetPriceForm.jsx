import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FaTimes } from 'react-icons/fa';
import toast from 'react-hot-toast';
import { purchaseAPI } from '../../features/purchases/purchaseAPI';
import { formatCurrency } from '../../utils/helpers';
import { PAYMENT_METHODS } from '../../utils/constants';
import CardTable from '../common/CardTable';
import { RateTypeToggle } from '../common/FormParts';
import { rateForWeight } from './cylinderRate';

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7] disabled:opacity-50 disabled:cursor-not-allowed';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';
const thClass = 'px-3 py-2 text-left text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400';
const tdClass = 'px-3 py-2 text-sm';

/**
 * Admin sets the price of a "price pending" purchase (stock was added by a branch user without price).
 * type 'gas': one rate per kg for the whole purchase, or a rate per cylinder for each row.
 * type 'cylinder': cylinder price (and gas price for filled rows) for every row.
 * After saving, the bill goes into the supplier ledger. A payment made now can be added too.
 */
const SetPriceForm = ({ type, purchase, onClose, onSaved }) => {
  const isGas = type === 'gas';
  const [saving, setSaving] = useState(false);
  const [rate, setRate] = useState('');
  const [rateType, setRateType] = useState('per_kg'); // gas only
  const perCylinder = isGas && rateType === 'per_cylinder';
  const [prices, setPrices] = useState(() =>
    purchase.items.map((i) => ({ id: i.id, cylinder_price: '', gas_price: '', rate_per_cylinder: '' }))
  );
  const [payment, setPayment] = useState({ paid_amount: '', payment_method: 'cash', reference_no: '' });

  const setPrice = (index, key, value) =>
    setPrices((list) => list.map((p, i) => (i === index ? { ...p, [key]: value } : p)));

  // Per cylinder: the 11.8 kg rate typed at the top fills every row by its weight (a row can still be changed)
  const [cylinderRate, setCylinderRate] = useState('');
  const applyCylinderRate = (value) => {
    setCylinderRate(value);
    setPrices((list) => list.map((p, i) => {
      const item = purchase.items[i];
      return { ...p, rate_per_cylinder: rateForWeight(value, Number(item.total_kg) / Number(item.quantity)) };
    }));
  };

  // Live preview of the bill (the backend does the final calculation)
  const rowTotal = (item, index) => {
    const p = prices[index];
    if (perCylinder) return Number(item.quantity) * (Number(p.rate_per_cylinder) || 0);
    if (isGas) return Number(item.total_kg) * (Number(rate) || 0);
    const gas = item.condition === 'filled' ? Number(p.gas_price) || 0 : 0;
    return Number(item.quantity) * ((Number(p.cylinder_price) || 0) + gas);
  };
  const totalAmount = purchase.items.reduce((sum, item, index) => sum + rowTotal(item, index), 0);
  const paid = Number(payment.paid_amount) || 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (paid > totalAmount) {
      toast.error('Paid amount cannot be more than the bill.');
      return;
    }

    const data = { paid_amount: paid, reference_no: payment.reference_no || null };
    if (paid > 0) data.payment_method = payment.payment_method;

    setSaving(true);
    try {
      if (isGas) {
        await purchaseAPI.setPrice(purchase.id, perCylinder
          ? { ...data, rate_type: 'per_cylinder', items: prices.map((p) => ({ id: p.id, rate_per_cylinder: Number(p.rate_per_cylinder) })) }
          : { ...data, rate_type: 'per_kg', rate_per_kg: Number(rate) });
      } else {
        const items = prices.map((p, index) => ({
          id: p.id,
          cylinder_price: Number(p.cylinder_price),
          gas_price: purchase.items[index].condition === 'filled' ? Number(p.gas_price) || 0 : 0,
        }));
        await purchaseAPI.setCylinderPrice(purchase.id, { ...data, items });
      }
      toast.success('Price set. The bill is now in the supplier ledger.');
      onSaved();
    } catch {
      // Shown by interceptor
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
          <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
            <div>
              <h3 className="text-xl font-bold">Set Price · {purchase.invoice_number}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {purchase.purchase_date} · {purchase.supplier?.name} · {purchase.branch?.name}
              </p>
            </div>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer">
              <FaTimes />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {isGas && (
              <div className="max-w-xs">
                <div className="flex items-center justify-between gap-2">
                  <label className={labelClass}>Rate</label>
                  <RateTypeToggle value={rateType} onChange={setRateType} />
                </div>
                {perCylinder ? (
                  <>
                    <input type="number" min="0.01" step="0.01" placeholder="Rate of 11.8 kg cylinder, e.g. 3500" autoFocus value={cylinderRate}
                      onChange={(e) => applyCylinderRate(e.target.value)} className={inputClass} />
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Other weights are worked out by kg. You can change any row.</p>
                  </>
                ) : (
                  <input type="number" required min="0.01" step="0.01" placeholder="Rate per kg, e.g. 300" autoFocus value={rate}
                    onChange={(e) => setRate(e.target.value)} className={inputClass} />
                )}
              </div>
            )}

            {/* Items received (stock is already added) */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-x-auto">
              <CardTable className="w-full">
                <thead className="bg-slate-50 dark:bg-slate-800/60">
                  <tr>
                    <th className={thClass}>Cylinder</th>
                    {!isGas && <th className={thClass}>Condition</th>}
                    <th className={`${thClass} text-right`}>Qty</th>
                    {isGas ? (
                      <>
                        <th className={`${thClass} text-right`}>Gas (kg)</th>
                        {perCylinder && <th className={thClass}>Rate / cylinder</th>}
                      </>
                    ) : (
                      <>
                        <th className={thClass}>Cylinder price</th>
                        <th className={thClass}>Gas price</th>
                      </>
                    )}
                    <th className={`${thClass} text-right`}>Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {purchase.items.map((item, index) => (
                    <tr key={item.id}>
                      <td className={tdClass}>
                        {item.cylinder_size?.name || item.cylinder_size} ({Number(item.weight)} kg) · Reg {item.regulator_number}
                      </td>
                      {!isGas && <td className={`${tdClass} capitalize`}>{item.condition}</td>}
                      <td className={`${tdClass} text-right`}>{item.quantity}</td>
                      {isGas ? (
                        <>
                          <td className={`${tdClass} text-right`}>{Number(item.total_kg).toFixed(2)}</td>
                          {perCylinder && (
                            <td className={tdClass}>
                              <input type="number" required min="0.01" step="0.01" placeholder="Rate" value={prices[index].rate_per_cylinder}
                                onChange={(e) => setPrice(index, 'rate_per_cylinder', e.target.value)} className={`${inputClass} !mt-0 w-28`} />
                            </td>
                          )}
                        </>
                      ) : (
                        <>
                          <td className={tdClass}>
                            <input type="number" required min="0" step="0.01" placeholder="Per cylinder" value={prices[index].cylinder_price}
                              onChange={(e) => setPrice(index, 'cylinder_price', e.target.value)} className={`${inputClass} !mt-0 w-28`} />
                          </td>
                          <td className={tdClass}>
                            <input type="number" min="0" step="0.01" placeholder={item.condition === 'empty' ? '-' : '0'}
                              disabled={item.condition === 'empty'} value={item.condition === 'empty' ? '' : prices[index].gas_price}
                              onChange={(e) => setPrice(index, 'gas_price', e.target.value)} className={`${inputClass} !mt-0 w-24`} />
                          </td>
                        </>
                      )}
                      <td className={`${tdClass} text-right font-bold`}>{formatCurrency(rowTotal(item, index))}</td>
                    </tr>
                  ))}
                </tbody>
              </CardTable>
            </div>
            <div className="text-right text-sm">
              Bill: <strong className="text-rose-600 dark:text-rose-400">{formatCurrency(totalAmount)}</strong>
            </div>

            {/* Payment made now (optional) */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
              <div>
                <label className={labelClass}>Paid now</label>
                <input type="number" min="0" step="0.01" placeholder="0" value={payment.paid_amount}
                  onChange={(e) => setPayment((p) => ({ ...p, paid_amount: e.target.value }))} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Method</label>
                <select disabled={paid <= 0} value={payment.payment_method}
                  onChange={(e) => setPayment((p) => ({ ...p, payment_method: e.target.value }))} className={`${inputClass} cursor-pointer`}>
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Reference</label>
                <input type="text" disabled={paid <= 0} placeholder="Cheque / TRX no" value={payment.reference_no}
                  onChange={(e) => setPayment((p) => ({ ...p, reference_no: e.target.value }))} className={inputClass} />
              </div>
              <div className="text-sm text-right pb-2">
                Balance due: <strong className="text-rose-600 dark:text-rose-400">{formatCurrency(Math.max(totalAmount - paid, 0))}</strong>
              </div>
            </div>

            <div className="pt-2 form-actions flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={onClose}
                className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
                {saving ? 'Saving...' : 'Save Price'}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
};

export default SetPriceForm;
