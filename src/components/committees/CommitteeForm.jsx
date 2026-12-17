import React, { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { addDays, format, parseISO } from 'date-fns';
import { FaHandHoldingUsd, FaPlus, FaTimes } from 'react-icons/fa';
import { Field, Modal, fmt, inputCls } from '../common/ui';
import { Choice, FormButtons } from '../common/FormParts';
import { committeeAPI } from '../../features/committees/committeeAPI';

const iconBtn = 'p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed';

/**
 * New committee, or edit one. The parchi decides later who takes the pot in which round,
 * so the turn sent here is only the place in the list. After the first money only names, phones and the note can change.
 */
const CommitteeForm = ({ committee = null, onClose, onSaved }) => {
  const started = Boolean(committee?.started);
  const nextKey = useRef(0);
  const row = (m = {}) => ({ key: nextKey.current++, id: m.id || null, name: m.name || '', phone: m.phone || '', locked: Boolean(m.paid_out_on) });

  const [form, setForm] = useState(() => ({
    name: committee?.name || '',
    installment_amount: committee?.installment_amount || '',
    type: committee?.round_days ? 'daily' : 'monthly',
    round_days: committee?.round_days || '',
    start_date: committee?.start_date || format(new Date(), 'yyyy-MM-dd'),
    note: committee?.note || '',
  }));
  const [members, setMembers] = useState(() => (committee ? committee.members.map(row) : [row(), row()]));
  const [saving, setSaving] = useState(false);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const setMember = (key, field, value) => setMembers((list) => list.map((m) => (m.key === key ? { ...m, [field]: value } : m)));

  const daily = form.type === 'daily';
  const amount = Number(form.installment_amount) || 0;
  const roundDays = daily ? Number(form.round_days) || 0 : 1;
  const pot = amount * roundDays * members.length;
  const totalDays = roundDays * members.length;
  const summary = daily
    ? [
        ['Every day', fmt(amount * members.length)],
        ['Pot (one parchi)', fmt(pot)],
        ['Parchis', members.length],
        ['Ends', totalDays > 0 && form.start_date ? `${format(addDays(parseISO(form.start_date), totalDays - 1), 'd MMM yyyy')} (${totalDays} days)` : '-'],
      ]
    : [['Pot (every month)', fmt(pot)], ['Months', members.length]];

  const submit = async (e) => {
    e.preventDefault();
    const data = {
      name: form.name.trim(),
      installment_amount: amount,
      round_days: daily ? roundDays : null,
      start_date: form.start_date,
      note: form.note.trim() || null,
      members: members.map((m, i) => ({ id: m.id, name: m.name.trim(), phone: m.phone.trim() || null, turn: i + 1 })),
    };
    setSaving(true);
    try {
      const res = committee ? await committeeAPI.update(committee.id, data) : await committeeAPI.create(data);
      toast.success(res.message);
      onSaved(committee?.id || res.data.id);
    } catch {
      setSaving(false); // message shown by interceptor
    }
  };

  return (
    <Modal title={committee ? 'Edit Committee' : 'New Committee'} subtitle="Every member pays the same, the parchi decides who takes the pot"
      icon={FaHandHoldingUsd} onClose={onClose} maxWidth="max-w-2xl">
      <form onSubmit={submit} className="space-y-4">
        {started && (
          <p className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-xs font-bold text-amber-700 dark:text-amber-300">
            This committee has started: only names, phone numbers and the note can change.
          </p>
        )}

        {!started && (
          <Choice value={form.type} onChange={(type) => set('type', type)} options={[
            { value: 'monthly', label: 'Monthly', hint: 'Installment every month' },
            { value: 'daily', label: 'Daily', hint: 'Installment every day' },
          ]} />
        )}

        <div className={`grid grid-cols-1 gap-4 ${daily ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
          <Field label="Committee name" required>
            <input type="text" required maxLength={100} placeholder="e.g. Shop Committee" value={form.name} onChange={(e) => set('name', e.target.value)} className={inputCls} />
          </Field>
          <Field label={daily ? 'Each member pays daily (Rs)' : 'Each member pays monthly (Rs)'} required>
            <input type="number" required min="1" step="1" inputMode="numeric" placeholder={daily ? 'e.g. 500' : 'e.g. 10000'} disabled={started} value={form.installment_amount}
              onChange={(e) => set('installment_amount', e.target.value)} className={`${inputCls} disabled:opacity-60`} />
          </Field>
          {daily && (
            <Field label="Parchi after how many days" required>
              <input type="number" required min="1" max="365" step="1" inputMode="numeric" placeholder="e.g. 30" disabled={started} value={form.round_days}
                onChange={(e) => set('round_days', e.target.value)} className={`${inputCls} disabled:opacity-60`} />
            </Field>
          )}
          {daily ? (
            <Field label="First day" required>
              <input type="date" required disabled={started} value={form.start_date}
                onChange={(e) => set('start_date', e.target.value)} className={`${inputCls} disabled:opacity-60`} />
            </Field>
          ) : (
            <Field label="First month" required>
              <input type="month" required pattern="\d{4}-\d{2}" placeholder="2026-12" disabled={started} value={form.start_date.slice(0, 7)}
                onChange={(e) => set('start_date', e.target.value && `${e.target.value}-01`)} className={`${inputCls} disabled:opacity-60`} />
            </Field>
          )}
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-x-8 gap-y-2 rounded-xl bg-slate-50 dark:bg-slate-800 px-4 py-3">
          {summary.map(([label, value]) => (
            <p key={label} className="text-[11px] text-slate-500 dark:text-slate-400">
              {label}
              <strong className="block text-sm text-slate-900 dark:text-white">{value}</strong>
            </p>
          ))}
        </div>

        <div>
          <div className="mb-2">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Members ({members.length})</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Add a person twice if they have two shares.</p>
          </div>

          <div className="space-y-2 max-h-[45vh] overflow-y-auto pr-1">
            {members.map((m, i) => (
              <div key={m.key} className="flex flex-wrap sm:flex-nowrap items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 p-2">
                <p className="w-8 shrink-0 text-center text-sm font-black">{i + 1}</p>
                {/* On a phone the two boxes get their own line */}
                <div className="order-last sm:order-none w-full sm:w-auto sm:flex-1 grid grid-cols-2 gap-2">
                  <input type="text" required maxLength={100} placeholder="Name" aria-label={`Name of member ${i + 1}`} value={m.name}
                    onChange={(e) => setMember(m.key, 'name', e.target.value)} className={inputCls} />
                  <input type="tel" maxLength={30} placeholder="03001234567" aria-label={`Phone of member ${i + 1}`} value={m.phone}
                    onChange={(e) => setMember(m.key, 'phone', e.target.value)} className={inputCls} />
                </div>
                <div className="flex items-center gap-1 ml-auto">
                  {m.locked && <span className="px-2 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">Took the pot</span>}
                  {!started && (
                    <button type="button" onClick={() => setMembers(members.filter((x) => x.key !== m.key))} disabled={members.length <= 2}
                      title="Remove member" aria-label="Remove member" className={`${iconBtn} !text-red-600 dark:!text-red-400`}><FaTimes size={11} /></button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {!started && members.length < 100 && (
            <button type="button" onClick={() => setMembers([...members, row()])}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-[#9B1C1C] dark:text-red-400 hover:underline cursor-pointer">
              <FaPlus size={10} /> Add member
            </button>
          )}
        </div>

        <Field label="Note (optional)">
          <input type="text" maxLength={255} value={form.note} onChange={(e) => set('note', e.target.value)} className={inputCls} />
        </Field>

        <FormButtons onCancel={onClose} saving={saving} label={committee ? 'Save Changes' : 'Save Committee'} />
      </form>
    </Modal>
  );
};

export default CommitteeForm;
