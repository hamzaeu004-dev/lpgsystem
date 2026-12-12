import React, { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { FaBook, FaExchangeAlt, FaExclamationTriangle, FaLock, FaLockOpen, FaPaperPlane } from 'react-icons/fa';
import { Badge, EmptyState, Field, Panel, fmt, inputCls, tdCls, thCls, toolbarInputCls } from '../common/ui';
import { can } from '../../utils/permissions';
import { getCurrentUser } from '../../utils/authHelper';
import { DAY_BOOK_CHANGED, dayBookAPI, notifyDayBookChanged } from '../../features/dayBook/dayBookAPI';
import DayBookModal from './DayBookModal';
import ExcelButton from '../common/ExcelButton';
import { downloadExcel, xNum, xText } from '../../utils/excel';
import { BookFigures, DiffText, EntriesTable, Figure, StatusBadge, dayLabel, methodLabel } from './dayBookShared';
import CardTable from '../common/CardTable';

const today = () => format(new Date(), 'yyyy-MM-dd');
const num = (v) => Math.round((Number(v) || 0) * 100) / 100;

// Keeps a listener on "day book changed" so every part reloads after send / approve / review
const useReloadOnChange = (load) => {
  useEffect(() => {
    load();
    window.addEventListener(DAY_BOOK_CHANGED, load);
    return () => window.removeEventListener(DAY_BOOK_CHANGED, load);
  }, [load]);
};

const tabCls = (active) =>
  `px-3 py-1.5 text-[11px] font-bold rounded-lg whitespace-nowrap cursor-pointer ${active ? 'bg-[#9B1C1C] text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`;

/**
 * Dashboard Day Book.
 *  - Owner / manager (main branch): tab "Branches" = day books the branches sent (approve / review),
 *    tab "Main Branch" = close the main branch's own day (not sent anywhere).
 *  - Branch user: their branch's day, count the cash and send it to the main branch.
 */
const DayBookSection = () => {
  const user = getCurrentUser();
  const { shops = [] } = useSelector((state) => state.shops || {});
  const mainBranch = shops.find((s) => s.is_main);
  const lockedBranchId = (!user.is_super_admin && user.branch_id) || null;
  const canApprove = can('day-book.approve');
  const atMain = !lockedBranchId || (mainBranch && Number(lockedBranchId) === mainBranch.id);

  const [tab, setTab] = useState('branches');
  const [waiting, setWaiting] = useState(0);

  // Head office view: incoming day books + main branch day
  if (canApprove && atMain) {
    return (
      <Panel
        title="Day Book"
        subtitle={tab === 'branches' ? 'Day books sent by the branches: open one, match the cash, approve or send back' : `${mainBranch?.name || 'Main branch'}: close your own day`}
        bodyClass=""
        action={
          <div className="inline-flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60">
            <button type="button" onClick={() => setTab('branches')} className={tabCls(tab === 'branches')}>
              Branches{waiting ? ` (${waiting})` : ''}
            </button>
            <button type="button" onClick={() => setTab('main')} className={tabCls(tab === 'main')}>
              {mainBranch?.name || 'Main Branch'}
            </button>
          </div>
        }
      >
        {tab === 'branches' ? (
          <IncomingDayBooks onCounts={(c) => setWaiting(c.sent || 0)} />
        ) : mainBranch ? (
          <div className="px-5 pb-5"><BranchDay branchId={mainBranch.id} isMain canClose={can('day-book.close')} canReopen /></div>
        ) : (
          <p className="px-5 pb-5 text-xs text-slate-500">No main branch is set. Mark one branch as main on the Branches page.</p>
        )}
      </Panel>
    );
  }

  // Branch user
  if (!lockedBranchId) return null;
  const isMain = Boolean(mainBranch && Number(lockedBranchId) === mainBranch.id);
  return (
    <Panel title="Day Book" subtitle={isMain ? 'Close the day of the main branch' : 'Count the cash at closing time and send the day to the main branch'}>
      <BranchDay branchId={lockedBranchId} isMain={isMain} canClose={can('day-book.close')} canReopen={false} />
    </Panel>
  );
};

/* ---------- One branch's day: entries + close form ---------- */
const BranchDay = ({ branchId, isMain, canClose, canReopen }) => {
  const [date, setDate] = useState(today());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ counted_cash: '', kept_cash: '', reason: '' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    dayBookAPI.getDay({ branch_id: branchId, date })
      .then((res) => setData(res.data))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [branchId, date]);
  useReloadOnChange(load);

  // New day / branch: empty form
  useEffect(() => setForm({ counted_cash: '', kept_cash: '', reason: '' }), [branchId, date]);

  const summary = data?.summary;
  const book = data?.book;
  const isOpen = !book || book.status === 'review';

  // Kept = next day's opening (typed, 0 if empty); the rest goes to the main branch
  // (for the main branch itself: taken out by the owner / bank)
  const counted = num(form.counted_cash);
  const kept = num(form.kept_cash);
  const handed = num(counted - kept);
  const difference = summary ? num(counted - summary.expected_cash) : 0;
  const hasCount = form.counted_cash !== '';

  const handleSend = async (e) => {
    e.preventDefault();
    if (handed < 0) {
      toast.error('Cash kept cannot be more than the counted cash.');
      return;
    }
    setSaving(true);
    try {
      const res = await dayBookAPI.send({
        branch_id: Number(branchId),
        date,
        counted_cash: counted,
        handed_over: handed,
        kept_cash: kept,
        reason: form.reason.trim() || null,
      });
      toast.success(res.message || 'Saved');
      notifyDayBookChanged();
    } catch {
      // Message shown by the API interceptor
    } finally {
      setSaving(false);
    }
  };

  // Download this day: totals and every entry
  const exportExcel = () => {
    const figures = book && !isOpen ? book : summary;
    const totals = [
      ['Branch', data.branch?.name], ['Day', date],
      ['Opening cash', figures.opening_cash], ['Cash in', figures.cash_in], ['Cash out', figures.cash_out],
      ['Cash should be', figures.expected_cash],
      ['Bank / wallet in', figures.other_in], ['Bank / wallet out', figures.other_out],
      ['Sold on credit', summary.credit_sales],
      ...(book && !isOpen ? [
        ['Counted cash', book.counted_cash], ['Difference', book.difference],
        [isMain ? 'Taken out (owner / bank)' : 'Given to main branch', book.handed_over],
        [isMain ? "Next day's opening" : 'Kept in branch', book.kept_cash],
        ['Reason', book.reason], ['Status', isMain && book.status === 'approved' ? 'Closed' : book.status],
      ] : [['Status', 'Open']]),
    ];
    downloadExcel(`day-book-${(data.branch?.name || 'branch').replace(/[^a-z0-9]+/gi, '-')}-${date}`, [
      { name: 'Totals', columns: [xText('Item', (r) => r[0]), xNum('Value', (r) => r[1])], rows: totals },
      {
        name: 'Entries',
        columns: [
          xText('Time', (e) => (e.time ? format(new Date(e.time), 'hh:mm a') : '')),
          xText('Entry', (e) => e.kind),
          xText('Ref', (e) => e.ref),
          xText('Party', (e) => e.party),
          xText('Method', (e) => methodLabel(e.method)),
          xNum('In', (e) => (e.direction === 'in' ? e.amount : '')),
          xNum('Out', (e) => (e.direction === 'out' ? e.amount : '')),
          xNum('Credit', (e) => (e.direction === 'credit' ? e.amount : '')),
        ],
        rows: data.entries,
      },
    ]);
  };

  const handleReopen = async () => {
    if (!window.confirm(`Open ${dayLabel(date)} again? You will have to close it again after the changes.`)) return;
    try {
      const res = await dayBookAPI.reopen(book.id);
      toast.success(res.message || 'Day opened again');
      notifyDayBookChanged();
    } catch {
      // Message shown by the API interceptor
    }
  };

  return (
    <div className="space-y-4">
      {/* Day + status */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold text-slate-800 dark:text-white">{dayLabel(date)}</p>
        <div className="flex flex-wrap items-center gap-2">
          {book && <StatusBadge status={book.status} isMain={isMain} />}
          {can('cash-entries.create') && (
            <Link to="/cash" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap">
              <FaExchangeAlt /> Cash In / Out
            </Link>
          )}
          {data && <ExcelButton onExport={exportExcel} count={1} className="!py-1.5 !text-xs" />}
          <input type="date" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)}
            className={toolbarInputCls} title="Day" />
        </div>
      </div>

      {loading && !data ? (
        <p className="text-xs text-slate-500">Loading...</p>
      ) : !summary ? (
        <p className="text-xs text-rose-600">Unable to load the day book.</p>
      ) : (
        <>
          {/* Earlier days not closed yet */}
          {data.unclosed_days?.length > 0 && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 px-3 py-2 text-xs text-amber-800 dark:text-amber-200 flex flex-wrap items-center gap-2">
              <FaExclamationTriangle />
              <span className="font-bold">Not closed yet:</span>
              {data.unclosed_days.map((d) => (
                <button key={d} type="button" onClick={() => setDate(d)}
                  className="underline font-semibold cursor-pointer hover:text-amber-900 dark:hover:text-amber-100">
                  {format(new Date(`${d}T00:00:00`), 'dd MMM')}
                </button>
              ))}
            </div>
          )}

          {book && !isOpen ? (
            <>
              <BookFigures book={book} isMain={isMain} />
              {book.reason && <p className="text-xs text-slate-600 dark:text-slate-300"><strong>Reason:</strong> {book.reason}</p>}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                  <FaLock className="text-[10px]" />
                  {isMain
                    ? `Day closed${book.sender ? ` by ${book.sender.name}` : ''}. Entries of this day are locked.`
                    : book.status === 'approved'
                      ? `Approved${book.reviewer ? ` by ${book.reviewer.name}` : ''}. This day is closed.`
                      : 'Sent to the main branch. Entries of this day are locked until the manager approves or sends it back.'}
                </p>
                {isMain && canReopen && (
                  <button type="button" onClick={handleReopen}
                    className="px-3 py-1.5 text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer inline-flex items-center gap-1.5">
                    <FaLockOpen /> Reopen day
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <Figure label="Opening cash" value={fmt(summary.opening_cash)} />
                <Figure label="Cash in" value={fmt(summary.cash_in)} tone="text-emerald-600 dark:text-emerald-400" />
                <Figure label="Cash out" value={fmt(summary.cash_out)} tone="text-rose-600 dark:text-rose-400" />
                <Figure label="Cash should be" value={fmt(summary.expected_cash)} tone="text-[#9B1C1C] dark:text-red-300" />
              </div>
              {(summary.other_in > 0 || summary.other_out > 0) && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Bank / wallet (not in the drawer): in {fmt(summary.other_in)} · out {fmt(summary.other_out)}
                </p>
              )}
              {summary.credit_sales > 0 && (
                <p className="text-[11px] text-amber-700 dark:text-amber-300">
                  Sold on credit this day (not in the drawer): <strong>{fmt(summary.credit_sales)}</strong>
                </p>
              )}
              {book?.status === 'review' && book.review_note && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs">
                  <span className="font-bold text-rose-700 dark:text-rose-300">Sent back{book.reviewer ? ` by ${book.reviewer.name}` : ''}: </span>
                  {book.review_note}
                </div>
              )}
            </>
          )}

          <EntriesTable entries={data.entries} />

          {/* Count the cash and close / send */}
          {isOpen && canClose && (
            <form onSubmit={handleSend} className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Field label="Cash counted in drawer" required>
                  <input type="number" min="0" step="0.01" required value={form.counted_cash} placeholder="Rs 0"
                    onChange={(e) => setForm((f) => ({ ...f, counted_cash: e.target.value }))} className={inputCls} />
                </Field>
                <Field label={isMain ? "Keep for next day's opening" : "Kept in branch (next day's opening)"}>
                  <input type="number" min="0" step="0.01" max={counted || undefined} value={form.kept_cash} placeholder="Rs 0"
                    onChange={(e) => setForm((f) => ({ ...f, kept_cash: e.target.value }))} className={inputCls} />
                </Field>
                <Field label={isMain ? 'Taken out (owner / bank)' : 'Given to main branch'}>
                  <div className={`${inputCls} bg-slate-100 dark:bg-slate-800/60 font-bold ${handed < 0 ? 'text-rose-600' : ''}`}>{fmt(handed)}</div>
                </Field>
              </div>
              {hasCount && (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Cash should be <strong>{fmt(summary.expected_cash)}</strong>, counted <strong>{fmt(counted)}</strong> → <DiffText value={difference} />
                </p>
              )}
              {hasCount && Math.abs(difference) >= 0.01 && (
                <Field label="Reason for the difference" required>
                  <textarea rows={2} required value={form.reason} placeholder="e.g. gave Rs 200 change from my pocket"
                    onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} className={inputCls} />
                </Field>
              )}
              <div className="flex justify-end">
                <button type="submit" disabled={saving || !hasCount}
                  className="btn-primary !px-5 !py-2.5 !text-xs !font-black cursor-pointer inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                  {isMain ? <FaLock /> : <FaPaperPlane />}
                  {saving ? 'Saving...' : isMain ? 'Close Day' : book?.status === 'review' ? 'Send again' : 'Close & Send'}
                </button>
              </div>
            </form>
          )}
        </>
      )}
    </div>
  );
};

/* ---------- Head office: day books sent by the branches ---------- */
const FILTERS = [
  { key: 'sent', label: 'Waiting' },
  { key: 'review', label: 'Review' },
  { key: 'approved', label: 'Approved' },
  { key: '', label: 'All' },
];

const IncomingDayBooks = ({ onCounts }) => {
  const [status, setStatus] = useState('sent');
  const [books, setBooks] = useState(null);
  const [counts, setCounts] = useState({});
  const [openId, setOpenId] = useState(null);

  const load = useCallback(() => {
    dayBookAPI.getList(status ? { status } : {})
      .then((res) => {
        setBooks(res.data.books);
        setCounts(res.data.counts || {});
        onCounts?.(res.data.counts || {});
      })
      .catch(() => setBooks([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);
  useReloadOnChange(load);

  // "Waiting (2)" / "Review (1)"
  const label = (f) => (counts[f.key] ? `${f.label} (${counts[f.key]})` : f.label);

  // Download the day books in this list
  const exportExcel = () =>
    downloadExcel(`branch-day-books-${status || 'all'}`, [{
      name: 'Day Books',
      columns: [
        xText('Branch', (b) => b.branch?.name),
        xText('Day', (b) => b.book_date),
        xNum('Opening cash', (b) => Number(b.opening_cash)),
        xNum('Cash in', (b) => Number(b.cash_in)),
        xNum('Cash out', (b) => Number(b.cash_out)),
        xNum('Cash should be', (b) => Number(b.expected_cash)),
        xNum('Counted', (b) => Number(b.counted_cash)),
        xNum('Difference', (b) => Number(b.difference)),
        xNum('Given to main', (b) => Number(b.handed_over)),
        xNum('Kept in branch', (b) => Number(b.kept_cash)),
        xText('Reason', (b) => b.reason),
        xText('Status', (b) => b.status),
        xText('Sent by', (b) => b.sender?.name),
        xText('Checked by', (b) => b.reviewer?.name),
        xText('Review note', (b) => b.review_note),
      ],
      rows: books || [],
    }]);

  return (
    <div>
      <div className="px-5 pb-3 flex flex-wrap items-center gap-1.5">
        {FILTERS.map((f) => (
          <button key={f.key} type="button" onClick={() => setStatus(f.key)}
            className={`px-3 py-1 text-[11px] font-bold rounded-full border cursor-pointer ${status === f.key
              ? 'bg-slate-800 text-white border-slate-800 dark:bg-white dark:text-slate-900 dark:border-white'
              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
            {label(f)}
          </button>
        ))}
        <div className="ml-auto">
          <ExcelButton onExport={exportExcel} count={books?.length ?? 0} className="!py-1.5 !text-xs" />
        </div>
      </div>
      {books === null ? (
        <p className="px-5 pb-5 text-xs text-slate-500">Loading...</p>
      ) : books.length === 0 ? (
        <EmptyState icon={FaBook} title="No day books here" text="Day books the branches close and send will appear here." />
      ) : (
        <div className="overflow-x-auto">
          <CardTable className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50 dark:bg-slate-800/60 uppercase text-[10px] tracking-wider text-slate-500 dark:text-slate-400 border-y border-slate-200 dark:border-slate-800">
              <tr>
                <th className={thCls}>Branch</th>
                <th className={thCls}>Day</th>
                <th className={`${thCls} text-right`}>Cash should be</th>
                <th className={`${thCls} text-right`}>Counted</th>
                <th className={thCls}>Difference</th>
                <th className={`${thCls} text-right`}>Given to main</th>
                <th className={thCls}>Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {books.map((b) => (
                <tr key={b.id} onClick={() => setOpenId(b.id)} title="Open day book"
                  className="cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                  <td className={`${tdCls} font-bold text-slate-900 dark:text-white`}>{b.branch?.name}</td>
                  <td className={`${tdCls} tabular-nums`}>{dayLabel(b.book_date)}</td>
                  <td className={`${tdCls} text-right tabular-nums`}>{fmt(b.expected_cash)}</td>
                  <td className={`${tdCls} text-right tabular-nums font-bold`}>{fmt(b.counted_cash)}</td>
                  <td className={tdCls}><DiffText value={b.difference} /></td>
                  <td className={`${tdCls} text-right tabular-nums`}>{fmt(b.handed_over)}</td>
                  <td className={tdCls}>
                    <StatusBadge status={b.status} />
                    {b.reason && <span className="ml-1"><Badge tone="slate">reason</Badge></span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </CardTable>
        </div>
      )}
      {openId && <DayBookModal bookId={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
};

export default DayBookSection;
