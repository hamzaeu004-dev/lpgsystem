import React from 'react';
import toast from 'react-hot-toast';
import { FaReceipt, FaTrash, FaUser, FaWhatsapp } from 'react-icons/fa';
import { Modal, fmt } from '../common/ui';
import { dateLabel, methodLabel } from '../sales/ReceiptSlip';
import { can } from '../../utils/permissions';
import { committeeAPI, roundLabel, shortDate } from '../../features/committees/committeeAPI';

/** Everything one member paid (each with its receipt), what is still short, and the pot if they took it */
const MemberAccount = ({ committee, member, onReceipt, onRemind, onChanged, onClose }) => {
  const payments = committee.payments.filter((p) => p.committee_member_id === member.id);

  const remove = async (question, request) => {
    if (!window.confirm(question)) return;
    try {
      toast.success((await request()).message);
      onChanged();
    } catch {
      // shown by interceptor
    }
  };

  const unit = (count) => `${count} ${committee.round_days ? 'day' : 'month'}${count === 1 ? '' : 's'}`;
  const { shorts } = member;

  const totals = [
    ['Paid', member.paid, 'text-emerald-600 dark:text-emerald-400', `${member.installments_paid} of ${unit(committee.installments)}`],
    ['Due now', member.due_now, member.due_now > 0 ? 'text-rose-600 dark:text-rose-400' : '', unit(shorts.length)],
    ['Left until the end', member.remaining, '', unit(committee.installments - member.installments_paid)],
  ];

  return (
    <Modal title={member.name} subtitle={`${member.paid_out_on ? `Took the pot: ${roundLabel(committee, member.turn)}` : 'Parchi not drawn yet'}${member.phone ? ` · ${member.phone}` : ''}`}
      icon={FaUser} onClose={onClose} maxWidth="max-w-lg">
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
              Short {committee.round_days ? 'dates' : 'months'}{!member.paid_out_on && ' (clear them before this member takes the pot)'}
            </p>
            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
              {shorts.map((s) => (
                <span key={s.date} className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-xs font-bold text-rose-700 dark:text-rose-300">
                  {shortDate(committee, s)}{s.amount < committee.installment_amount && ` (${fmt(s.amount)} left)`}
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

        {member.paid_out_on && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 dark:border-emerald-900 px-4 py-3">
            <p className="text-sm">
              <strong>Took the pot: {fmt(member.paid_out_amount)}</strong>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                {dateLabel(member.paid_out_on)} · {methodLabel(member.paid_out_method)}{member.paid_out_note ? ` · ${member.paid_out_note}` : ''}
              </span>
            </p>
            {can('committees.delete') && (
              <button type="button" onClick={() => remove(`Mark the pot of ${member.name} as not given?`, () => committeeAPI.undoPayOut(member.id))}
                className="text-xs font-bold text-red-600 dark:text-red-400 hover:underline cursor-pointer whitespace-nowrap">
                Undo
              </button>
            )}
          </div>
        )}

        <div>
          <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Installments received</p>
          {payments.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">No installment yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
              {payments.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2.5">
                  <p className="text-sm min-w-0">
                    <strong>{fmt(p.amount)}</strong>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      {dateLabel(p.payment_date)} · {methodLabel(p.payment_method)}{p.note ? ` · ${p.note}` : ''}
                    </span>
                  </p>
                  <div className="flex gap-1.5">
                    <button type="button" onClick={() => onReceipt(p)} title="See, print or send the receipt"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                      <FaReceipt size={12} /> Receipt
                    </button>
                    {can('committees.delete') && (
                      <button type="button" onClick={() => remove(`Delete this installment of ${fmt(p.amount)}?`, () => committeeAPI.deletePayment(p.id))} title="Delete" aria-label="Delete"
                        className="p-2 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer">
                        <FaTrash size={12} />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default MemberAccount;
