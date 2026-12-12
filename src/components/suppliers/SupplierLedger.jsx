import React, { useCallback, useEffect, useState } from 'react';
import ExcelButton from '../common/ExcelButton';
import { downloadExcel, xNum, xText } from '../../utils/excel';
import { can } from '../../utils/permissions';
import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { getCurrentUser } from '../../utils/authHelper';
import { motion, AnimatePresence } from 'framer-motion';
import { FaTimes, FaMoneyBillWave, FaTrash } from 'react-icons/fa';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { supplierAPI } from '../../features/suppliers/supplierAPI';
import { formatCurrency } from '../../utils/helpers';
import { PAYMENT_METHODS } from '../../utils/constants';
import CardTable from '../common/CardTable';

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7]';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';
const thClass = 'px-3 py-2 text-left text-xs font-bold uppercase text-slate-500 dark:text-slate-400';
const tdClass = 'px-3 py-2 text-sm text-slate-700 dark:text-slate-200';

const today = () => format(new Date(), 'yyyy-MM-dd');

/**
 * Supplier ledger: purchase bills and payments with a running balance,
 * and a form to pay the supplier (no advance allowed, backend checks it).
 */
const SupplierLedger = ({ supplier, onClose, onChanged }) => {
  const [ledger, setLedger] = useState(null);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  // Which branch's cash paid the supplier (for that branch's Day Book). Branch users always pay from their own branch.
  const { shops = [] } = useSelector((state) => state.shops || {});
  const currentUser = getCurrentUser();
  const lockedBranchId = (!currentUser.is_super_admin && currentUser.branch_id) || null;

  const [showPayment, setShowPayment] = useState(false);
  const [saving, setSaving] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    payment_date: today(),
    payment_method: 'cash',
    branch_id: '',
    reference_no: '',
    description: '',
  });

  const loadLedger = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (from) params.from = from;
      if (to) params.to = to;
      const res = await supplierAPI.getLedger(supplier.id, params);
      setLedger(res.data);
    } catch {
      // shown by interceptor
    } finally {
      setLoading(false);
    }
  }, [supplier.id, from, to]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  // Only a payment made on its own (not with a purchase) can be deleted here
  const handleDeletePayment = async (t) => {
    if (!window.confirm(`Delete this payment of ${formatCurrency(Number(t.credit))}? We will owe this amount again.`)) return;
    try {
      await supplierAPI.deletePayment(t.id);
      toast.success('Payment deleted.');
      loadLedger();
      onChanged();
    } catch {
      // shown by interceptor
    }
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await supplierAPI.makePayment({
        ...paymentForm,
        supplier_id: supplier.id,
        amount: Number(paymentForm.amount),
        branch_id: Number(lockedBranchId || paymentForm.branch_id) || null,
        description: paymentForm.description || undefined, // empty = backend default "Supplier payment"
      });
      toast.success('Payment saved.');
      setPaymentForm((f) => ({ ...f, amount: '', reference_no: '', description: '' }));
      setShowPayment(false);
      loadLedger(); // refresh this ledger
      onChanged(); // refresh the balance on the supplier list
    } catch {
      // e.g. "Advance payment to the supplier is not allowed..." — shown by interceptor
    } finally {
      setSaving(false);
    }
  };

  const summary = ledger?.summary;

  // Download the ledger (for the selected dates) as Excel
  const exportExcel = () =>
    downloadExcel(`supplier-ledger-${supplier.name.replace(/[^a-z0-9]+/gi, '-')}${from || to ? `-${from || 'start'}-to-${to || 'today'}` : ''}`, [{
      name: 'Ledger',
      columns: [
        xText('Date', (t) => t.date),
        xText('Invoice', (t) => t.invoice_number),
        xText('Detail', (t) => t.description),
        xText('Method', (t) => t.payment_method),
        xText('Reference', (t) => t.reference_no),
        xText('Branch', (t) => t.branch),
        xNum('Bill', (t) => (t.debit ? Number(t.debit) : '')),
        xNum('Paid', (t) => (t.credit ? Number(t.credit) : '')),
        xNum('Balance', (t) => Number(t.balance)),
      ],
      // First row: balance before the "from" date
      rows: [
        { __bold: true, description: from ? `Opening balance (before ${from})` : 'Opening balance', balance: ledger.opening_balance },
        ...ledger.transactions,
      ],
    }]);

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative my-auto w-full max-w-4xl bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
        >
          {/* Header */}
          <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
            <div>
              <h3 className="text-xl font-bold">Ledger: {supplier.name}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{supplier.phone}{supplier.address ? ` · ${supplier.address}` : ''}</p>
            </div>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <FaTimes />
            </button>
          </div>

          {/* Balance + action */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="card-premium">
              <p className="text-xs text-slate-400 font-bold uppercase">Payable (we owe)</p>
              <p className={`text-2xl font-black mt-1 ${summary?.current_balance > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                {formatCurrency(summary?.current_balance || 0)}
              </p>
            </div>
            <div className="flex items-center">
              {can('supplier-payments.create') && (<button
                onClick={() => setShowPayment((v) => !v)}
                disabled={!summary || summary.current_balance <= 0}
                className="btn-primary w-full flex items-center justify-center gap-2 text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FaMoneyBillWave /> Pay Supplier
              </button>)}
            </div>
          </div>

          {/* Payment form */}
          {showPayment && (
            <form onSubmit={handlePaymentSubmit} className="mt-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 grid grid-cols-2 md:grid-cols-6 gap-3 items-end">
              <div>
                <label className={labelClass}>Amount</label>
                <input type="number" required min="0.01" step="0.01" max={summary?.current_balance} value={paymentForm.amount}
                  onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Method</label>
                <select value={paymentForm.payment_method} onChange={(e) => setPaymentForm({ ...paymentForm, payment_method: e.target.value })} className={`${inputClass} cursor-pointer`}>
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>
              </div>
              {!lockedBranchId && (
                <div>
                  <label className={labelClass}>Paid from</label>
                  <select value={paymentForm.branch_id} onChange={(e) => setPaymentForm({ ...paymentForm, branch_id: e.target.value })}
                    title="Whose cash paid it (goes into that branch's Day Book)" className={`${inputClass} cursor-pointer`}>
                    <option value="">Owner (no branch)</option>
                    {shops.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className={labelClass}>Date</label>
                <input type="date" required value={paymentForm.payment_date}
                  onChange={(e) => setPaymentForm({ ...paymentForm, payment_date: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Reference</label>
                <input type="text" placeholder="Cheque / TRX no" value={paymentForm.reference_no}
                  onChange={(e) => setPaymentForm({ ...paymentForm, reference_no: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Note</label>
                <input type="text" placeholder="Optional" value={paymentForm.description}
                  onChange={(e) => setPaymentForm({ ...paymentForm, description: e.target.value })} className={inputClass} />
              </div>
              <div className="col-span-2 md:col-span-6 flex justify-end">
                <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
                  {saving ? 'Saving...' : 'Save Payment'}
                </button>
              </div>
            </form>
          )}

          {/* Date filter */}
          <div className="mt-6 flex flex-wrap items-end gap-3">
            <div className="w-[calc(50%-6px)] sm:w-auto">
              <label className={labelClass}>From</label>
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={inputClass} />
            </div>
            <div className="w-[calc(50%-6px)] sm:w-auto">
              <label className={labelClass}>To</label>
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={inputClass} />
            </div>
            {(from || to) && (
              <button onClick={() => { setFrom(''); setTo(''); }} className="text-sm font-bold text-[#9B1C1C] dark:text-red-400 hover:underline cursor-pointer pb-2">
                Clear
              </button>
            )}
            <div className="ml-auto pb-0.5">
              <ExcelButton onExport={exportExcel} count={ledger?.transactions?.length ?? 0} />
            </div>
          </div>

          {/* Statement */}
          <div className="mt-3 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-x-auto max-h-96 overflow-y-auto">
            {loading ? (
              <p className="p-6 text-center text-sm text-slate-500">Loading ledger...</p>
            ) : !ledger || (ledger.transactions.length === 0 && !from) ? (
              <p className="p-6 text-center text-sm text-slate-500">No entries for this period.</p>
            ) : (
              <CardTable className="w-full">
                <thead className="bg-slate-50 dark:bg-slate-800/60 sticky top-0">
                  <tr>
                    <th className={thClass}>Date</th>
                    <th className={thClass}>Invoice</th>
                    <th className={thClass}>Detail</th>
                    <th className={thClass}>Branch</th>
                    <th className={`${thClass} text-right`}>Bill</th>
                    <th className={`${thClass} text-right`}>Paid</th>
                    <th className={`${thClass} text-right`}>Balance</th>
                    <th className={thClass}></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {from && (
                    <tr className="bg-amber-50/50 dark:bg-amber-950/20">
                      <td className={tdClass} colSpan={6}>Opening balance (before {from})</td>
                      <td className={`${tdClass} text-right font-bold`}>{formatCurrency(ledger.opening_balance)}</td>
                      <td></td>
                    </tr>
                  )}
                  {ledger.transactions.map((t) => (
                    <tr key={t.id}>
                      <td className={tdClass}>{t.date}</td>
                      <td className={`${tdClass} font-mono text-xs`}>{t.invoice_number || '-'}</td>
                      <td className={tdClass}>
                        {t.description}
                        {t.payment_method && <span className="text-xs text-slate-400"> · {t.payment_method}</span>}
                        {t.reference_no && <span className="text-xs text-slate-400"> · {t.reference_no}</span>}
                      </td>
                      <td className={tdClass}>{t.branch || '-'}</td>
                      <td className={`${tdClass} text-right text-rose-600 dark:text-rose-400`}>{t.debit ? formatCurrency(Number(t.debit)) : ''}</td>
                      <td className={`${tdClass} text-right text-emerald-600 dark:text-emerald-400`}>{t.credit ? formatCurrency(Number(t.credit)) : ''}</td>
                      <td className={`${tdClass} text-right font-bold`}>{formatCurrency(t.balance)}</td>
                      <td className="px-2">
                        {t.type === 'credit' && !t.purchase_id && (
                          can('supplier-payments.delete') && (<button onClick={() => handleDeletePayment(t)} title="Delete this payment"
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer">
                            <FaTrash size={11} />
                          </button>)
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </CardTable>
            )}
          </div>

          {summary && (
            <div className="mt-3 flex flex-wrap justify-end gap-x-6 gap-y-1 text-sm">
              <span>Total Bills: <strong className="text-rose-600 dark:text-rose-400">{formatCurrency(summary.total_debit)}</strong></span>
              <span>Total Paid: <strong className="text-emerald-600 dark:text-emerald-400">{formatCurrency(summary.total_credit)}</strong></span>
              <span>Closing: <strong>{formatCurrency(summary.closing_balance)}</strong></span>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
};

export default SupplierLedger;
