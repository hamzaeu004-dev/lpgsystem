import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaChevronRight, FaHandHoldingUsd, FaPlus, FaWallet } from 'react-icons/fa';
import { Badge, EmptyState, Progress, fmt } from '../common/ui';
import CommitteeDetail from '../committees/CommitteeDetail';
import CommitteeForm from '../committees/CommitteeForm';
import OwnerLedger from '../committees/OwnerLedger';
import { can, isOwner } from '../../utils/permissions';
import { committeeAPI, nextPotLabel, progressLabel } from '../../features/committees/committeeAPI';

const TABS = [
  { id: 'committees', label: 'Committees', icon: FaHandHoldingUsd },
  { id: 'ledger', label: 'Owner Ledger', icon: FaWallet },
];

/** The owner's committees (?id= opens one) and the owner's personal loans. Not part of the shop cash. */
const CommitteeCollection = () => {
  const [params, setParams] = useSearchParams();
  const openId = params.get('id');
  // The owner's personal ledger is for the owner only
  const tab = params.get('tab') === 'ledger' && isOwner() ? 'ledger' : 'committees';
  const [committees, setCommittees] = useState(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(() => {
    committeeAPI.getAll()
      .then((res) => setCommittees(res.data))
      .catch(() => setCommittees((c) => c || [])); // message shown by interceptor
  }, []);
  useEffect(() => {
    if (!openId) load(); // also after coming back from a committee
  }, [openId, load]);

  if (openId) return <CommitteeDetail key={openId} id={openId} onBack={() => setParams({})} />;

  const newButton = can('committees.create') && (
    <button onClick={() => setAdding(true)} className="btn-primary flex items-center gap-2 text-sm cursor-pointer whitespace-nowrap">
      <FaPlus size={12} /> New Committee
    </button>
  );

  return (
    <div className="space-y-6 fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">Committee</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">
            Daily or monthly qist, every member with an own amount. Separate from the shop cash and the Day Book.
          </p>
        </div>
        {tab === 'committees' && <div className="page-actions">{newButton}</div>}
      </div>

      {isOwner() && (
      <div className="inline-flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setParams(id === 'ledger' ? { tab: id } : {})} aria-pressed={tab === id}
            className={`px-4 py-2 text-xs font-bold rounded-lg flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              tab === id ? 'bg-[#9B1C1C] text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}>
            <Icon /> {label}
          </button>
        ))}
      </div>
      )}

      {tab === 'ledger' ? (
        <OwnerLedger />
      ) : !committees ? (
        <p className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">Loading committees...</p>
      ) : committees.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          <EmptyState icon={FaHandHoldingUsd} title="No committee yet" text="Add the committee and its members with their qist." action={newButton} />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {committees.map((c) => (
              <button key={c.id} type="button" onClick={() => setParams({ id: c.id })} title="Open this committee"
                className="text-left bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:border-[#9B1C1C]/40 dark:hover:border-red-900 cursor-pointer">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-lg font-black text-slate-900 dark:text-white truncate">{c.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{c.members.length} members · {c.rounds} committees · {fmt(c.round_collection)} each</p>
                  </div>
                  <span className="flex items-center gap-2 shrink-0 text-slate-400">
                    <Badge tone={c.completed ? 'emerald' : c.current_installment ? 'blue' : 'slate'}>{progressLabel(c)}</Badge>
                    <FaChevronRight size={11} />
                  </span>
                </div>
                {!c.completed && c.current_installment > 0 && (
                  <div className="mt-4">
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      {c.round_days
                        ? `Today ${fmt(c.received_today)} of ${fmt(c.per_installment)}`
                        : `This month ${fmt(c.collected_now)} of ${fmt(c.per_installment)}`}
                      {c.due_now > 0 && <span className="text-rose-600 dark:text-rose-400"> · Due {fmt(c.due_now)}</span>}
                    </p>
                    <Progress value={c.round_days ? c.received_today : c.collected_now} max={c.per_installment} />
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{nextPotLabel(c)}</p>
                  </div>
                )}
              </button>
          ))}
        </div>
      )}

      {adding && <CommitteeForm onClose={() => setAdding(false)} onSaved={(id) => { setAdding(false); setParams({ id }); }} />}
    </div>
  );
};

export default CommitteeCollection;
