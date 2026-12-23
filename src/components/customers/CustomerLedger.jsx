import React, { useCallback, useEffect, useState } from 'react';
import ExcelButton from '../common/ExcelButton';
import { downloadExcel, xNum, xText } from '../../utils/excel';
import { can } from '../../utils/permissions';
import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { FaTimes, FaMoneyBillWave, FaUndo, FaTrash, FaPrint, FaWhatsapp } from 'react-icons/fa';
import SaleReceipt from '../sales/SaleReceipt';
import SendMessageModal from '../common/SendMessageModal';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { customerAPI } from '../../features/customers/customerAPI';
import { formatCurrency } from '../../utils/helpers';
import { paymentMessage, reminderMessage } from '../../utils/messages';
import { PAYMENT_METHODS, customerTypeLabel } from '../../utils/constants';
import CardTable from '../common/CardTable';

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7]';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';
const thClass = 'px-3 py-2 text-left text-xs font-bold uppercase text-slate-500 dark:text-slate-400';
const tdClass = 'px-3 py-2 text-sm text-slate-700 dark:text-slate-200';

const today = () => format(new Date(), 'yyyy-MM-dd');

/**
 * Customer ledger: statement with running balance, pending empty cylinders,
 * receive a payment (collect dues) and take back pending empties.
 * startWithPayment: open with the payment form ready (customer came only to pay).
 */
const CustomerLedger = ({ customer, startWithPayment = false, onClose, onChanged }) => {
  const { shops } = useSelector((state) => state.shops);

  const [ledger, setLedger] = useState(null);
  const [loading, setLoading] = useState(true);
  const [receipt, setReceipt] = useState(null); // { type, id } of the bill being printed
  const [message, setMessage] = useState(null); // { title, text } of the message being sent
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const [activeForm, setActiveForm] = useState(startWithPayment ? 'payment' : null); // null | 'payment' | 'return'
  const [saving, setSaving] = useState(false);

  const [paymentForm, setPaymentForm] = useState({
    branch_id: customer.branch_id || shops[0]?.id || '', // the customer's branch
    amount: '',
    payment_date: today(),
    payment_method: 'cash',
    reference_no: '',
  });

  const [returnForm, setReturnForm] = useState({
    key: '', // "cylinderSizeId-regulator" from the pending list
    quantity: 1,
    branch_id: customer.branch_id || shops[0]?.id || '',
    return_date: today(),
  });

  const loadLedger = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (from) params.from = from;
      if (to) params.to = to;
      const res = await customerAPI.getLedger(customer.id, params);
      setLedger(res.data);
    } catch {
      // shown by interceptor
    } finally {
      setLoading(false);
    }
  }, [customer.id, from, to]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  // Empty cylinders this customer has brought back (history, can be deleted if wrong)
  const [returns, setReturns] = useState([]);
  const loadReturns = useCallback(async () => {
    try {
      const res = await customerAPI.getReturns(customer.id);
      setReturns(res.data.returns);
    } catch {
      // shown by interceptor
    }
  }, [customer.id]);

  useEffect(() => {
    loadReturns();
  }, [loadReturns]);

  const handleDeletePayment = async (t) => {
    if (!window.confirm(`Delete this payment of ${formatCurrency(Number(t.credit))}? The customer will owe this amount again.`)) return;
    try {
      await customerAPI.deletePayment(t.id);
      toast.success('Payment deleted.');
      loadLedger();
      onChanged();
    } catch {
      // shown by interceptor
    }
  };

  const handleDeleteReturn = async (r) => {
    if (!window.confirm(`Delete this return of ${r.quantity} empty cylinder(s)? They will be pending on the customer again.`)) return;
    try {
      await customerAPI.deleteReturn(r.id);
      toast.success('Return deleted.');
      loadLedger();
      loadReturns();
    } catch {
      // e.g. those empties were already sent to the plant — shown by interceptor
    }
  };

  const pending = ledger?.pending_cylinders || [];

  const openReturnForm = () => {
    const first = pending[0];
    setReturnForm((f) => ({ ...f, key: first ? `${first.cylinder_size_id}-${first.regulator_number}` : '', quantity: 1 }));
    setActiveForm('return');
  };

  // After a payment or return: reload the ledger here and the balance on the customer list
  const afterSave = (message) => {
    toast.success(message);
    setActiveForm(null);
    loadLedger();
    loadReturns();
    onChanged();
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await customerAPI.receivePayment({
        ...paymentForm,
        customer_id: customer.id,
        branch_id: Number(paymentForm.branch_id),
        amount: Number(paymentForm.amount),
      });
      setPaymentForm((f) => ({ ...f, amount: '', reference_no: '' }));
      if (res.offline) {
        toast.success(res.message);
        return;
      }
      afterSave('Payment received.');
      setMessage({
        title: 'Payment saved: tell the customer',
        text: paymentMessage({ customer, amount: res.data.payment.amount, date: paymentForm.payment_date, balance: res.data.customer_balance }),
      });
    } catch {
      // e.g. "Customer advance is not allowed..." — shown by interceptor
    } finally {
      setSaving(false);
    }
  };

  const handleReturnSubmit = async (e) => {
    e.preventDefault();
    const [cylinderSizeId, regulator] = returnForm.key.split('-').map(Number);
    setSaving(true);
    try {
      await customerAPI.returnCylinders({
        customer_id: customer.id,
        branch_id: Number(returnForm.branch_id),
        cylinder_size_id: cylinderSizeId,
        regulator_number: regulator,
        quantity: Number(returnForm.quantity),
        return_date: returnForm.return_date,
      });
      afterSave('Empty cylinders received.');
    } catch {
      // shown by interceptor
    } finally {
      setSaving(false);
    }
  };

  const summary = ledger?.summary;

  // Download the ledger (for the selected dates) and empty cylinder returns as Excel
  const exportExcel = () =>
    downloadExcel(`ledger-${customer.name.replace(/[^a-z0-9]+/gi, '-')}${from || to ? `-${from || 'start'}-to-${to || 'today'}` : ''}`, [{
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
    }, {
      name: 'Empty returns',
      columns: [
        xText('Date', (r) => r.return_date),
        xText('Cylinder', (r) => `${r.cylinder_size?.name} (${Number(r.cylinder_size?.weight)} kg)`),
        xText('Regulator', (r) => r.regulator_number),
        xNum('Qty', (r) => Number(r.quantity)),
        xText('Branch', (r) => r.branch?.name),
      ],
      rows: returns,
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
              <h3 className="text-xl font-bold">Ledger: {customer.name}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{customer.phone} · {customerTypeLabel(customer.type)}</p>
            </div>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <FaTimes />
            </button>
          </div>

          {/* Balance + pending + actions */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="card-premium">
              <p className="text-xs text-slate-400 font-bold uppercase">Current Balance</p>
              <p className={`text-2xl font-black mt-1 ${summary?.current_balance > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                {formatCurrency(summary?.current_balance || 0)}
              </p>
              {(summary?.current_balance > 0 || pending.length > 0) && (
                <button
                  onClick={() => setMessage({
                    title: 'Send Reminder',
                    text: reminderMessage({
                      customer,
                      balance: summary.current_balance,
                      pendingEmpties: pending.reduce((sum, p) => sum + Number(p.pending), 0),
                    }),
                  })}
                  className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  <FaWhatsapp /> Send reminder
                </button>
              )}
            </div>
            <div className="card-premium">
              <p className="text-xs text-slate-400 font-bold uppercase">Pending Empty Cylinders</p>
              {pending.length === 0 ? (
                <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-2">None</p>
              ) : (
                <ul className="mt-1 text-sm space-y-0.5">
                  {pending.map((p) => (
                    <li key={`${p.cylinder_size_id}-${p.regulator_number}`}>
                      <strong>{p.pending}</strong> × {p.cylinder_size} ({Number(p.weight)} kg) reg {p.regulator_number}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex flex-col gap-2 justify-center">
              {can('customer-payments.create') && (<button
                onClick={() => setActiveForm(activeForm === 'payment' ? null : 'payment')}
                disabled={!summary || summary.current_balance <= 0}
                className="btn-primary flex items-center justify-center gap-2 text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FaMoneyBillWave /> Receive Payment
              </button>)}
              {can('customer-payments.create') && (<button
                onClick={() => (activeForm === 'return' ? setActiveForm(null) : openReturnForm())}
                disabled={pending.length === 0}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <FaUndo /> Return Empty Cylinders
              </button>)}
            </div>
          </div>

          {/* Receive payment form */}
          {activeForm === 'payment' && (
            <form onSubmit={handlePaymentSubmit} className="mt-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
              <div>
                <label className={labelClass}>Amount</label>
                <input type="number" required autoFocus min="0.01" step="0.01" max={summary?.current_balance} value={paymentForm.amount}
                  onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })} placeholder="Enter amount"
                  className={`${inputClass} !border-emerald-500 font-bold`} />
              </div>
              <div>
                <label className={labelClass}>Method</label>
                <select value={paymentForm.payment_method} onChange={(e) => setPaymentForm({ ...paymentForm, payment_method: e.target.value })} className={`${inputClass} cursor-pointer`}>
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Branch</label>
                <select required disabled={Boolean(customer.branch_id)} value={paymentForm.branch_id} onChange={(e) => setPaymentForm({ ...paymentForm, branch_id: e.target.value })} className={`${inputClass} cursor-pointer`}>
                  {shops.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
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
              <div className="col-span-2 md:col-span-5 flex justify-end">
                <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
                  {saving ? 'Saving...' : 'Save Payment'}
                </button>
              </div>
            </form>
          )}

          {/* Return empty cylinders form */}
          {activeForm === 'return' && (
            <form onSubmit={handleReturnSubmit} className="mt-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 grid grid-cols-2 md:grid-cols-4 gap-3 items-end">
              <div>
                <label className={labelClass}>Cylinder</label>
                <select required value={returnForm.key} onChange={(e) => setReturnForm({ ...returnForm, key: e.target.value, quantity: 1 })} className={`${inputClass} cursor-pointer`}>
                  {pending.map((p) => (
                    <option key={`${p.cylinder_size_id}-${p.regulator_number}`} value={`${p.cylinder_size_id}-${p.regulator_number}`}>
                      {p.cylinder_size} reg {p.regulator_number} (pending {p.pending})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Quantity</label>
                <input type="number" required min="1" value={returnForm.quantity}
                  onChange={(e) => setReturnForm({ ...returnForm, quantity: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Received at Branch</label>
                <select required disabled={Boolean(customer.branch_id)} value={returnForm.branch_id} onChange={(e) => setReturnForm({ ...returnForm, branch_id: e.target.value })} className={`${inputClass} cursor-pointer`}>
                  {shops.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Date</label>
                <input type="date" required value={returnForm.return_date}
                  onChange={(e) => setReturnForm({ ...returnForm, return_date: e.target.value })} className={inputClass} />
              </div>
              <div className="col-span-2 md:col-span-4 flex justify-end">
                <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
                  {saving ? 'Saving...' : 'Save Return'}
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
            ) : !ledger || ledger.transactions.length === 0 ? (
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
                      </td>
                      <td className={tdClass}>{t.branch || '-'}</td>
                      <td className={`${tdClass} text-right text-rose-600 dark:text-rose-400`}>{t.debit ? formatCurrency(Number(t.debit)) : ''}</td>
                      <td className={`${tdClass} text-right text-emerald-600 dark:text-emerald-400`}>{t.credit ? formatCurrency(Number(t.credit)) : ''}</td>
                      <td className={`${tdClass} text-right font-bold`}>{formatCurrency(t.balance)}</td>
                      <td className="px-2">
                        {/* A sale bill can be printed from here */}
                        {t.type === 'debit' && t.bill_type && (
                          <button onClick={() => setReceipt({ type: t.bill_type, id: t.bill_id })} title="Print bill"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                            <FaPrint size={12} />
                          </button>
                        )}
                        {/* Only a payment received on its own (not with a sale) can be deleted here */}
                        {t.type === 'credit' && !t.bill_type && (
                          can('customer-payments.delete') && (<button onClick={() => handleDeletePayment(t)} title="Delete this payment"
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

          {/* Empty cylinder returns history */}
          {returns.length > 0 && (
            <div className="mt-6">
              <p className={`${labelClass} mb-2`}>Empty cylinders returned</p>
              <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-x-auto max-h-56 overflow-y-auto">
                <CardTable className="w-full">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 sticky top-0">
                    <tr>
                      <th className={thClass}>Date</th>
                      <th className={thClass}>Cylinder</th>
                      <th className={thClass}>Reg</th>
                      <th className={`${thClass} text-right`}>Qty</th>
                      <th className={thClass}>Branch</th>
                      <th className={thClass}></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {returns.map((r) => (
                      <tr key={r.id}>
                        <td className={tdClass}>{r.return_date}</td>
                        <td className={tdClass}>{r.cylinder_size?.name} ({Number(r.cylinder_size?.weight)} kg)</td>
                        <td className={tdClass}>{r.regulator_number}</td>
                        <td className={`${tdClass} text-right font-bold`}>{r.quantity}</td>
                        <td className={tdClass}>{r.branch?.name}</td>
                        <td className="px-2">
                          {can('customer-payments.delete') && (<button onClick={() => handleDeleteReturn(r)} title="Delete this return"
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer">
                            <FaTrash size={11} />
                          </button>)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </CardTable>
              </div>
            </div>
          )}
        </motion.div>
        {message && <SendMessageModal customer={customer} title={message.title} text={message.text} onClose={() => setMessage(null)} />}
        {receipt && <SaleReceipt type={receipt.type} saleId={receipt.id} onClose={() => setReceipt(null)} />}
      </div>
    </AnimatePresence>,
    document.body
  );
};

export default CustomerLedger;