import React, { useCallback, useEffect, useState } from 'react';
import {
  FaPlus, FaSearch, FaHistory, FaCheckCircle, FaPhoneAlt, FaExclamationCircle, FaPrint, FaWallet,
  FaArrowUp, FaArrowDown, FaTrashAlt, FaFileInvoiceDollar, FaCoins, FaReceipt,
} from 'react-icons/fa';
import toast from 'react-hot-toast';
import CardTable from '../common/CardTable';
import ReceiptWindow from '../common/ReceiptWindow';
import OwnerSlip, { ENTRY_TYPES, standing } from './OwnerSlip';
import { ownerEntryMessage } from '../../utils/messages';
import { ownerLedgerAPI } from '../../features/ownerLedgerAPI';
import {
  Badge, EmptyState, Field, Modal, ModalActions, Progress, StatCard, TONE, fmt, inputCls, tdCls, thCls, toolbarInputCls,
} from '../common/ui';

/**
 * Every row of one party, oldest first, with the totals as they were after that row:
 * the first row (money taken or given), later "more" rows, and the money paid or received back.
 */
const ledgerOf = (party, history) => {
  const mine = history.filter((h) => h.partyId === party.id).slice().reverse();
  const more = mine.filter((h) => ENTRY_TYPES[h.txnType]?.adds).reduce((sum, h) => sum + h.amount, 0);
  const first = {
    id: `OLB-${String(party.id).slice(-6)}`,
    txnType: party.type === 'Borrowed' ? 'Borrow' : 'Lend',
    amount: party.initialAmount - more,
    date: party.date,
    paymentMode: '',
    notes: party.notes,
  };
  let total = 0;
  let settled = 0;
  return [first, ...mine].map((row) => {
    if (ENTRY_TYPES[row.txnType].adds) total += row.amount;
    else settled += row.amount;
    return { ...row, total, settled, balance: Math.round((total - settled) * 100) / 100 };
  });
};

// Records made before the database was used stay in this browser as a spare copy
const OLD_PARTIES = 'lpg_erp_owner_lenden_parties';
const OLD_HISTORY = 'lpg_erp_owner_lenden_history';
const MOVED = 'lpg_erp_owner_lenden_moved';

/** Sends the records saved in this browser to the database, one time */
const moveOldRecords = async () => {
  if (localStorage.getItem(MOVED)) return;
  let parties = [];
  let history = [];
  try {
    parties = JSON.parse(localStorage.getItem(OLD_PARTIES)) || [];
    history = JSON.parse(localStorage.getItem(OLD_HISTORY)) || [];
  } catch {
    return; // unreadable: left as it is
  }
  if (!parties.length) return;
  const res = await ownerLedgerAPI.import({ parties, history });
  localStorage.setItem(MOVED, new Date().toISOString());
  if (res.data.added) toast.success(res.message);
};

/** Money the owner borrowed or lent personally. Saved in the database. */
const OwnerLedger = () => {
  const [ownerTypeFilter, setOwnerTypeFilter] = useState('All');
  const [ownerStatusFilter, setOwnerStatusFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [isOwnerModalOpen, setIsOwnerModalOpen] = useState(false);
  const [isOwnerTxnModalOpen, setIsOwnerTxnModalOpen] = useState(false);
  const [selectedOwnerParty, setSelectedOwnerParty] = useState(null);
  const [selectedPartyHistory, setSelectedPartyHistory] = useState(null);
  const [txnKind, setTxnKind] = useState('settle'); // 'settle' = pay / receive back, 'more' = take / give more
  const [receipt, setReceipt] = useState(null);      // { party, entry } its receipt is open

  const todayStr = new Date().toISOString().split('T')[0];

  const [ownerParties, setOwnerParties] = useState([]);
  const [ownerHistory, setOwnerHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await ownerLedgerAPI.getAll();
    setOwnerParties(res.data.parties);
    setOwnerHistory(res.data.history);
    return res.data;
  }, []);

  useEffect(() => {
    moveOldRecords()
      .catch(() => {}) // message shown by interceptor; tried again next time
      .then(load)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [load]);

  const [ownerPartyForm, setOwnerPartyForm] = useState({
    name: '',
    phone: '',
    type: 'Borrowed', // 'Borrowed' | 'Lent'
    amount: '',
    date: todayStr,
    notes: ''
  });

  const [ownerTxnForm, setOwnerTxnForm] = useState({
    amount: '',
    date: todayStr,
    paymentMode: 'Cash',
    notes: ''
  });

  const handleAddOwnerParty = async (e) => {
    e.preventDefault();
    if (!ownerPartyForm.name || !ownerPartyForm.amount) {
      toast.error('Please enter Contact Name and Amount');
      return;
    }
    if (saving) return;
    setSaving(true);
    const uid = Date.now();
    try {
      const res = await ownerLedgerAPI.addParty({
        uid,
        name: ownerPartyForm.name,
        phone: ownerPartyForm.phone || null,
        type: ownerPartyForm.type,
        amount: parseFloat(ownerPartyForm.amount),
        date: ownerPartyForm.date || todayStr,
        notes: ownerPartyForm.notes || null,
      });
      toast.success(res.message);
      setIsOwnerModalOpen(false);
      setOwnerPartyForm({ name: '', phone: '', type: 'Borrowed', amount: '', date: todayStr, notes: '' });
      await load();
    } catch {
      // shown by interceptor, the form stays open
    } finally {
      setSaving(false);
    }
  };

  const handleRecordOwnerTxn = async (e) => {
    e.preventDefault();
    if (!selectedOwnerParty || !ownerTxnForm.amount) {
      toast.error('Please enter a valid amount');
      return;
    }

    const amountNum = parseFloat(ownerTxnForm.amount);
    const borrowed = selectedOwnerParty.type === 'Borrowed';
    const more = txnKind === 'more';

    // New money can be taken or given while the old amount is still pending: it is added to the same ledger
    let txnType = borrowed ? 'Pay_Back' : 'Receive_Back';
    if (more) txnType = borrowed ? 'Borrow_More' : 'Lend_More';

    const defaultNote = {
      Pay_Back: 'Loan Repayment Sent',
      Receive_Back: 'Loan Repayment Received',
      Borrow_More: 'More money taken',
      Lend_More: 'More money given',
    }[txnType];

    if (saving) return;
    setSaving(true);
    const partyId = selectedOwnerParty.id;
    const name = selectedOwnerParty.name;
    try {
      await ownerLedgerAPI.addEntry(partyId, {
        uid: `OLD-${Date.now()}`,
        txn_type: txnType,
        amount: amountNum,
        date: ownerTxnForm.date || todayStr,
        payment_mode: ownerTxnForm.paymentMode,
        notes: ownerTxnForm.notes || defaultNote,
      });
      toast.success(
        {
          Pay_Back: `Paid back Rs. ${amountNum.toLocaleString()} to ${name}`,
          Receive_Back: `Received back Rs. ${amountNum.toLocaleString()} from ${name}`,
          Borrow_More: `Took Rs. ${amountNum.toLocaleString()} more from ${name}`,
          Lend_More: `Gave Rs. ${amountNum.toLocaleString()} more to ${name}`,
        }[txnType]
      );
      setIsOwnerTxnModalOpen(false);
      setSelectedOwnerParty(null);
      setOwnerTxnForm({ amount: '', date: todayStr, paymentMode: 'Cash', notes: '' });
      // The receipt is opened only when asked for, from the ledger history
      await load();
    } catch {
      // shown by interceptor, the form stays open
    } finally {
      setSaving(false);
    }
  };

  // A number typed while sending a receipt is kept for the next time
  const saveOwnerPhone = (partyId, phone) => {
    const typed = phone.trim();
    const party = ownerParties.find((p) => p.id === partyId);
    if (!typed || !party || party.phone === typed) return;
    ownerLedgerAPI.savePhone(partyId, typed).then(load).catch(() => {});
    setReceipt((r) => (r ? { ...r, party: { ...r.party, phone: typed } } : r));
  };

  const handleDeleteOwnerParty = async (partyId) => {
    if (!window.confirm('Are you sure you want to delete this personal loan record?')) return;
    try {
      toast.success((await ownerLedgerAPI.deleteParty(partyId)).message);
      await load();
    } catch {
      // shown by interceptor
    }
  };

  // Counted record by record, so one person's advance does not reduce what is owed to another
  const owedBy = (type, sign) => ownerParties
    .filter((p) => p.type === type)
    .reduce((sum, p) => sum + Math.max(0, sign * (p.initialAmount - p.totalReturned)), 0);

  const totalBorrowedInitial = ownerParties
    .filter((p) => p.type === 'Borrowed')
    .reduce((sum, p) => sum + p.initialAmount, 0);

  const totalBorrowedReturned = ownerParties
    .filter((p) => p.type === 'Borrowed')
    .reduce((sum, p) => sum + p.totalReturned, 0);

  const totalPayableRemaining = owedBy('Borrowed', 1) + owedBy('Lent', -1);

  const totalLentInitial = ownerParties
    .filter((p) => p.type === 'Lent')
    .reduce((sum, p) => sum + p.initialAmount, 0);

  const totalLentReturned = ownerParties
    .filter((p) => p.type === 'Lent')
    .reduce((sum, p) => sum + p.totalReturned, 0);

  const totalReceivableRemaining = owedBy('Lent', 1) + owedBy('Borrowed', -1);

  const displayedOwnerParties = ownerParties.filter((p) => {
    const matchSearch =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.phone.includes(searchTerm) ||
      (p.notes && p.notes.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchType = ownerTypeFilter === 'All' || p.type === ownerTypeFilter;
    const matchStatus = ownerStatusFilter === 'All' || p.status === ownerStatusFilter;

    return matchSearch && matchType && matchStatus;
  });

  const closeOwnerTxnModal = () => {
    setIsOwnerTxnModalOpen(false);
    setSelectedOwnerParty(null);
  };

  const selectedPartyTxns = selectedPartyHistory ? ledgerOf(selectedPartyHistory, ownerHistory) : [];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <StatCard icon={FaArrowDown} tone="amber" label="Total Borrowed" value={fmt(totalBorrowedInitial)} hint={`Paid back ${fmt(totalBorrowedReturned)}`} />
        <StatCard icon={FaExclamationCircle} tone="rose" label="Remaining Payable" value={fmt(totalPayableRemaining)} hint="Owner still has to pay" />
        <StatCard icon={FaArrowUp} tone="blue" label="Total Lent" value={fmt(totalLentInitial)} hint={`Received back ${fmt(totalLentReturned)}`} />
        <StatCard icon={FaWallet} tone="emerald" label="Remaining Receivable" value={fmt(totalReceivableRemaining)} hint="Owner still has to receive" />
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <h2 className="text-sm font-black text-slate-900 dark:text-white">Owner Personal Ledger ({displayedOwnerParties.length})</h2>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
            <select value={ownerTypeFilter} onChange={(e) => setOwnerTypeFilter(e.target.value)} className={toolbarInputCls}>
              <option value="All">All types</option>
              <option value="Borrowed">Borrowed (taken)</option>
              <option value="Lent">Lent (given)</option>
            </select>
            <select value={ownerStatusFilter} onChange={(e) => setOwnerStatusFilter(e.target.value)} className={toolbarInputCls}>
              <option value="All">All status</option>
              <option value="Active">Balance pending</option>
              <option value="Cleared">Cleared</option>
            </select>
            <div className="relative w-full sm:w-56">
              <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none" />
              <input type="text" placeholder="Search name, phone…" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                className={`${toolbarInputCls} !w-full !pl-9`} />
            </div>
            <button onClick={() => setIsOwnerModalOpen(true)} className="btn-primary gap-2 !px-4 !py-2 !text-xs whitespace-nowrap cursor-pointer">
              <FaPlus className="text-[10px]" /> Add Loan Record
            </button>
          </div>
        </div>

        {displayedOwnerParties.length === 0 ? (
            <EmptyState
              icon={FaWallet}
              title={loading ? 'Loading...' : ownerParties.length === 0 ? 'No loan records yet' : 'No matching records'}
              text={ownerParties.length === 0 ? 'Track money the owner borrowed or lent personally.' : 'Try a different search or filter.'}
              action={
                ownerParties.length === 0 && (
                  <button onClick={() => setIsOwnerModalOpen(true)} className="btn-primary gap-2 !px-4 !py-2 !text-xs">
                    <FaPlus className="text-[10px]" /> Add Loan Record
                  </button>
                )
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <CardTable className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                <thead className="bg-slate-50 dark:bg-slate-800/60 uppercase text-[10px] tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className={thCls}>Party</th>
                    <th className={thCls}>Type</th>
                    <th className={`${thCls} hidden xl:table-cell`}>Settled / Amount</th>
                    <th className={`${thCls} text-right`}>Balance</th>
                    <th className={`${thCls} text-right`}>Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {displayedOwnerParties.map((p) => {
                    const remaining = Math.max(0, p.initialAmount - p.totalReturned);
                    const now = standing(p.type, p.initialAmount - p.totalReturned);
                    const isBorrowed = p.type === 'Borrowed';
                    const cleared = p.status === 'Cleared';

                    return (
                      <tr key={p.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                        <td className={`${tdCls} max-w-[320px]`}>
                          <div className="flex items-center gap-3">
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs shrink-0 ${isBorrowed ? TONE.amber.icon : TONE.blue.icon}`}>
                              {isBorrowed ? <FaArrowDown /> : <FaArrowUp />}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 dark:text-white truncate">{p.name}</p>
                              <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                                <FaPhoneAlt className="text-[8px]" /> {p.phone}
                                <span className="text-slate-300 dark:text-slate-600">•</span> {p.date}
                              </p>
                              {p.notes && (
                                <p className="text-[11px] text-slate-500 mt-0.5 truncate" title={p.notes}>
                                  {p.notes}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className={tdCls}>
                          {isBorrowed ? (
                            <Badge tone="amber" icon={FaArrowDown}>Borrowed</Badge>
                          ) : (
                            <Badge tone="blue" icon={FaArrowUp}>Lent</Badge>
                          )}
                        </td>
                        <td className={`${tdCls} hidden xl:table-cell min-w-[200px]`}>
                          <p className="tabular-nums">
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">{fmt(p.totalReturned)}</span>
                            <span className="text-slate-400"> of {fmt(p.initialAmount)}</span>
                          </p>
                          <Progress value={p.totalReturned} max={p.initialAmount} tone={cleared ? 'emerald' : isBorrowed ? 'amber' : 'blue'} />
                        </td>
                        <td className={`${tdCls} text-right`}>
                          {!now.amount ? (
                            <Badge tone="emerald" icon={FaCheckCircle}>Cleared</Badge>
                          ) : (
                            <>
                              <p className={`font-black tabular-nums ${now.advance ? 'text-blue-600 dark:text-blue-400' : isBorrowed ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'}`}>
                                {fmt(now.amount)}
                              </p>
                              <p className="text-[10px] text-slate-400 font-semibold mt-0.5">{now.short}</p>
                            </>
                          )}
                        </td>
                        <td className={`${tdCls} text-right`}>
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => {
                                setTxnKind('settle');
                                setSelectedOwnerParty(p);
                                setOwnerTxnForm({ amount: remaining ? remaining.toString() : '', date: todayStr, paymentMode: 'Cash', notes: '' });
                                setIsOwnerTxnModalOpen(true);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-800 text-xs cursor-pointer"
                            >
                              {isBorrowed ? 'Pay Back' : 'Receive'}
                            </button>
                            <button
                              onClick={() => {
                                setTxnKind('more');
                                setSelectedOwnerParty(p);
                                setOwnerTxnForm({ amount: '', date: todayStr, paymentMode: 'Cash', notes: '' });
                                setIsOwnerTxnModalOpen(true);
                              }}
                              title={isBorrowed ? 'Take new money from this person, the old amount can stay pending' : 'Give new money to this person, the old amount can stay pending'}
                              className="px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 font-bold border border-amber-200 dark:border-amber-800 text-xs cursor-pointer"
                            >
                              {isBorrowed ? 'Take More' : 'Give More'}
                            </button>
                            <button
                              onClick={() => setSelectedPartyHistory(p)}
                              className="p-2 rounded-lg text-slate-500 border border-slate-200 dark:border-slate-700 cursor-pointer"
                              title="View ledger history"
                              aria-label="View ledger history"
                            >
                              <FaHistory />
                            </button>
                            <button
                              onClick={() => handleDeleteOwnerParty(p.id)}
                              className="p-2 rounded-lg text-slate-400 border border-slate-200 dark:border-slate-700 cursor-pointer"
                              title="Delete record"
                              aria-label="Delete record"
                            >
                              <FaTrashAlt />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </CardTable>
            </div>
          )}
      </div>

      {/* Add owner loan record */}
      {isOwnerModalOpen && (
        <Modal title="Add Owner Loan Record" subtitle="Personal money borrowed or lent by the owner" icon={FaWallet} onClose={() => setIsOwnerModalOpen(false)}>
          <form onSubmit={handleAddOwnerParty} className="space-y-4">
            <div>
              <span className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Type<span className="text-rose-500"> *</span>
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { value: 'Borrowed', label: 'Borrowed', sub: 'Owner took money', icon: FaArrowDown, active: 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200' },
                  { value: 'Lent', label: 'Lent', sub: 'Owner gave money', icon: FaArrowUp, active: 'border-blue-500 bg-blue-50 text-blue-800 dark:bg-blue-950/50 dark:text-blue-200' }
                ].map(({ value, label, sub, icon: Icon, active }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setOwnerPartyForm({ ...ownerPartyForm, type: value })}
                    className={`p-3 rounded-xl border-2 text-left cursor-pointer ${ownerPartyForm.type === value
                      ? active
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                  >
                    <span className="flex items-center gap-2 text-xs font-black">
                      <Icon /> {label}
                    </span>
                    <span className="block text-[11px] font-medium opacity-80 mt-0.5">{sub}</span>
                  </button>
                ))}
              </div>
            </div>

            <Field label="Contact / party name" required>
              <input
                type="text"
                placeholder="e.g. Haji Rafiq Sahib"
                value={ownerPartyForm.name}
                onChange={(e) => setOwnerPartyForm({ ...ownerPartyForm, name: e.target.value })}
                className={`${inputCls} font-semibold`}
                required
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Phone">
                <input
                  type="text"
                  placeholder="e.g. 0300-1234567"
                  value={ownerPartyForm.phone}
                  onChange={(e) => setOwnerPartyForm({ ...ownerPartyForm, phone: e.target.value })}
                  className={inputCls}
                />
              </Field>
              <Field label="Amount (Rs.)" required>
                <input
                  type="number"
                  min="1"
                  placeholder="e.g. 100000"
                  value={ownerPartyForm.amount}
                  onChange={(e) => setOwnerPartyForm({ ...ownerPartyForm, amount: e.target.value })}
                  className={`${inputCls} font-black tabular-nums`}
                  required
                />
              </Field>
            </div>

            <Field label="Date">
              <input type="date" value={ownerPartyForm.date} onChange={(e) => setOwnerPartyForm({ ...ownerPartyForm, date: e.target.value })} className={inputCls} />
            </Field>

            <Field label="Reason / notes">
              <textarea
                rows="2"
                placeholder="e.g. Borrowed for emergency stock purchase"
                value={ownerPartyForm.notes}
                onChange={(e) => setOwnerPartyForm({ ...ownerPartyForm, notes: e.target.value })}
                className={`${inputCls} resize-none`}
              />
            </Field>

            <ModalActions onCancel={() => setIsOwnerModalOpen(false)} submitLabel="Save Record" />
          </form>
        </Modal>
      )}

      {/* Pay back / receive back */}
      {isOwnerTxnModalOpen && selectedOwnerParty && (
        <Modal
          title={txnKind === 'more'
            ? (selectedOwnerParty.type === 'Borrowed' ? 'Take More Money' : 'Give More Money')
            : (selectedOwnerParty.type === 'Borrowed' ? 'Pay Back Loan' : 'Receive Loan Return')}
          subtitle={selectedOwnerParty.name}
          icon={FaCoins}
          onClose={closeOwnerTxnModal}
        >
          <form onSubmit={handleRecordOwnerTxn} className="space-y-4">
            <div className="grid grid-cols-3 rounded-xl border border-slate-200 dark:border-slate-700 divide-x divide-slate-200 dark:divide-slate-700 text-center">
              {[
                ['Amount', fmt(selectedOwnerParty.initialAmount), 'text-slate-900 dark:text-white'],
                ['Settled', fmt(selectedOwnerParty.totalReturned), 'text-emerald-600 dark:text-emerald-400'],
                [standing(selectedOwnerParty.type, selectedOwnerParty.initialAmount - selectedOwnerParty.totalReturned).advance ? 'Advance' : 'Balance',
                  fmt(standing(selectedOwnerParty.type, selectedOwnerParty.initialAmount - selectedOwnerParty.totalReturned).amount), 'text-rose-600 dark:text-rose-400']
              ].map(([k, v, cls]) => (
                <div key={k} className="px-2 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{k}</p>
                  <p className={`text-xs font-black mt-0.5 tabular-nums ${cls}`}>{v}</p>
                </div>
              ))}
            </div>

            {txnKind === 'more' && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                The new money is added to this person's ledger. The old balance stays as it is.
              </p>
            )}

            <Field label={txnKind === 'more'
              ? (selectedOwnerParty.type === 'Borrowed' ? 'Amount taking now (Rs.)' : 'Amount giving now (Rs.)')
              : (selectedOwnerParty.type === 'Borrowed' ? 'Amount paying back (Rs.)' : 'Amount receiving back (Rs.)')} required>
              <input
                type="number"
                min="1"
                placeholder="Enter amount"
                value={ownerTxnForm.amount}
                onChange={(e) => setOwnerTxnForm({ ...ownerTxnForm, amount: e.target.value })}
                className={`${inputCls} font-black tabular-nums`}
                required
              />
            </Field>

            {txnKind === 'settle' && Number(ownerTxnForm.amount) > Math.max(0, selectedOwnerParty.initialAmount - selectedOwnerParty.totalReturned) && (
              <p role="alert" className="!mt-1.5 px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-xs font-bold text-blue-700 dark:text-blue-300">
                {fmt(Number(ownerTxnForm.amount) - Math.max(0, selectedOwnerParty.initialAmount - selectedOwnerParty.totalReturned))} extra will be saved as advance:{' '}
                {selectedOwnerParty.type === 'Borrowed' ? `${selectedOwnerParty.name} will have to give it back.` : `you will have to give it back to ${selectedOwnerParty.name}.`}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Date">
                <input type="date" value={ownerTxnForm.date} onChange={(e) => setOwnerTxnForm({ ...ownerTxnForm, date: e.target.value })} className={inputCls} />
              </Field>
              <Field label="Payment mode">
                <select value={ownerTxnForm.paymentMode} onChange={(e) => setOwnerTxnForm({ ...ownerTxnForm, paymentMode: e.target.value })} className={inputCls}>
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Cheque">Cheque</option>
                  <option value="Online App">Online App</option>
                </select>
              </Field>
            </div>

            <Field label="Notes / reference">
              <input
                type="text"
                placeholder="e.g. Partial repayment"
                value={ownerTxnForm.notes}
                onChange={(e) => setOwnerTxnForm({ ...ownerTxnForm, notes: e.target.value })}
                className={inputCls}
              />
            </Field>

            <ModalActions onCancel={closeOwnerTxnModal} submitLabel="Save" />
          </form>
        </Modal>
      )}

      {/* Owner party ledger history */}
      {selectedPartyHistory && (
        <Modal
          title={`${selectedPartyHistory.name} — Ledger`}
          subtitle={`${selectedPartyHistory.type === 'Borrowed' ? 'Borrowed (taken)' : 'Lent (given)'} • ${selectedPartyHistory.phone}`}
          icon={FaFileInvoiceDollar}
          onClose={() => setSelectedPartyHistory(null)}
          maxWidth="max-w-2xl"
          closeOnBackdrop
        >
          <div className="grid grid-cols-3 rounded-xl border border-slate-200 dark:border-slate-700 divide-x divide-slate-200 dark:divide-slate-700 text-center mb-4">
            {[
              ['Amount', fmt(selectedPartyHistory.initialAmount), 'text-slate-900 dark:text-white'],
              ['Settled', fmt(selectedPartyHistory.totalReturned), 'text-emerald-600 dark:text-emerald-400'],
              [standing(selectedPartyHistory.type, selectedPartyHistory.initialAmount - selectedPartyHistory.totalReturned).advance ? 'Advance' : 'Balance',
                fmt(standing(selectedPartyHistory.type, selectedPartyHistory.initialAmount - selectedPartyHistory.totalReturned).amount), 'text-rose-600 dark:text-rose-400']
            ].map(([k, v, cls]) => (
              <div key={k} className="px-2 py-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{k}</p>
                <p className={`text-sm font-black mt-0.5 tabular-nums ${cls}`}>{v}</p>
              </div>
            ))}
          </div>

          <div className="max-h-72 overflow-auto rounded-xl border border-slate-200 dark:border-slate-700">
            {selectedPartyTxns.length === 0 ? (
              <p className="p-8 text-center text-slate-400 text-xs">No entries yet.</p>
            ) : (
              <CardTable className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800 text-[10px] uppercase tracking-wider font-bold text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Entry</th>
                    <th className="px-3 py-2.5">Mode</th>
                    <th className="px-3 py-2.5 text-right">Amount</th>
                    <th className="px-3 py-2.5 text-right">Balance</th>
                    <th className="px-3 py-2.5">Notes</th>
                    <th className="px-3 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {selectedPartyTxns.map((h) => (
                    <tr key={h.id}>
                      <td className="px-3 py-2.5 whitespace-nowrap tabular-nums">{h.date}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <Badge tone={ENTRY_TYPES[h.txnType].adds ? 'amber' : 'emerald'}>{ENTRY_TYPES[h.txnType].label}</Badge>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">{h.paymentMode || '-'}</td>
                      <td className={`px-3 py-2.5 text-right font-black whitespace-nowrap tabular-nums ${ENTRY_TYPES[h.txnType].adds ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>{fmt(h.amount)}</td>
                      <td className="px-3 py-2.5 text-right font-black whitespace-nowrap tabular-nums">{h.balance < 0 ? `${fmt(-h.balance)} adv.` : fmt(h.balance)}</td>
                      <td className="px-3 py-2.5 text-slate-500">{h.notes}</td>
                      <td className="px-3 py-2.5">
                        <button type="button" onClick={() => setReceipt({ party: selectedPartyHistory, entry: h })} title="See, print or send the receipt" aria-label="Receipt"
                          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                          <FaReceipt size={11} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </CardTable>
            )}
          </div>

          <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <FaPrint /> Print Statement
            </button>
            <button
              onClick={() => setSelectedPartyHistory(null)}
              className="px-5 py-2.5 text-xs font-bold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Close
            </button>
          </div>
        </Modal>
      )}

      {receipt && (
        <ReceiptWindow
          slip={{ name: `Owner-${receipt.entry.id}`, render: (props) => <OwnerSlip party={receipt.party} entry={receipt.entry} {...props} /> }}
          customer={{ name: receipt.party.name, phone: receipt.party.phone }}
          askNumber
          onNumber={(phone) => saveOwnerPhone(receipt.party.id, phone)}
          text={ownerEntryMessage({
            party: receipt.party,
            text: `${ENTRY_TYPES[receipt.entry.txnType].label}:`,
            entry: receipt.entry,
          })}
          onClose={() => setReceipt(null)}
        />
      )}
    </div>
  );
};

export default OwnerLedger;
