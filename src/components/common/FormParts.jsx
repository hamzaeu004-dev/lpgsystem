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
export const Choice = ({ options, value, onChange }) => (
  <div className="grid grid-cols-2 gap-2">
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
