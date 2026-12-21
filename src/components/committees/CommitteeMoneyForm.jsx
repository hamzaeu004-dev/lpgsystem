import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { FaCoins, FaHandHoldingUsd } from 'react-icons/fa';
import { Field, Modal, fmt, inputCls } from '../common/ui';
import { FormButtons } from '../common/FormParts';
import { PAYMENT_METHODS } from '../../utils/constants';
import { committeeAPI, shortDates } from '../../features/committees/committeeAPI';

/**
 * kind 'collect': installment received from the member (part of a month or several months).
 * kind 'payOut': committee money given to the member, the whole share or a part of it.
 */
const CommitteeMoneyForm = ({ kind, committee, member, onClose, onSaved }) => {
  const collecting = kind === 'collect';
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    // Collect: what is due now, or one installment in advance. Give: what is left of the share.
    amount: collecting ? member.due_now || Math.min(member.installment, member.remaining) : member.to_give,
    date: format(new Date(), 'yyyy-MM-dd'),
    payment_method: 'cash',
    note: '',
  });
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e) => {
    e.preventDefault();
    const data = { ...form, amount: Number(form.amount), note: form.note.trim() || null };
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
    <Modal title={collecting ? 'Collect Installment' : 'Give Committee'} subtitle={`${member.name} · ${committee.name}`}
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
            <Field label="Amount to give (Rs)" required>
              <input type="number" required min="1" max={member.to_give} step="1" inputMode="numeric" value={form.amount}
                onChange={(e) => set('amount', e.target.value)} className={`${inputCls} font-bold`} />
            </Field>
            <p className="!mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              Share {fmt(member.share)} · already given {fmt(member.given)} · left {fmt(member.to_give)}. You can give it in parts.
              {member.due_now > 0 && <strong className="block text-rose-600 dark:text-rose-400">Short {fmt(member.due_now)} ({shortDates(committee, member)}), it stays in the ledger.</strong>}
            </p>
            {committee.total_collected - committee.total_paid_out < Number(form.amount) && (
              <p role="alert" className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-xs font-bold text-amber-700 dark:text-amber-300">
                Only {fmt(committee.total_collected - committee.total_paid_out)} of this committee is in hand. You can still give it.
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

        <FormButtons onCancel={onClose} saving={saving} label={collecting ? 'Save Installment' : `Give ${fmt(Number(form.amount) || 0)}`} />
      </form>
    </Modal>
  );
};

export default CommitteeMoneyForm;
