import React from 'react';

/** One field of a bill row. The label shows only on phones and tablets; bigger screens have the heading line above the rows. */
const RowField = ({ label, className = '', children }) => (
  <div className={`min-w-0 ${className}`}>
    <span className="lg:hidden block mb-1 text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">{label}</span>
    {children}
  </div>
);

// Bill row: a bordered box on phones and tablets (6 columns), one line on bigger screens (12 columns)
export const billRowClass =
  'grid grid-cols-6 lg:grid-cols-12 gap-2 items-end lg:items-center p-3 lg:p-0 rounded-2xl border border-slate-200 dark:border-slate-700 lg:border-0';

export default RowField;
