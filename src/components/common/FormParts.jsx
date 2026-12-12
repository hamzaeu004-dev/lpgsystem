// Small parts shared by popup forms
import React from 'react';

/** Cancel / Save row of a popup form. Disabled while saving, so one click saves once. */
export const FormButtons = ({ onCancel, saving, label }) => (
  <div className="form-actions flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
    <button type="button" onClick={onCancel}
      className="px-4 py-2.5 text-sm font-bold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
      Cancel
    </button>
    <button type="submit" disabled={saving} className="btn-primary text-sm cursor-pointer disabled:opacity-60">
      {saving ? 'Saving...' : label}
    </button>
  </div>
);

/** Two or more big buttons, one selected. options: [{ value, label, hint }] */
export const Choice = ({ options, value, onChange, columns = 2 }) => (
  <div className={`grid gap-2 ${columns === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
    {options.map((o) => (
      <button key={o.value} type="button" onClick={() => onChange(o.value)} aria-pressed={value === o.value}
        className={`px-3 py-2.5 rounded-xl border text-sm font-bold cursor-pointer transition-colors ${
          value === o.value
            ? 'bg-[#9B1C1C] border-[#9B1C1C] text-white'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
        }`}>
        {o.label}
        {o.hint && <span className="block text-[11px] font-medium opacity-80">{o.hint}</span>}
      </button>
    ))}
  </div>
);

/** Gas purchase price: per kg (one rate) or per cylinder (a rate in every row) */
export const RateTypeToggle = ({ value, onChange }) => (
  <div className="inline-flex gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800" role="group" aria-label="Rate type">
    {[['per_kg', 'Per kg'], ['per_cylinder', 'Per cylinder']].map(([id, label]) => (
      <button key={id} type="button" onClick={() => onChange(id)} aria-pressed={value === id}
        className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
          value === id ? 'bg-[#9B1C1C] text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
        }`}>
        {label}
      </button>
    ))}
  </div>
);
