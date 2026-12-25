import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FaArrowLeft, FaCalendarCheck, FaCoins, FaEdit, FaExclamationCircle, FaTrash, FaUserClock, FaWhatsapp, FaSearch, FaReceipt } from 'react-icons/fa';
import CardTable from '../common/CardTable';
import ReceiptWindow from '../common/ReceiptWindow';
import SendMessageModal from '../common/SendMessageModal';
import { Badge, StatCard, fmt, toolbarInputCls } from '../common/ui';
import { can } from '../../utils/permissions';
import { committeePaymentMessage, committeePayoutMessage, committeeReminderMessage } from '../../utils/messages';
import { committeeAPI, nextPotLabel, progressLabel, shortDates } from '../../features/committees/committeeAPI';
import CommitteeForm from './CommitteeForm';
import CommitteeMoneyForm from './CommitteeMoneyForm';
import CommitteeSlip from './CommitteeSlip';
import MemberAccount from './MemberAccount';
import TickBar, { TickBox, useTickSheet } from './TickSheet';

const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';
const outlineBtn = 'flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-bold cursor-pointer whitespace-nowrap';
const smallBtn = 'px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap';

const PaidBadge = ({ committee, member }) => {
  if (committee.current_installment === 0) return <Badge>Not started</Badge>;
  if (member.paid_now >= member.installment) return <Badge tone="emerald">Paid</Badge>;
  if (member.paid_now > 0) return <Badge tone="amber">Part: {fmt(member.paid_now)}</Badge>;
  return <Badge tone="rose">Unpaid</Badge>;
};

/** One committee: who paid this month (or today), who got committee money, and every member's account */
const CommitteeDetail = ({ id, onBack }) => {
  const [committee, setCommittee] = useState(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [money, setMoney] = useState(null);       // { kind, member }
  const [accountId, setAccountId] = useState(null);
  const [payment, setPayment] = useState(null);   // its receipt is open
  const [reminder, setReminder] = useState(null); // member
  const [search, setSearch] = useState('');
  const ticks = useTickSheet(id, committee);

  const load = useCallback(() => committeeAPI.getById(id)
    .then((res) => {
      setCommittee(res.data);
      return res.data;
    })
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

  const { members } = committee;
  const daily = Boolean(committee.round_days);
  const member = (memberId) => members.find((m) => m.id === memberId);
  const account = member(accountId);
  // Every typed word must be found in the name or phone
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = members.filter((m) => words.every((w) => `${m.name} ${m.phone || ''}`.toLowerCase().includes(w)));
  const paidCount = committee.current_installment ? members.filter((m) => m.due_now <= 0).length : 0;
  const canPay = can('committees.create');

  // Newest qist of a member (or the newest committee money given to them)
  const latest = (data, memberId, kind) => {
    const list = kind === 'payOut'
      ? data.members.find((m) => m.id === memberId)?.payouts || []
      : data.payments.filter((p) => p.committee_member_id === memberId);
    return list.reduce((a, b) => (!a || b.id > a.id ? b : a), null);
  };

  // After Collect / Give Committee the receipt opens at once
  const saved = async ({ kind, member: m }) => {
    setMoney(null);
    const data = await load();
    const entry = data && latest(data, m.id, kind);
    if (entry) setPayment(entry);
  };

  const deleteCommittee = async () => {
    let typed;
    if (committee.started) {
      // Money is in it: the name has to be typed, so it cannot go by a wrong click
      typed = window.prompt(`Delete ${committee.name}?\nAll members, qist payments (${fmt(committee.total_collected)}) and committee given (${fmt(committee.total_paid_out)}) are removed for ever.\n\nType the committee name to delete:`);
      if (typed === null) return;
      if (typed.trim() !== committee.name.trim()) {
        toast.error('The name does not match. Nothing was deleted.');
        return;
      }
    } else if (!window.confirm(`Delete ${committee.name} and its member list?`)) return;
    try {
      toast.success((await committeeAPI.delete(id, typed)).message);
      onBack();
    } catch {
      // shown by interceptor
    }
  };

  // p is a qist payment, or committee money given (it has paid_on)
  const receipt = (p) => {
    if (p.paid_on) {
      const taker = member(p.committee_member_id);
      return {
        slip: { name: `Committee-given-${p.id}`, render: (props) => <CommitteeSlip committee={committee} member={taker} payout={p} {...props} /> },
        customer: taker,
        text: committeePayoutMessage({ committee, member: taker, given: p.amount, date: p.paid_on }),
      };
    }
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
            {progressLabel(committee)} · {members.length} members · {daily ? `daily qist · committee every ${committee.round_days} days` : 'monthly qist'} · {committee.rounds} committees{committee.note ? ` · ${committee.note}` : ''}
          </p>
        </div>
        <div className="page-actions">
          {can('committees.update') && (
            <button onClick={() => setEditing(true)} className={`${outlineBtn} border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800`}>
              <FaEdit size={12} /> Edit
            </button>
          )}
          {can('committees.delete') && (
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
        <StatCard icon={FaCoins} tone="indigo" label="One committee" value={fmt(committee.round_collection)} hint={`${fmt(committee.per_installment)} ${daily ? 'a day' : 'a month'} from all`} />
        <StatCard icon={FaUserClock} tone="amber" label="Committee given" value={fmt(committee.total_paid_out)} hint={`In hand ${fmt(committee.total_collected - committee.total_paid_out)}`} />
      </div>

      <p className="px-4 py-3 rounded-xl bg-slate-100 dark:bg-slate-800/70 text-sm font-bold text-slate-600 dark:text-slate-300">
        {nextPotLabel(committee)}. Press Give Committee on any member; a short amount stays in their ledger.
      </p>

      {canPay && <TickBar ticks={ticks} onSaved={load} />}

      <div className="relative max-w-sm">
        <FaSearch className="absolute left-3.5 top-3 text-slate-400 dark:text-slate-500" size={14} />
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search member by name or phone..."
          aria-label="Search member" className={`${toolbarInputCls} !w-full !pl-10`} />
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <CardTable className="w-full">
          <thead className="bg-slate-50 dark:bg-slate-800/60">
            <tr>
              {canPay && <th className={thClass}>Qist</th>}
              <th className={thClass}>Member</th>
              <th className={thClass}>{daily ? 'Today' : 'This month'}</th>
              <th className={`${thClass} text-right`}>Paid / total</th>
              <th className={`${thClass} text-right`}>Due now</th>
              <th className={`${thClass} text-right`}>Committee given</th>
              <th className={`${thClass} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {shown.length === 0 && (
              <tr>
                <td colSpan={canPay ? 7 : 6} className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">No member found.</td>
              </tr>
            )}
            {shown.map((m) => {
              const risky = m.given > 0 && m.due_now > 0; // got committee money but stopped paying
              return (
                <tr key={m.id}>
                  {canPay && <td className={tdClass}><TickBox ticks={ticks} member={m} /></td>}
                  <td className={tdClass}>
                    <button type="button" onClick={() => setAccountId(m.id)} title="Open this member's account"
                      className={`font-bold text-left underline decoration-dotted cursor-pointer ${risky ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
                      {m.name}
                    </button>
                    <p className="text-xs text-slate-400">{[`Qist ${fmt(m.installment)}`, m.phone].filter(Boolean).join(' · ')}</p>
                    {risky && <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">Got committee money, qist due</p>}
                  </td>
                  <td className={tdClass}><PaidBadge committee={committee} member={m} /></td>
                  <td className={`${tdClass} text-right`}>
                    {fmt(m.paid)}
                    <p className="text-[11px] text-slate-400">of {fmt(m.share)}</p>
                  </td>
                  <td className={`${tdClass} text-right`}>
                    <strong className={m.due_now > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}>{fmt(m.due_now)}</strong>
                    {m.due_now > 0 && <p className="text-[11px] text-slate-400">{shortDates(committee, m)}</p>}
                  </td>
                  <td className={`${tdClass} text-right`}>
                    {m.given > 0 ? <strong>{fmt(m.given)}</strong> : <span className="text-xs text-slate-400">Not yet</span>}
                    {m.given > 0 && <p className="text-[11px] text-slate-400">{m.to_give > 0 ? `left ${fmt(m.to_give)}` : 'complete'}</p>}
                  </td>
                  <td className={tdClass}>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {m.paid > 0 && (
                        <button onClick={() => setPayment(latest(committee, m.id, 'collect'))} title="Last qist receipt" aria-label="Last qist receipt"
                          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                          <FaReceipt size={13} />
                        </button>
                      )}
                      {m.due_now > 0 && m.phone && (
                        <button onClick={() => setReminder(m)} title="Send the total pending amount" aria-label="Send the total pending amount"
                          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer">
                          <FaWhatsapp size={13} />
                        </button>
                      )}
                      {m.remaining > 0 && m.received_today > 0 && m.due_now <= 0 && <Badge tone="emerald">Received today</Badge>}
                      {canPay && m.remaining > 0 && !(m.received_today > 0 && m.due_now <= 0) && (
                        <button onClick={() => setMoney({ kind: 'collect', member: m })} className={`${smallBtn} border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40`}>
                          Collect
                        </button>
                      )}
                      {canPay && m.remaining > 0 && (
                        <button onClick={() => setMoney({ kind: 'collect', full: true, member: m })} title="Many qist or the whole committee at once"
                          className={`${smallBtn} border-blue-300 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/40`}>
                          Pay Full
                        </button>
                      )}
                      {canPay && m.to_give > 0 && (
                        <button onClick={() => setMoney({ kind: 'payOut', member: m })} className={`${smallBtn} border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40`}>Give Committee</button>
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
      {money && <CommitteeMoneyForm kind={money.kind} full={money.full} committee={committee} member={money.member} onClose={() => setMoney(null)} onSaved={() => saved(money)} />}
      {account && <MemberAccount committee={committee} member={account} onReceipt={setPayment} onRemind={() => setReminder(account)} onChanged={load} onClose={() => setAccountId(null)} />}
      {reminder && (
        <SendMessageModal title="Send Pending Amount" customer={reminder} text={committeeReminderMessage({ committee, member: reminder })} onClose={() => setReminder(null)} />
      )}
      {payment && <ReceiptWindow {...receipt(payment)} onClose={() => setPayment(null)} />}
    </div>
  );
};

export default CommitteeDetail;
