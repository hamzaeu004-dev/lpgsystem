import React, { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { addDays, addMonths, format, parseISO } from 'date-fns';
import { FaHandHoldingUsd, FaPlus, FaTimes } from 'react-icons/fa';
import { Field, Modal, fmt, inputCls } from '../common/ui';
import { Choice, FormButtons } from '../common/FormParts';
import { committeeAPI } from '../../features/committees/committeeAPI';

const iconBtn = 'p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed';

/**
 * New committee, or edit one. Every member has an own qist. Members can be added at any time.
 * After the first money the days, start and number of committees are fixed, and so is the qist of a member with money.
 */
const CommitteeForm = ({ committee = null, onClose, onSaved }) => {
  const started = Boolean(committee?.started);
  const nextKey = useRef(0);
  const row = (m = {}) => ({
    key: nextKey.current++,
    id: m.id || null,
    name: m.name || '',
    phone: m.phone || '',
    qist: m.installment || '', // empty = the usual qist
    locked: m.paid > 0 || m.given > 0,
  });

  const [form, setForm] = useState(() => ({
    name: committee?.name || '',
    installment_amount: committee?.installment_amount || '',
    type: committee && !committee.round_days ? 'monthly' : 'daily',
    round_days: committee ? committee.round_days || '' : 30,
    total_rounds: committee?.rounds || '',
    start_date: committee?.start_date || format(new Date(), 'yyyy-MM-dd'),
    note: committee?.note || '',
  }));
  const [members, setMembers] = useState(() => (committee ? committee.members.map(row) : [row()]));
  const [saving, setSaving] = useState(false);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const setMember = (key, field, value) => setMembers((list) => list.map((m) => (m.key === key ? { ...m, [field]: value } : m)));

  const daily = form.type === 'daily';
  const usual = Number(form.installment_amount) || 0;
  const roundDays = daily ? Number(form.round_days) || 0 : 1;
  const rounds = Number(form.total_rounds) || 0;
  const installments = roundDays * rounds;
  const qistOf = (m) => Number(m.qist) || usual;
  const perInstallment = members.reduce((sum, m) => sum + qistOf(m), 0);

  const end = () => {
    if (!installments || !form.start_date) return '-';
    const start = parseISO(form.start_date);
    return daily
      ? `${format(addDays(start, installments - 1), 'd MMM yyyy')} (${installments} days)`
      : format(addMonths(start, rounds - 1), 'MMM yyyy');
  };

  const summary = [
    [daily ? 'All members, every day' : 'All members, every month', fmt(perInstallment)],
    ['Collected for one committee', fmt(perInstallment * roundDays)],
    ['Ends', end()],
  ];

  const submit = async (e) => {
    e.preventDefault();
    const data = {
      name: form.name.trim(),
      installment_amount: usual,
      round_days: daily ? roundDays : null,
      total_rounds: rounds,
      start_date: form.start_date,
      note: form.note.trim() || null,
      members: members.map((m) => ({ id: m.id, name: m.name.trim(), phone: m.phone.trim() || null, installment_amount: qistOf(m) })),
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

  const number = (label, key, props = {}) => (
    <Field label={label} required>
      <input type="number" required min="1" step="1" inputMode="numeric" value={form[key]} onChange={(e) => set(key, e.target.value)}
        {...props} className={`${inputCls} disabled:opacity-60`} />
    </Field>
  );

  return (
    <Modal title={committee ? 'Edit Committee' : 'New Committee'} subtitle="Every member pays an own qist and gets the own total back"
      icon={FaHandHoldingUsd} onClose={onClose} maxWidth="max-w-2xl">
      <form onSubmit={submit} className="space-y-4">
        {started && (
          <p className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-xs font-bold text-amber-700 dark:text-amber-300">
            This committee has started: the days, start date and number of committees cannot change.
          </p>
        )}

        {!started && (
          <Choice value={form.type} onChange={(type) => set('type', type)} options={[
            { value: 'daily', label: 'Daily', hint: 'Qist every day' },
            { value: 'monthly', label: 'Monthly', hint: 'Qist every month' },
          ]} />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Committee name" required>
            <input type="text" required maxLength={100} placeholder="e.g. Committee 011" value={form.name} onChange={(e) => set('name', e.target.value)} className={inputCls} />
          </Field>
          {number(daily ? 'Usual qist per day (Rs)' : 'Usual qist per month (Rs)', 'installment_amount', { placeholder: daily ? 'e.g. 5000' : 'e.g. 10000' })}
          {daily && number('Committee comes out after (days)', 'round_days', { max: 365, placeholder: 'e.g. 30', disabled: started })}
          {number(daily ? 'How many committees' : 'How many months', 'total_rounds', { max: 600, placeholder: 'e.g. 15', disabled: started })}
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
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Leave the qist empty for the usual one. A new member&apos;s qist counts from the first day.</p>
          </div>

          <div className="space-y-2 max-h-[45vh] overflow-y-auto pr-1">
            {members.map((m, i) => (
              <div key={m.key} className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 space-y-1.5">
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <p className="w-8 shrink-0 text-center text-sm font-black">{i + 1}</p>
                  {/* On a phone the boxes get their own line */}
                  <div className="order-last sm:order-none w-full sm:w-auto sm:flex-1 grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <input type="text" required maxLength={100} placeholder="Name" aria-label={`Name of member ${i + 1}`} value={m.name}
                      onChange={(e) => setMember(m.key, 'name', e.target.value)} className={inputCls} />
                    <input type="tel" maxLength={30} placeholder="03001234567" aria-label={`Phone of member ${i + 1}`} value={m.phone}
                      onChange={(e) => setMember(m.key, 'phone', e.target.value)} className={inputCls} />
                    <input type="number" min="1" step="1" inputMode="numeric" disabled={m.locked} placeholder={usual ? `Qist ${usual}` : 'Qist'}
                      aria-label={`Qist of member ${i + 1}`} value={m.qist} onChange={(e) => setMember(m.key, 'qist', e.target.value)}
                      className={`${inputCls} col-span-2 sm:col-span-1 font-bold disabled:opacity-60`} />
                  </div>
                  {!m.locked && (
                    <button type="button" onClick={() => setMembers(members.filter((x) => x.key !== m.key))} disabled={members.length <= 1}
                      title="Remove member" aria-label="Remove member" className={`${iconBtn} ml-auto !text-red-600 dark:!text-red-400`}><FaTimes size={11} /></button>
                  )}
                </div>
                <p className="pl-10 text-[11px] text-slate-500 dark:text-slate-400">
                  Pays and gets <strong className="text-slate-900 dark:text-white">{fmt(qistOf(m) * installments)}</strong>
                  {m.locked && ' · has money, so the qist is fixed'}
                </p>
              </div>
            ))}
          </div>

          {members.length < 200 && (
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
