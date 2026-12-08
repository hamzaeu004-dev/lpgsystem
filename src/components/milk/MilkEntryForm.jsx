import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Modal, Field, inputCls } from '../common/ui';
import { formatCurrency } from '../../utils/helpers';
import { PAYMENT_METHODS } from '../../utils/constants';
import { milkAPI } from '../../features/milk/milkAPI';
import { Choice, FormButtons } from '../common/FormParts';
import { MILK_TYPES, currentShift, today, typeLabel } from './milkHelpers';

const TITLES = { sale: 'Milk Sale', purchase: 'Milk Purchase', waste: 'Spoiled / Leftover Milk' };

/**
 * Add or edit a milk sale, purchase or waste.
 * Sale: "cash" customer pays in full (no name); "monthly" customer goes to the ledger.
 * On edit the branch and the name cannot change.
 */
const MilkEntryForm = ({ kind, entry, branchId, onClose, onSaved }) => {
  const { shops } = useSelector((state) => state.shops);
  const isMoney = kind !== 'waste';
  const partyType = kind === 'purchase' ? 'supplier' : 'customer';

  const [form, setForm] = useState(() => ({
    branch_id: entry?.branch_id || branchId || shops.find((s) => s.status)?.id || '',
    milk_party_id: entry?.milk_party_id || '',
    milk_type: entry?.milk_type || 'cow',
    shift: entry ? entry.shift || '' : currentShift(),
    entry_date: entry?.entry_date || today(),
    quantity_kg: entry ? Number(entry.quantity_kg) : '',
    rate: entry ? Number(entry.rate) : '',
    paid_amount: entry?.payment ? Number(entry.payment.amount) : '',
    payment_method: entry?.payment?.payment_method || 'cash',
    note: entry?.note || '',
  }));
  const [monthly, setMonthly] = useState(Boolean(entry?.milk_party_id));
  const [rates, setRates] = useState(null);
  const [parties, setParties] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const hasParty = kind === 'purchase' || (kind === 'sale' && monthly);

  // Sale rate is filled from the saved rates (an edited bill keeps its own rate)
  useEffect(() => {
    if (kind !== 'sale') return;
    milkAPI.getRates().then((res) => {
      setRates(res.data);
      if (!entry) setForm((f) => ({ ...f, rate: f.rate || res.data[f.milk_type] || '' }));
    }).catch(() => {});
  }, [kind, entry]);

  // Names of the selected branch
  useEffect(() => {
    if (entry || !isMoney || !form.branch_id) return undefined;
    let active = true;
    setParties(null);
    milkAPI.getParties(partyType, { branch_id: form.branch_id })
      .then((res) => active && setParties(res.data.parties.filter((p) => p.status)))
      .catch(() => active && setParties([]));
    return () => {
      active = false;
    };
  }, [entry, isMoney, partyType, form.branch_id]);

  const changeType = (milk_type) =>
    setForm((f) => ({ ...f, milk_type, rate: kind === 'sale' && rates ? rates[milk_type] || '' : f.rate }));

  const total = Math.round((Number(form.quantity_kg) || 0) * (Number(form.rate) || 0) * 100) / 100;
  const paid = hasParty ? Number(form.paid_amount) || 0 : total;

  const submit = async (e) => {
    e.preventDefault();
    const data = {
      milk_type: form.milk_type,
      shift: form.shift || null,
      entry_date: form.entry_date,
      quantity_kg: Number(form.quantity_kg),
      note: form.note.trim() || null,
      ...(entry ? {} : { branch_id: Number(form.branch_id) }),
      ...(isMoney ? { rate: Number(form.rate), paid_amount: paid, payment_method: form.payment_method } : {}),
      ...(!entry && hasParty ? { milk_party_id: Number(form.milk_party_id) } : {}),
    };

    setSaving(true);
    try {
      const res = entry ? await milkAPI.updateEntry(kind, entry.id, data) : await milkAPI.createEntry(kind, data);
      toast.success(res.message);
      onSaved();
    } catch {
      setSaving(false); // error is shown by the interceptor
    }
  };

  return (
    <Modal title={entry ? `Edit ${entry.ref}` : TITLES[kind]} onClose={onClose} maxWidth="max-w-lg">
      <form onSubmit={submit} className="space-y-4">
        {kind === 'sale' && !entry && (
          <Choice value={monthly} onChange={setMonthly}
            options={[
              { value: false, label: 'Cash customer', hint: 'Pays now' },
              { value: true, label: 'Monthly customer', hint: 'Added to ledger' },
            ]} />
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label="Branch" required>
            <select required disabled={Boolean(entry)} value={form.branch_id} className={`${inputCls} cursor-pointer disabled:opacity-60`}
              onChange={(e) => setForm((f) => ({ ...f, branch_id: e.target.value, milk_party_id: '' }))}>
              {shops.filter((s) => s.status || s.id === entry?.branch_id).map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Date" required>
            <input type="date" required value={form.entry_date} onChange={(e) => set('entry_date', e.target.value)} className={inputCls} />
          </Field>
        </div>

        {hasParty && (
          <Field label={kind === 'purchase' ? 'Milk supplier' : 'Customer'} required>
            {entry ? (
              <input disabled value={entry.party?.name || ''} className={`${inputCls} opacity-60`} />
            ) : (
              <select required value={form.milk_party_id} onChange={(e) => set('milk_party_id', e.target.value)} className={`${inputCls} cursor-pointer`}>
                <option value="">{parties ? 'Select name' : 'Loading...'}</option>
                {(parties || []).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}{p.phone ? ` - ${p.phone}` : ''}</option>
                ))}
              </select>
            )}
            {!entry && parties?.length === 0 && (
              <span className="block text-xs text-amber-600 mt-1">
                No name in this branch yet. Add one on the {kind === 'purchase' ? 'Milk Suppliers' : 'Milk Customers'} page first.
              </span>
            )}
          </Field>
        )}

        <Choice value={form.milk_type} onChange={changeType} options={MILK_TYPES.map((t) => ({ value: t.value, label: `${t.label} milk` }))} />

        <div className="grid grid-cols-2 gap-3">
          <Field label="Milk (kg)" required>
            <input type="number" required autoFocus min="0.001" step="0.001" inputMode="decimal" placeholder="e.g. 1.5" value={form.quantity_kg}
              onChange={(e) => set('quantity_kg', e.target.value)} className={inputCls} />
          </Field>
          {isMoney && (
            <Field label="Rate per kg" required>
              <input type="number" required min="0.01" step="0.01" inputMode="decimal" value={form.rate}
                onChange={(e) => set('rate', e.target.value)} className={inputCls} />
            </Field>
          )}
          <Field label="Time">
            <select value={form.shift} onChange={(e) => set('shift', e.target.value)} className={`${inputCls} cursor-pointer`}>
              <option value="morning">Morning</option>
              <option value="evening">Evening</option>
              <option value="">Not set</option>
            </select>
          </Field>
          {hasParty && (
            <Field label="Paid now">
              <input type="number" min="0" max={total || undefined} step="0.01" inputMode="decimal" placeholder="0" value={form.paid_amount}
                onChange={(e) => set('paid_amount', e.target.value)} className={inputCls} />
            </Field>
          )}
          {isMoney && (
            <Field label="Payment method">
              <select value={form.payment_method} onChange={(e) => set('payment_method', e.target.value)} className={`${inputCls} cursor-pointer`}>
                {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </Field>
          )}
        </div>

        <Field label={isMoney ? 'Note' : 'Reason'}>
          <input type="text" maxLength={255} placeholder={isMoney ? 'Optional' : 'e.g. milk spoiled'} value={form.note}
            onChange={(e) => set('note', e.target.value)} className={inputCls} />
        </Field>

        {isMoney && (
          <div className="flex flex-wrap justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm">
            <span className="text-slate-500 dark:text-slate-400">{typeLabel(form.milk_type)} milk bill</span>
            <span className="text-lg font-black">{formatCurrency(total)}</span>
            {hasParty && <span className="w-full text-xs text-slate-500 dark:text-slate-400">Added to ledger: {formatCurrency(Math.max(0, total - paid))}</span>}
          </div>
        )}

        <FormButtons onCancel={onClose} saving={saving} label={entry ? 'Save Changes' : 'Save'} />
      </form>
    </Modal>
  );
};

export default MilkEntryForm;
