import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { FaExchangeAlt } from 'react-icons/fa';
import { Field, Modal, inputCls } from '../common/ui';
import { Choice, FormButtons } from '../common/FormParts';
import { PARTY_LABELS, cashEntryAPI } from '../../features/cashEntries/cashEntryAPI';

const KINDS = [
  { value: 'in', label: 'Cash In', hint: 'cash came' },
  { value: 'out', label: 'Cash Out', hint: 'cash went' },
  { value: 'transfer', label: 'Branch to Branch', hint: 'out and in' },
];

/**
 * Add or edit a Cash In / Out entry.
 * entry: the entry to edit, or null. preset: values to start a new entry with (e.g. paying a person back).
 * branches: all active branches (a branch user's own list has only their branch). people: names used before.
 */
const CashEntryForm = ({ entry, preset, branches, people, onClose, onSaved }) => {
  const { shops } = useSelector((state) => state.shops);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(() => ({
    kind: 'in',
    branch_id: shops.find((s) => s.status)?.id || '',
    to_branch_id: '',
    party: 'person',
    person_name: '',
    amount: '',
    entry_date: format(new Date(), 'yyyy-MM-dd'),
    note: '',
    ...preset,
    ...(entry && {
      kind: entry.kind,
      branch_id: entry.branch_id,
      to_branch_id: entry.to_branch_id || '',
      party: entry.party || 'person',
      person_name: entry.person_name || '',
      amount: Number(entry.amount),
      entry_date: entry.entry_date,
      note: entry.note || '',
    }),
  }));
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const isTransfer = form.kind === 'transfer';
  const isPerson = !isTransfer && form.party === 'person';
  // Old entries may belong to a branch that is not active any more
  const ownBranches = shops.filter((s) => s.status || s.id === Number(form.branch_id));
  const receivers = branches.filter((b) => b.id !== Number(form.branch_id));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const data = {
      kind: form.kind,
      branch_id: Number(form.branch_id),
      to_branch_id: isTransfer ? Number(form.to_branch_id) : null,
      party: isTransfer ? null : form.party,
      person_name: isPerson ? form.person_name.trim() : null,
      amount: Number(form.amount),
      entry_date: form.entry_date,
      note: form.note.trim() || null,
    };
    setSaving(true);
    try {
      const res = entry ? await cashEntryAPI.update(entry.id, data) : await cashEntryAPI.create(data);
      toast.success(res.message || 'Cash entry saved.');
      onSaved();
    } catch {
      // Shown by interceptor (e.g. the Day Book of that day is closed)
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={entry ? 'Edit Cash Entry' : 'New Cash Entry'} subtitle="Not a sale or an expense: only the drawer cash changes"
      icon={FaExchangeAlt} onClose={onClose} maxWidth="max-w-lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Choice columns={3} options={KINDS} value={form.kind} onChange={(v) => set('kind', v)} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={isTransfer ? 'From branch' : 'Branch'} required>
            <select required value={form.branch_id} disabled={ownBranches.length < 2} className={`${inputCls} cursor-pointer disabled:opacity-60`}
              onChange={(e) => setForm((f) => ({ ...f, branch_id: e.target.value, to_branch_id: '' }))}>
              <option value="">Select branch</option>
              {ownBranches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Field>

          {isTransfer ? (
            <Field label="To branch" required>
              <select required value={form.to_branch_id} onChange={(e) => set('to_branch_id', e.target.value)} className={`${inputCls} cursor-pointer`}>
                <option value="">Select branch</option>
                {receivers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </Field>
          ) : (
            <Field label={form.kind === 'in' ? 'Cash from' : 'Cash to'} required>
              <select required value={form.party} onChange={(e) => set('party', e.target.value)} className={`${inputCls} cursor-pointer`}>
                {Object.entries(PARTY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </Field>
          )}

          {isPerson && (
            <div className="sm:col-span-2">
              <Field label="Person name" required>
                <input type="text" required maxLength={100} list="cash-people" autoComplete="off" placeholder="e.g. Ali" value={form.person_name}
                  onChange={(e) => set('person_name', e.target.value)} className={inputCls} />
                <datalist id="cash-people">
                  {people.map((p) => <option key={p.name} value={p.name} />)}
                </datalist>
              </Field>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Use the same name every time, so the balance of this person stays right.</p>
            </div>
          )}

          <Field label="Amount (Rs)" required>
            <input type="number" required min="0.01" step="0.01" placeholder="e.g. 10000" value={form.amount}
              onChange={(e) => set('amount', e.target.value)} className={inputCls} />
          </Field>
          <Field label="Date" required>
            <input type="date" required value={form.entry_date} onChange={(e) => set('entry_date', e.target.value)} className={inputCls} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Note (optional)">
              <input type="text" maxLength={255} placeholder="e.g. for shop work" value={form.note}
                onChange={(e) => set('note', e.target.value)} className={inputCls} />
            </Field>
          </div>
        </div>

        <FormButtons onCancel={onClose} saving={saving} label={entry ? 'Save Changes' : 'Save Entry'} />
      </form>
    </Modal>
  );
};

export default CashEntryForm;
