import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { FaReceipt, FaTrash, FaUser, FaWhatsapp } from 'react-icons/fa';
import ExcelButton from '../common/ExcelButton';
import { Modal, fmt } from '../common/ui';
import { dateLabel, methodLabel } from '../sales/ReceiptSlip';
import { can } from '../../utils/permissions';
import { downloadExcel, xNum, xText } from '../../utils/excel';
import { committeeAPI, periodLabel, shortDate } from '../../features/committees/committeeAPI';

const TABS = [
  { id: 'ledger', label: 'Ledger' },
  { id: 'rounds', label: 'Month by month' },
];
const th = 'px-2 py-2 text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 whitespace-nowrap';
const td = 'px-2 py-2 text-xs whitespace-nowrap';
const rowBtn = 'p-1.5 rounded-lg border cursor-pointer';

/** Money of one member, oldest first. Credit = the member paid, debit = the member got committee money. */
const ledgerRows = (committee, member) => {
  const rows = [
    ...committee.payments.filter((p) => p.committee_member_id === member.id).map((p) => ({
      key: `p${p.id}`, date: p.payment_date, at: p.created_at, debit: 0, credit: Number(p.amount),
      detail: ['Qist', methodLabel(p.payment_method), p.note].filter(Boolean).join(' · '), payment: p,
    })),
    ...member.payouts.map((p) => ({
      key: `o${p.id}`, date: p.paid_on, at: p.created_at, debit: Number(p.amount), credit: 0,
      detail: [p.round ? `Committee ${p.round} given` : 'Committee given', methodLabel(p.payment_method), p.note].filter(Boolean).join(' · '), payout: p,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date) || String(a.at).localeCompare(String(b.at)));

  let balance = 0;
  return rows.map((r) => {
    balance += r.credit - r.debit;
    return { ...r, balance };
  });
};

/** One member: what is short, the ledger (debit / credit / balance) and every month or round */
const MemberAccount = ({ committee, member, onReceipt, onRemind, onChanged, onClose }) => {
  const [tab, setTab] = useState('ledger');
  const ledger = ledgerRows(committee, member);
  const { shorts } = member;

  const remove = async (question, request) => {
    if (!window.confirm(question)) return;
    try {
      toast.success((await request()).message);
      onChanged();
    } catch {
      // shown by interceptor
    }
  };

  const totals = [
    ['Paid', member.paid, 'text-emerald-600 dark:text-emerald-400', `of ${fmt(member.share)}`],
    ['Due now', member.due_now, member.due_now > 0 ? 'text-rose-600 dark:text-rose-400' : '', 'up to today'],
    ['Committee given', member.given, '', `left ${fmt(member.to_give)}`],
  ];

  const exportExcel = () => downloadExcel(`committee-${member.name.replace(/[^a-z0-9]+/gi, '-')}`, [
    {
      name: 'Ledger',
      columns: [xText('Date', (r) => r.date), xText('Detail', (r) => r.detail), xNum('Debit', (r) => r.debit), xNum('Credit', (r) => r.credit), xNum('Balance', (r) => r.balance)],
      rows: ledger,
    },
    {
      name: 'Month by month',
      columns: [xNum('No', (r) => r.round), xText('Time', (r) => periodLabel(committee, r)), xNum('To pay', (r) => r.due), xNum('Paid', (r) => r.paid), xNum('Short', (r) => r.short)],
      rows: member.periods,
    },
  ]);

  return (
    <Modal title={member.name} subtitle={`Qist ${fmt(member.installment)} ${committee.round_days ? 'daily' : 'monthly'}${member.phone ? ` · ${member.phone}` : ''}`}
      icon={FaUser} onClose={onClose} maxWidth="max-w-2xl">
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          {totals.map(([label, value, color, hint]) => (
            <div key={label} className="rounded-xl bg-slate-50 dark:bg-slate-800 px-2 py-3">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{label}</p>
              <p className={`text-sm font-black ${color}`}>{fmt(value)}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>
            </div>
          ))}
        </div>

        {shorts.length > 0 && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900 px-4 py-3">
            <p className="text-xs font-bold text-rose-600 dark:text-rose-400 mb-2">
              Short {committee.round_days ? 'dates' : 'months'}
            </p>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
              {shorts.map((s) => (
                <span key={s.date} className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-xs font-bold text-rose-700 dark:text-rose-300">
                  {shortDate(committee, s)}{s.amount < member.installment && ` (${fmt(s.amount)} left)`}
                </span>
              ))}
            </div>
            {member.phone && (
              <button type="button" onClick={onRemind} title="Send the total pending amount by WhatsApp or SMS"
                className="mt-3 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white cursor-pointer">
                <FaWhatsapp size={13} /> Send Pending {fmt(member.due_now)}
              </button>
            )}
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            {TABS.map((t) => (
              <button key={t.id} type="button" onClick={() => setTab(t.id)} aria-pressed={tab === t.id}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap ${tab === t.id ? 'bg-[#9B1C1C] text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'}`}>
                {t.label}
              </button>
            ))}
          </div>
          <ExcelButton onExport={exportExcel} />
        </div>

        <div className="overflow-auto max-h-80 rounded-xl border border-slate-200 dark:border-slate-800">
          {tab === 'ledger' && ledger.length === 0 && <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">No money yet.</p>}
          {tab === 'ledger' && ledger.length > 0 && (
            <table className="w-full text-left">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th className={th}>Date</th>
                  <th className={th}>Detail</th>
                  <th className={`${th} text-right`}>Debit</th>
                  <th className={`${th} text-right`}>Credit</th>
                  <th className={`${th} text-right`}>Balance</th>
                  <th className={th} aria-label="Actions" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {ledger.map((r) => (
                  <tr key={r.key}>
                    <td className={td}>{dateLabel(r.date)}</td>
                    <td className={`${td} !whitespace-normal`}>{r.detail}</td>
                    <td className={`${td} text-right font-bold text-rose-600 dark:text-rose-400`}>{r.debit ? fmt(r.debit) : ''}</td>
                    <td className={`${td} text-right font-bold text-emerald-600 dark:text-emerald-400`}>{r.credit ? fmt(r.credit) : ''}</td>
                    <td className={`${td} text-right font-black`}>{fmt(r.balance)}</td>
                    <td className={td}>
                      <div className="flex justify-end gap-1">
                        {(r.payment || r.payout) && (
                          <button type="button" onClick={() => onReceipt(r.payment || r.payout)} title="See, print or send the receipt" aria-label="Receipt"
                            className={`${rowBtn} border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800`}>
                            <FaReceipt size={11} />
                          </button>
                        )}
                        {can('committees.delete') && (
                          <button type="button" title="Delete" aria-label="Delete"
                            onClick={() => (r.payment
                              ? remove(`Delete this qist of ${fmt(r.credit)}?`, () => committeeAPI.deletePayment(r.payment.id))
                              : remove(`Delete the committee money ${fmt(r.debit)} given to ${member.name}?`, () => committeeAPI.undoPayOut(r.payout.id)))}
                            className={`${rowBtn} border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40`}>
                            <FaTrash size={11} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {tab === 'rounds' && (
            <table className="w-full text-left">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th className={th}>{committee.round_days ? 'Committee' : 'Month'}</th>
                  <th className={`${th} text-right`}>To pay</th>
                  <th className={`${th} text-right`}>Paid</th>
                  <th className={`${th} text-right`}>Short</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {member.periods.map((p) => (
                  <tr key={p.round}>
                    <td className={td}>{periodLabel(committee, p)}</td>
                    <td className={`${td} text-right`}>{fmt(p.due)}</td>
                    <td className={`${td} text-right font-bold text-emerald-600 dark:text-emerald-400`}>{fmt(p.paid)}</td>
                    <td className={`${td} text-right font-bold ${p.short > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}`}>{p.short > 0 ? fmt(p.short) : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default MemberAccount;
