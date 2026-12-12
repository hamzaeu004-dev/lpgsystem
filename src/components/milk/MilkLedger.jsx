import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { endOfMonth, format } from 'date-fns';
import { FaMoneyBillWave, FaPrint, FaTrash } from 'react-icons/fa';
import CardTable from '../common/CardTable';
import ExcelButton from '../common/ExcelButton';
import { Field, Modal, inputCls } from '../common/ui';
import { can } from '../../utils/permissions';
import { formatCurrency } from '../../utils/helpers';
import { PAYMENT_METHODS } from '../../utils/constants';
import { downloadExcel, xNum, xText } from '../../utils/excel';
import { milkAPI } from '../../features/milk/milkAPI';
import MilkBill from './MilkBill';
import { FormButtons } from '../common/FormParts';
import {
  dateLabel, deleteBtnClass, filterClass, kg, methodLabel, outlineBtnClass, shiftLabel, tableBoxClass, tdClass, thClass, today, typeLabel,
} from './milkHelpers';

const PaymentForm = ({ type, party, balance, onClose, onSaved }) => {
  const [form, setForm] = useState({ amount: '', payment_date: today(), payment_method: 'cash', reference_no: '' });
  const [saving, setSaving] = useState(false);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await milkAPI.addPayment(type, party.id, { ...form, amount: Number(form.amount), reference_no: form.reference_no || null });
      toast.success(res.message);
      onSaved();
    } catch {
      setSaving(false);
    }
  };

  return (
    <Modal title={type === 'customer' ? `Receive from ${party.name}` : `Pay ${party.name}`} subtitle={`Balance ${formatCurrency(balance)}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount" required>
            <input type="number" required autoFocus min="0.01" max={balance} step="0.01" inputMode="decimal" value={form.amount}
              onChange={(e) => set('amount', e.target.value)} className={inputCls} />
          </Field>
          <Field label="Date" required>
            <input type="date" required value={form.payment_date} onChange={(e) => set('payment_date', e.target.value)} className={inputCls} />
          </Field>
          <Field label="Payment method">
            <select value={form.payment_method} onChange={(e) => set('payment_method', e.target.value)} className={`${inputCls} cursor-pointer`}>
              {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </Field>
          <Field label="Reference no">
            <input type="text" maxLength={255} placeholder="Optional" value={form.reference_no} onChange={(e) => set('reference_no', e.target.value)} className={inputCls} />
          </Field>
        </div>
        <button type="button" onClick={() => set('amount', balance)} className="text-sm font-bold text-[#9B1C1C] dark:text-red-400 hover:underline cursor-pointer">
          Fill full balance
        </button>
        <FormButtons onCancel={onClose} saving={saving} label="Save Payment" />
      </form>
    </Modal>
  );
};

/** Ledger of one milk customer / supplier: a month at a time (or all), with payment and printable monthly bill */
const MilkLedger = ({ type, partyId, onClose, onChanged }) => {
  const [month, setMonth] = useState(() => format(new Date(), 'yyyy-MM')); // '' = all
  const [data, setData] = useState(null);
  const [paying, setPaying] = useState(false);
  const [printing, setPrinting] = useState(false);

  const load = useCallback(() => {
    let active = true;
    const params = month
      ? { from: `${month}-01`, to: format(endOfMonth(new Date(`${month}-01T00:00:00`)), 'yyyy-MM-dd') }
      : {};
    milkAPI.getLedger(type, partyId, params)
      .then((res) => active && setData(res.data))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [type, partyId, month]);

  useEffect(() => load(), [load]);

  const changeMonth = (value) => {
    setData(null);
    setMonth(value);
  };

  const refresh = () => {
    load();
    onChanged();
  };

  const removePayment = async (row) => {
    if (!window.confirm(`Delete payment of ${formatCurrency(row.paid)}?`)) return;
    try {
      const res = await milkAPI.deletePayment(type, row.payment_id);
      toast.success(res.message);
      refresh();
    } catch {
      // shown by interceptor
    }
  };

  const isCustomer = type === 'customer';
  const perm = isCustomer ? 'milk-sales' : 'milk-purchases';
  const canDelete = can(`${perm}.delete`);
  const period = month ? format(new Date(`${month}-01T00:00:00`), 'MMMM yyyy') : 'Full ledger';
  const s = data?.summary;

  const details = (r) =>
    r.milk_type
      ? [`${typeLabel(r.milk_type)} milk`, shiftLabel(r.shift)].filter(Boolean).join(', ')
      : `${isCustomer ? 'Payment received' : 'Payment made'} (${methodLabel(r.payment_method)})`;

  const exportExcel = () =>
    downloadExcel(`milk-ledger-${data.party.name}-${month || 'all'}`, [{
      name: 'Ledger',
      columns: [
        xText('Date', (r) => r.date),
        xText('Bill no', (r) => r.ref),
        xText('Details', (r) => (r.__bold ? r.label : details(r)), 34),
        xNum('Kg', (r) => r.quantity_kg),
        xNum('Rate', (r) => r.rate),
        xNum('Bill', (r) => r.bill || null),
        xNum('Paid', (r) => r.paid || null),
        xNum('Balance', (r) => r.balance),
      ],
      rows: [
        { __bold: true, label: 'Old balance', balance: s.opening_balance },
        ...data.rows,
        { __bold: true, label: 'Total', quantity_kg: s.cow_kg + s.buffalo_kg, bill: s.total_bill, paid: s.total_paid, balance: s.closing_balance },
      ],
    }]);

  const boxes = s && [
    ['Old balance', formatCurrency(s.opening_balance)],
    ['Cow milk', kg(s.cow_kg)],
    ['Buffalo milk', kg(s.buffalo_kg)],
    ['Bill', formatCurrency(s.total_bill)],
    ['Paid', formatCurrency(s.total_paid)],
    [isCustomer ? 'Due' : 'Payable', formatCurrency(s.closing_balance)],
  ];

  return (
    <>
      <Modal title={data?.party.name || 'Milk Ledger'} subtitle={`${period}${data?.party.phone ? ` - ${data.party.phone}` : ''}`} onClose={onClose} maxWidth="max-w-4xl">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <input type="month" title="Month" value={month} onChange={(e) => changeMonth(e.target.value)} className={filterClass} />
            <button onClick={() => changeMonth(month ? '' : format(new Date(), 'yyyy-MM'))} className={outlineBtnClass}>
              {month ? 'Show all' : 'This month'}
            </button>
            {data && <ExcelButton onExport={exportExcel} count={data.rows.length} />}
            {data && (
              <button onClick={() => setPrinting(true)} className={outlineBtnClass}><FaPrint size={12} /> Print Bill</button>
            )}
            {s?.current_balance > 0 && can(`${perm}.create`) && (
              <button onClick={() => setPaying(true)} className="btn-primary flex items-center gap-2 text-sm cursor-pointer whitespace-nowrap">
                <FaMoneyBillWave /> {isCustomer ? 'Receive Payment' : 'Pay'}
              </button>
            )}
          </div>

          {!data ? (
            <p className="py-10 text-center text-sm text-slate-500">Loading...</p>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                {boxes.map(([label, value], i) => (
                  <div key={label} className="rounded-xl bg-slate-50 dark:bg-slate-800 px-3 py-2 min-w-0">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{label}</p>
                    <p className={`text-sm font-bold break-words ${i === 5 ? 'text-rose-600 dark:text-rose-400' : ''}`}>{value}</p>
                  </div>
                ))}
              </div>

              {data.rows.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">No milk or payment in this period.</p>
              ) : (
                <div className={`${tableBoxClass} max-h-[55vh] overflow-y-auto`}>
                  <CardTable className="w-full">
                    <thead className="bg-slate-50 dark:bg-slate-800/60">
                      <tr>
                        <th className={thClass}>Date</th>
                        <th className={thClass}>Details</th>
                        <th className={`${thClass} text-right`}>Kg</th>
                        <th className={`${thClass} text-right`}>Bill</th>
                        <th className={`${thClass} text-right`}>Paid</th>
                        <th className={`${thClass} text-right`}>Balance</th>
                        {canDelete && <th className={thClass} aria-label="Actions" />}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {data.rows.map((r) => (
                        <tr key={r.key}>
                          <td className={`${tdClass} whitespace-nowrap`}>{dateLabel(r.date)}</td>
                          <td className={tdClass}>
                            {details(r)}
                            {r.ref && <div className="text-xs text-slate-400">{r.ref}</div>}
                          </td>
                          <td className={`${tdClass} text-right whitespace-nowrap`}>
                            {r.quantity_kg ? kg(r.quantity_kg) : '-'}
                            {r.rate ? <div className="text-xs text-slate-400">x {r.rate}</div> : null}
                          </td>
                          <td className={`${tdClass} text-right`}>{r.bill ? formatCurrency(r.bill) : '-'}</td>
                          <td className={`${tdClass} text-right text-emerald-600 dark:text-emerald-400`}>{r.paid ? formatCurrency(r.paid) : '-'}</td>
                          <td className={`${tdClass} text-right font-bold`}>{formatCurrency(r.balance)}</td>
                          {canDelete && (
                            <td className={tdClass}>
                              {r.payment_id && (
                                <button onClick={() => removePayment(r)} title="Delete payment" className={deleteBtnClass}><FaTrash size={11} /></button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </CardTable>
                </div>
              )}
            </>
          )}
        </div>
      </Modal>

      {paying && (
        <PaymentForm type={type} party={data.party} balance={s.current_balance}
          onClose={() => setPaying(false)}
          onSaved={() => {
            setPaying(false);
            refresh();
          }} />
      )}
      {printing && data && <MilkBill type={type} data={data} period={period} onClose={() => setPrinting(false)} />}
    </>
  );
};

export default MilkLedger;
