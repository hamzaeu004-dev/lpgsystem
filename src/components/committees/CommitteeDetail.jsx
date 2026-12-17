import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FaArrowLeft, FaCalendarCheck, FaCoins, FaEdit, FaExclamationCircle, FaTrash, FaUserClock, FaWhatsapp } from 'react-icons/fa';
import CardTable from '../common/CardTable';
import ReceiptWindow from '../common/ReceiptWindow';
import SendMessageModal from '../common/SendMessageModal';
import { Badge, StatCard, fmt } from '../common/ui';
import { dateLabel } from '../sales/ReceiptSlip';
import { can } from '../../utils/permissions';
import { committeePaymentMessage, committeeReminderMessage } from '../../utils/messages';
import { committeeAPI, nextPotLabel, potLabel, progressLabel, roundLabel, shortDates } from '../../features/committees/committeeAPI';
import CommitteeForm from './CommitteeForm';
import CommitteeMoneyForm from './CommitteeMoneyForm';
import CommitteeSlip from './CommitteeSlip';
import MemberAccount from './MemberAccount';

const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';
const outlineBtn = 'flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-bold cursor-pointer whitespace-nowrap';
const smallBtn = 'px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap';

const PaidBadge = ({ committee, member }) => {
  if (committee.current_installment === 0) return <Badge>Not started</Badge>;
  if (member.paid_now >= committee.installment_amount) return <Badge tone="emerald">Paid</Badge>;
  if (member.paid_now > 0) return <Badge tone="amber">Part: {fmt(member.paid_now)}</Badge>;
  return <Badge tone="rose">Unpaid</Badge>;
};

/** One committee: who paid this month (or today), who took the pot, and every member's account */
const CommitteeDetail = ({ id, onBack }) => {
  const [committee, setCommittee] = useState(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [money, setMoney] = useState(null);       // { kind, member }
  const [accountId, setAccountId] = useState(null);
  const [payment, setPayment] = useState(null);   // its receipt is open
  const [reminder, setReminder] = useState(null); // member

  const load = useCallback(() => committeeAPI.getById(id)
    .then((res) => setCommittee(res.data))
    .catch(() => setFailed(true)), [id]); // message shown by interceptor
  useEffect(() => {
    load();
  }, [load]);

  const back = (
    <button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-sm font-bold text-[#9B1C1C] dark:text-red-400 hover:underline cursor-pointer">
      <FaArrowLeft size={11} /> All committees
    </button>
  );
  if (!committee) {
    return (
      <div className="space-y-6">
        {back}
        <p className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">{failed ? 'Could not open this committee.' : 'Loading committee...'}</p>
      </div>
    );
  }

  const { members, installment_amount: installment, pot_round: potRound } = committee;
  const daily = Boolean(committee.round_days);
  const member = (memberId) => members.find((m) => m.id === memberId);
  const account = member(accountId);
  // potRound = the round whose parchi is still to be drawn, or null
  const taker = !potRound && members.find((m) => m.turn === committee.open_rounds);
  const paidCount = committee.current_installment ? members.filter((m) => m.due_now <= 0).length : 0;
  const canPay = can('committees.create');

  const deleteCommittee = async () => {
    if (!window.confirm(`Delete ${committee.name} and its member list?`)) return;
    try {
      toast.success((await committeeAPI.delete(id)).message);
      onBack();
    } catch {
      // shown by interceptor
    }
  };

  const receipt = (p) => {
    const payer = member(p.committee_member_id);
    return {
      slip: { name: `Committee-${p.id}`, render: (props) => <CommitteeSlip committee={committee} member={payer} payment={p} {...props} /> },
      customer: payer,
      text: committeePaymentMessage({ committee, member: payer, paid: p.amount, date: p.payment_date }),
    };
  };

  return (
    <div className="space-y-6 fade-in-up">
      {back}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 !mt-2">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight break-words">{committee.name}</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">
            {progressLabel(committee)} · {fmt(installment)} per member {daily ? `every day · parchi every ${committee.round_days} days` : 'every month'}{committee.note ? ` · ${committee.note}` : ''}
          </p>
        </div>
        <div className="page-actions">
          {can('committees.update') && (
            <button onClick={() => setEditing(true)} className={`${outlineBtn} border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800`}>
              <FaEdit size={12} /> Edit
            </button>
          )}
          {can('committees.delete') && !committee.started && (
            <button onClick={deleteCommittee} className={`${outlineBtn} border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40`}>
              <FaTrash size={12} /> Delete
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <StatCard icon={FaCalendarCheck} tone="emerald" label={daily ? 'Received today' : 'Collected this month'} value={fmt(daily ? committee.received_today : committee.collected_now)}
          hint={`${paidCount} of ${members.length} members have nothing due`} />
        <StatCard icon={FaExclamationCircle} tone={committee.due_now > 0 ? 'rose' : 'emerald'} label="Due now" value={fmt(committee.due_now)} hint={daily ? 'Unpaid up to today' : 'Unpaid up to this month'} />
        <StatCard icon={FaCoins} tone="indigo" label="Pot" value={fmt(committee.pot)} hint={`In hand ${fmt(committee.total_collected - committee.total_paid_out)}`} />
        <StatCard icon={FaUserClock} tone={taker ? 'emerald' : 'amber'} label="Last parchi" value={taker ? taker.name : potRound ? 'Not drawn' : '-'} hint={potLabel(committee)} />
      </div>

      {potRound && canPay && (
        <p className="px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-sm font-bold text-amber-700 dark:text-amber-300">
          Draw the parchi: {roundLabel(committee, potRound)}. Then press Pay Out on the member whose name comes out. A member who is short must clear it first.
        </p>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <CardTable className="w-full">
          <thead className="bg-slate-50 dark:bg-slate-800/60">
            <tr>
              <th className={thClass}>Parchi</th>
              <th className={thClass}>Member</th>
              <th className={thClass}>{daily ? 'Today' : 'This month'}</th>
              <th className={`${thClass} text-right`}>Total paid</th>
              <th className={`${thClass} text-right`}>Due now</th>
              <th className={thClass}>Pot</th>
              <th className={`${thClass} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {members.map((m) => {
              const risky = m.paid_out_on && m.due_now > 0; // took the pot but stopped paying
              return (
                <tr key={m.id}>
                  <td className={`${tdClass} whitespace-nowrap`}>
                    {m.paid_out_on ? <strong>{roundLabel(committee, m.turn)}</strong> : <span className="text-xs text-slate-400">Not drawn yet</span>}
                  </td>
                  <td className={tdClass}>
                    <button type="button" onClick={() => setAccountId(m.id)} title="Open this member's account"
                      className={`font-bold text-left underline decoration-dotted cursor-pointer ${risky ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
                      {m.name}
                    </button>
                    {m.phone && <p className="text-xs text-slate-400">{m.phone}</p>}
                    {risky && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">Took the pot, installment due</p>}
                  </td>
                  <td className={tdClass}><PaidBadge committee={committee} member={m} /></td>
                  <td className={`${tdClass} text-right`}>{fmt(m.paid)}</td>
                  <td className={`${tdClass} text-right`}>
                    <strong className={m.due_now > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}>{fmt(m.due_now)}</strong>
                    {m.due_now > 0 && <p className="text-[11px] text-slate-400">{shortDates(committee, m)}</p>}
                  </td>
                  <td className={tdClass}>
                    {m.paid_out_on
                      ? <Badge tone="emerald">Given {dateLabel(m.paid_out_on)}</Badge>
                      : potRound && m.due_now > 0
                        ? <span className="text-xs font-bold text-rose-600 dark:text-rose-400">Clear {fmt(m.due_now)} first</span>
                      : potRound && canPay
                        ? <button onClick={() => setMoney({ kind: 'payOut', member: m })} className={`${smallBtn} border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40`}>Pay Out</button>
                        : <span className="text-xs text-slate-400">{potRound ? 'Not given yet' : nextPotLabel(committee)}</span>}
                  </td>
                  <td className={tdClass}>
                    <div className="flex items-center justify-end gap-1.5">
                      {m.due_now > 0 && m.phone && (
                        <button onClick={() => setReminder(m)} title="Send the total pending amount" aria-label="Send the total pending amount"
                          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer">
                          <FaWhatsapp size={13} />
                        </button>
                      )}
                      {canPay && m.remaining > 0 && (
                        <button onClick={() => setMoney({ kind: 'collect', member: m })} className={`${smallBtn} border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40`}>
                          Collect
                        </button>
                      )}
                      {m.remaining <= 0 && <Badge tone="emerald">All paid</Badge>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </CardTable>
      </div>

      {editing && <CommitteeForm committee={committee} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); load(); }} />}
      {money && <CommitteeMoneyForm kind={money.kind} committee={committee} member={money.member} onClose={() => setMoney(null)} onSaved={() => { setMoney(null); load(); }} />}
      {account && <MemberAccount committee={committee} member={account} onReceipt={setPayment} onRemind={() => setReminder(account)} onChanged={load} onClose={() => setAccountId(null)} />}
      {reminder && (
        <SendMessageModal title="Send Pending Amount" customer={reminder} text={committeeReminderMessage({ committee, member: reminder })} onClose={() => setReminder(null)} />
      )}
      {payment && <ReceiptWindow {...receipt(payment)} onClose={() => setPayment(null)} />}
    </div>
  );
};

export default CommitteeDetail;
