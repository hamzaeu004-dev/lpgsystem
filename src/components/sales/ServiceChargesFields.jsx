import React from 'react';

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7] disabled:opacity-50 disabled:cursor-not-allowed';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';

/**
 * Optional service / repair charges on a sale bill, with a short note.
 * Leave empty when the customer took no service.
 * charges / note: values from the parent form; onChange(key, value) with key 'service_charges' or 'service_note'.
 */
const ServiceChargesFields = ({ charges, note, onChange }) => (
  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
    <div>
      <label className={labelClass}>Service charges (optional)</label>
      <input type="number" min="0" step="0.01" placeholder="Rs 0" value={charges}
        onChange={(e) => onChange('service_charges', e.target.value)} className={inputClass} />
    </div>
    <div className="sm:col-span-2">
      <label className={labelClass}>Service note</label>
      <input type="text" maxLength={255} disabled={!(Number(charges) > 0)} placeholder="e.g. Regulator repaired, valve changed"
        value={note} onChange={(e) => onChange('service_note', e.target.value)} className={inputClass} />
    </div>
  </div>
);

export default ServiceChargesFields;
