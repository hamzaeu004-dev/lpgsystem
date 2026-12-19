import React, { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { Field, inputCls } from '../common/ui';
import { PAYMENT_METHODS } from '../../utils/constants';

/**
 * Whose drawer the money goes in or out of (that branch's Day Book), and how it was paid.
 * The main branch is filled in for a new entry. optional = an old expense that had no branch.
 */
const MoneyFields = ({ branchId, method, onChange, optional = false }) => {
  const { shops } = useSelector((state) => state.shops);
  const main = shops.find((s) => s.is_main) || shops[0];

  useEffect(() => {
    if (!branchId && !optional && main) onChange('branch_id', String(main.id));
  }, [branchId, optional, main, onChange]);

  return (
    <div className="grid grid-cols-2 gap-4">
      <Field label="Branch cash" required={!optional}>
        <select required={!optional} value={branchId} onChange={(e) => onChange('branch_id', e.target.value)} className={`${inputCls} cursor-pointer`}>
          <option value="">{optional ? 'Not in Day Book' : 'Select branch'}</option>
          {shops.filter((s) => s.status || String(s.id) === String(branchId)).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </Field>
      <Field label="Method" required>
        <select value={method} onChange={(e) => onChange('payment_method', e.target.value)} className={`${inputCls} cursor-pointer`}>
          {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
        </select>
      </Field>
    </div>
  );
};

export default MoneyFields;
