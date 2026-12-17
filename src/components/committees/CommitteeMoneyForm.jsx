import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { FaCoins, FaHandHoldingUsd } from 'react-icons/fa';
import { Field, Modal, fmt, inputCls } from '../common/ui';
import { FormButtons } from '../common/FormParts';
import { PAYMENT_METHODS } from '../../utils/constants';
import { committeeAPI, roundLabel, shortDates } from '../../features/committees/committeeAPI';

/**
 * kind 'collect': installment received from the member (part of a month or several months).
 * kind 'payOut': the whole pot given to the member whose name came out in the parchi.
 */
const CommitteeMoneyForm = ({ kind, committee, member, onClose, onSaved }) => {
  const collecting = kind === 'collect';
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    // What is due now; when nothing is due, the next month in advance
    amount: member.due_now || Math.min(committee.installment_amount, member.remaining),
    date: format(new Date(), 'yyyy-MM-dd'),
    payment_method: 'cash',
    note: '',
  });
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e) => {
    e.preventDefault();
    const data = { ...form, amount: collecting ? Number(form.amount) : undefined, note: form.note.trim() || null };
    setSaving(true);
    try {
      const res = collecting ? await committeeAPI.collect(member.id, data) : await committeeAPI.payOut(member.id, data);
      toast.success(res.message);
      onSaved();
    } catch {
      setSaving(false); // message shown by interceptor
    }
  };

  return (
    <Modal title={collecting ? 'Collect Installment' : 'Give the Pot'} subtitle={`${member.name} · ${committee.name}`}
      icon={collecting ? FaHandHoldingUsd : FaCoins} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {collecting ? (
          <>
            <Field label="Amount received (Rs)" required>
              <input type="number" required min="1" max={member.remaining} step="1" inputMode="numeric" value={form.amount}
                onChange={(e) => set('amount', e.target.value)} className={`${inputCls} font-bold`} />
            </Field>
            <p className="!mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              Due now {fmt(member.due_now)}{member.due_now > 0 && ` (${shortDates(committee, member)})`} · left until the end {fmt(member.remaining)}. The money fills the {committee.round_days ? 'day' : 'month'} of the date below first, then the oldest short ones.
            </p>
            {member.due_now === 0 && (
              <p role="alert" className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-xs font-bold text-amber-700 dark:text-amber-300">
                {member.name} has nothing due now. This money will be saved as an advance.
              </p>
            )}
          </>
        ) : (
          <>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800 px-4 py-3 text-center">
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Amount to give</p>
              <p className="text-2xl font-black">{fmt(committee.pot)}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {roundLabel(committee, committee.pot_round)}: <strong>{member.name}</strong>
              </p>
            </div>
            {committee.due_now > 0 && (
              <p role="alert" className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-xs font-bold text-amber-700 dark:text-amber-300">
                {fmt(committee.due_now)} is still unpaid by the other members. You can still give the pot.
              </p>
            )}
          </>
        )}

        <div className="grid grid-cols-2 gap-4">
          <Field label="Date" required>
            <input type="date" required max={format(new Date(), 'yyyy-MM-dd')} value={form.date} onChange={(e) => set('date', e.target.value)} className={inputCls} />
          </Field>
          <Field label="Method" required>
            <select value={form.payment_method} onChange={(e) => set('payment_method', e.target.value)} className={`${inputCls} cursor-pointer`}>
              {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Note (optional)">
          <input type="text" maxLength={255} value={form.note} onChange={(e) => set('note', e.target.value)} className={inputCls} />
        </Field>

        <FormButtons onCancel={onClose} saving={saving} label={collecting ? 'Save Installment' : `Give ${fmt(committee.pot)}`} />
      </form>
    </Modal>
  );
};

export default CommitteeMoneyForm;
