import React, { useState } from 'react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import CardTable from '../common/CardTable';
import { Badge } from '../common/ui';
import { can } from '../../utils/permissions';
import { getCurrentUser } from '../../utils/authHelper';
import { stockTransferAPI, transferItemLabel, transferLabel, transferQuantity } from '../../features/stockTransfers/stockTransferAPI';

const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';
const btnClass = 'px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap';

const STATUS = {
  sent: ['amber', 'On the way'],
  received: ['emerald', 'Received'],
  rejected: ['rose', 'Rejected'],
  cancelled: ['slate', 'Cancelled'],
};
const QUESTIONS = {
  receive: (t) => `Did you get ${transferLabel(t)} from ${t.from_branch?.name}?`,
  reject: (t) => `Reject ${transferLabel(t)}? They go back to ${t.from_branch?.name}.`,
  cancel: (t) => `Cancel this transfer? ${transferLabel(t)} come back to ${t.from_branch?.name}.`,
};

const when = (iso) => (iso ? format(new Date(iso), 'dd MMM yyyy, hh:mm a') : '');

/** Transfers between branches. transfers = null while loading. */
const TransferList = ({ transfers, onChanged }) => {
  const [busyId, setBusyId] = useState(null);
  const user = getCurrentUser();
  const myBranch = (!user.is_super_admin && user.branch_id) || null; // null = all branches
  const mine = (id) => !myBranch || Number(myBranch) === id;

  const close = async (action, transfer) => {
    if (!window.confirm(QUESTIONS[action](transfer))) return;
    setBusyId(transfer.id);
    try {
      const res = await stockTransferAPI.close(action, transfer.id);
      toast.success(res.message);
    } catch {
      // shown by interceptor (e.g. already received)
    } finally {
      setBusyId(null);
      onChanged();
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
      {!transfers ? (
        <p className="p-8 text-center text-sm text-slate-500">Loading transfers...</p>
      ) : transfers.length === 0 ? (
        <p className="p-8 text-center text-sm text-slate-500">No transfers yet. Click "Transfer" to give cylinders to another branch.</p>
      ) : (
        <CardTable className="w-full">
          <thead className="bg-slate-50 dark:bg-slate-800/60">
            <tr>
              <th className={thClass}>Date</th>
              <th className={thClass}>From</th>
              <th className={thClass}>To</th>
              <th className={thClass}>Cylinders</th>
              <th className={thClass}>Status</th>
              <th className={`${thClass} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {transfers.map((t) => (
              <tr key={t.id}>
                <td className={tdClass}>
                  {when(t.created_at)}
                  {t.creator && <div className="text-xs text-slate-400">by {t.creator.name}</div>}
                </td>
                <td className={tdClass}>{t.from_branch?.name}</td>
                <td className={tdClass}>{t.to_branch?.name}</td>
                <td className={tdClass}>
                  {t.items.map((i) => <div key={i.id} className="font-semibold">{transferItemLabel(i)}</div>)}
                  {t.items.length > 1 && <div className="text-xs text-slate-500 dark:text-slate-400">Total {transferQuantity(t)} cylinders</div>}
                  {t.note && <div className="text-xs text-slate-400">{t.note}</div>}
                </td>
                <td className={tdClass}>
                  <Badge tone={STATUS[t.status][0]}>{STATUS[t.status][1]}</Badge>
                  {t.closed_at && <div className="text-xs text-slate-400 mt-1">{when(t.closed_at)}{t.closer ? `, ${t.closer.name}` : ''}</div>}
                </td>
                <td className={tdClass}>
                  {t.status === 'sent' && can('stock.transfer') && (
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {mine(t.to_branch_id) && (
                        <>
                          <button disabled={busyId === t.id} onClick={() => close('receive', t)}
                            className={`${btnClass} border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700`}>Received</button>
                          <button disabled={busyId === t.id} onClick={() => close('reject', t)}
                            className={`${btnClass} border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40`}>Reject</button>
                        </>
                      )}
                      {mine(t.from_branch_id) && (
                        <button disabled={busyId === t.id} onClick={() => close('cancel', t)}
                          className={`${btnClass} border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800`}>Cancel</button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </CardTable>
      )}
    </div>
  );
};

export default TransferList;
