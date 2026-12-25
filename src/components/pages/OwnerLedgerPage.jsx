import React from 'react';
import OwnerLedger from '../committees/OwnerLedger';

/** The owner's personal loans (money borrowed or lent). Not part of the shop cash. */
const OwnerLedgerPage = () => (
  <div className="space-y-6 fade-in-up">
    <div>
      <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">Owner Ledger</h1>
      <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">
        Money the owner borrowed or lent personally. Separate from the shop cash and the Day Book.
      </p>
    </div>
    <OwnerLedger />
  </div>
);

export default OwnerLedgerPage;
