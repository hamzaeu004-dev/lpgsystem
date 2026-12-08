// Small parts shared by the milk pages
import React from 'react';

export const PageHead = ({ title, text, children }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div>
      <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">{title}</h1>
      <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">{text}</p>
    </div>
    <div className="page-actions">{children}</div>
  </div>
);

export const ListMessage = ({ loading, title, text }) =>
  loading ? (
    <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">Loading...</div>
  ) : (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
      <h3 className="text-lg font-black text-slate-900 dark:text-white">{title}</h3>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{text}</p>
    </div>
  );
