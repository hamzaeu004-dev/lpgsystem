import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FaBook, FaCheck, FaUndo } from 'react-icons/fa';
import { format } from 'date-fns';
import { Modal, fmt, inputCls } from '../common/ui';
import { can } from '../../utils/permissions';
import { dayBookAPI, notifyDayBookChanged } from '../../features/dayBook/dayBookAPI';
import { BookFigures, EntriesTable, StatusBadge, dayLabel } from './dayBookShared';

/**
 * Manager view of one sent day book: totals, entries, reason, and Approve / Send back.
 */
const DayBookModal = ({ bookId, onClose }) => {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState('');
  const [showReview, setShowReview] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    dayBookAPI.getById(bookId)
      .then((res) => active && setData(res.data))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [bookId]);

  const book = data?.book;
  const canApprove = can('day-book.approve');

  const run = async (action) => {
    setSaving(true);
    try {
      const res = action === 'approve' ? await dayBookAPI.approve(bookId, format(new Date(), 'yyyy-MM-dd')) : await dayBookAPI.review(bookId, note.trim());
      toast.success(res.message || 'Saved');
      notifyDayBookChanged();
      onClose();
    } catch {
      // Message shown by the API interceptor
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={book ? `Day Book · ${book.branch?.name}` : 'Day Book'}
      subtitle={book ? dayLabel(book.book_date) : ''}
      icon={FaBook}
      onClose={onClose}
      maxWidth="max-w-3xl"
    >
      {failed ? (
        <p className="text-sm text-rose-600">Unable to load this day book.</p>
      ) : !book ? (
        <p className="text-sm text-slate-500">Loading...</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <StatusBadge status={book.status} />
            <span>
              Sent by <strong className="text-slate-700 dark:text-slate-200">{book.sender?.name || '-'}</strong>
              {book.sent_at && ` · ${format(new Date(book.sent_at), 'dd MMM, hh:mm a')}`}
            </span>
            {book.reviewer && book.status !== 'sent' && (
              <span>· {book.status === 'approved' ? 'Approved' : 'Sent back'} by <strong className="text-slate-700 dark:text-slate-200">{book.reviewer.name}</strong></span>
            )}
          </div>

          <BookFigures book={book} />

          {(Number(book.other_in) > 0 || Number(book.other_out) > 0) && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Bank / wallet (not in the drawer): in {fmt(book.other_in)} · out {fmt(book.other_out)}
            </p>
          )}

          {book.reason && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 px-3 py-2 text-xs">
              <span className="font-bold text-amber-700 dark:text-amber-300">Branch reason: </span>{book.reason}
            </div>
          )}
          {book.review_note && book.status === 'review' && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs">
              <span className="font-bold text-rose-700 dark:text-rose-300">Review note: </span>{book.review_note}
            </div>
          )}

          {Number(book.handed_over) > 0 && book.status === 'sent' && (
            <p className="text-xs text-slate-600 dark:text-slate-300">
              On approve, <strong>{fmt(book.handed_over)}</strong> goes into the main branch Cash in.
            </p>
          )}
          {book.received_on && (
            <p className="text-xs text-emerald-700 dark:text-emerald-300">
              <strong>{fmt(book.handed_over)}</strong> counted in the main branch Cash in of {dayLabel(book.received_on)}.
            </p>
          )}

          <EntriesTable entries={data.entries} />

          {canApprove && book.status !== 'review' && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              {showReview && (
                <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={inputCls}
                  placeholder="What should the branch check or fix? e.g. Rs 500 short, count again" />
              )}
              <div className="flex flex-wrap justify-end gap-2">
                {showReview ? (
                  <>
                    <button type="button" onClick={() => setShowReview(false)}
                      className="px-4 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer">
                      Cancel
                    </button>
                    <button type="button" disabled={saving || !note.trim()} onClick={() => run('review')}
                      className="px-4 py-2.5 text-xs font-black rounded-xl bg-rose-600 text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5">
                      <FaUndo /> Send back for review
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => setShowReview(true)}
                      className="px-4 py-2.5 text-xs font-bold rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer inline-flex items-center gap-1.5">
                      <FaUndo /> Review
                    </button>
                    {book.status === 'sent' && (
                      <button type="button" disabled={saving} onClick={() => run('approve')}
                        className="px-4 py-2.5 text-xs font-black rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5">
                        <FaCheck /> Approve
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
};

export default DayBookModal;
