import React from 'react';
import { formatCurrency } from '../../utils/helpers';

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7]';

/** Message when the discount is not allowed, otherwise null. It must be less than the bill. */
export const discountError = (discount, billAmount) =>
  Number(discount) > 0 && Number(discount) >= Math.round(billAmount * 100) / 100
    ? `Discount must be less than the bill (${formatCurrency(billAmount)}).`
    : null;

/** Discount in rupees on the whole bill (not a percentage). */
const DiscountField = ({ value, billAmount, onChange }) => {
  const error = discountError(value, billAmount);
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
      <div>
        <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase">Discount (Rs)</label>
        <input type="number" min="0" step="0.01" placeholder="Rs 0" value={value} onChange={(e) => onChange('discount', e.target.value)}
          className={`${inputClass} ${error ? '!border-red-500 !ring-2 !ring-red-500/30' : ''}`} />
      </div>
      <div className="sm:col-span-2 pb-2 text-sm">
        {error && <p role="alert" className="font-bold text-red-600 dark:text-red-400">{error}</p>}
      </div>
    </div>
  );
};

export default DiscountField;
