import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { FaTimes } from 'react-icons/fa';
import { productAPI } from '../../features/products/productAPI';
import CardTable from '../common/CardTable';

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7] disabled:opacity-60';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';
const thClass = 'px-3 py-2 text-left text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400';
const tdClass = 'px-3 py-2 text-sm text-slate-700 dark:text-slate-200';

const Frame = ({ title, subtitle, wide, onClose, children }) =>
  createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className={`relative my-auto w-full ${wide ? 'max-w-3xl' : 'max-w-md'} bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white`}
        >
          <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
            <div>
              <h3 className="text-xl font-bold">{title}</h3>
              {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
            </div>
            <button onClick={onClose}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              <FaTimes />
            </button>
          </div>
          {children}
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );

/**
 * Stock in / stock out of one product in one branch.
 * branches: branches the user can use (a branch user only gets their own branch).
 */
export const StockMoveForm = ({ product, branches, defaultBranchId, onClose, onSaved }) => {
  const [form, setForm] = useState({
    type: 'in',
    branch_id: defaultBranchId || branches.find((b) => b.status)?.id || '',
    quantity: '',
    movement_date: format(new Date(), 'yyyy-MM-dd'),
    note: '',
  });
  const [saving, setSaving] = useState(false);

  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  // Current stock of this product in the selected branch
  const inBranch = product.stocks.find((s) => s.branch_id === Number(form.branch_id))?.quantity || 0;
  const qty = Number(form.quantity) || 0;
  const after = form.type === 'in' ? inBranch + qty : inBranch - qty;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.type === 'out' && qty > inBranch) {
      toast.error(`Only ${inBranch} in stock in this branch.`);
      return;
    }
    setSaving(true);
    try {
      await productAPI.moveStock(product.id, {
        ...form,
        branch_id: Number(form.branch_id),
        quantity: qty,
        note: form.note.trim() || null,
      });
      toast.success(form.type === 'in' ? 'Stock added.' : 'Stock removed.');
      onSaved();
    } catch {
      // Shown by interceptor
    } finally {
      setSaving(false);
    }
  };

  return (
    <Frame title="Update Stock" subtitle={product.name} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Stock in or out */}
        <div className="grid grid-cols-2 gap-2">
          {[
            { key: 'in', label: 'Stock In', active: 'bg-emerald-600 border-emerald-600 text-white' },
            { key: 'out', label: 'Stock Out', active: 'bg-rose-600 border-rose-600 text-white' },
          ].map((t) => (
            <button key={t.key} type="button" onClick={() => setField('type', t.key)}
              className={`py-2.5 rounded-xl border text-sm font-bold cursor-pointer ${form.type === t.key
                ? t.active
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Branch</label>
            <select required value={form.branch_id} disabled={branches.length <= 1}
              onChange={(e) => setField('branch_id', e.target.value)} className={`${inputClass} cursor-pointer`}>
              <option value="">Select branch</option>
              {branches.filter((b) => b.status || b.id === Number(form.branch_id)).map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Date</label>
            <input type="date" required max={format(new Date(), 'yyyy-MM-dd')} value={form.movement_date}
              onChange={(e) => setField('movement_date', e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Quantity</label>
            <input type="number" required min="1" step="1" autoFocus placeholder="0" value={form.quantity}
              onChange={(e) => setField('quantity', e.target.value)} className={inputClass} />
          </div>
          <div className="text-sm pt-6">
            <div>In branch now: <strong>{inBranch}</strong></div>
            <div>After save: <strong className={after < 0 ? 'text-rose-600' : ''}>{after}</strong></div>
          </div>
        </div>

        <div>
          <label className={labelClass}>Note (optional)</label>
          <input type="text" maxLength={255} placeholder={form.type === 'in' ? 'e.g. Bought from market' : 'e.g. Damaged'}
            value={form.note} onChange={(e) => setField('note', e.target.value)} className={inputClass} />
        </div>

        <div className="pt-4 form-actions flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose}
            className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
            {saving ? 'Saving...' : form.type === 'in' ? 'Add Stock' : 'Remove Stock'}
          </button>
        </div>
      </form>
    </Frame>
  );
};

/**
 * Stock history of one product (every stock in / out). Optional branch filter.
 */
export const StockHistory = ({ product, branchId, onClose }) => {
  const [movements, setMovements] = useState(null);

  useEffect(() => {
    let active = true;
    productAPI
      .stockHistory(product.id, branchId ? { branch_id: branchId } : undefined)
      .then((res) => active && setMovements(res.data.movements))
      .catch(() => active && setMovements([]));
    return () => {
      active = false;
    };
  }, [product.id, branchId]);

  return (
    <Frame title="Stock History" subtitle={product.name} wide onClose={onClose}>
      {movements === null ? (
        <p className="p-6 text-center text-sm text-slate-500">Loading history...</p>
      ) : movements.length === 0 ? (
        <p className="p-6 text-center text-sm text-slate-500">No stock entries yet.</p>
      ) : (
        <div className="max-h-[60vh] overflow-auto border border-slate-200 dark:border-slate-800 rounded-2xl">
          <CardTable className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-800/60 sticky top-0">
              <tr>
                <th className={thClass}>Date</th>
                <th className={thClass}>Branch</th>
                <th className={thClass}>Type</th>
                <th className={`${thClass} text-right`}>Qty</th>
                <th className={`${thClass} text-right`}>Balance</th>
                <th className={thClass}>Note</th>
                <th className={thClass}>By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className={`${tdClass} whitespace-nowrap`}>{m.movement_date}</td>
                  <td className={tdClass}>{m.branch?.name}</td>
                  <td className={tdClass}>
                    <span className={`badge-premium ${m.type === 'in' ? 'badge-success' : 'badge-danger'}`}>
                      {m.type === 'in' ? 'Stock In' : 'Stock Out'}
                    </span>
                  </td>
                  <td className={`${tdClass} text-right font-bold ${m.type === 'in' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {m.type === 'in' ? '+' : '-'}{m.quantity}
                  </td>
                  <td className={`${tdClass} text-right`}>{m.balance_after}</td>
                  <td className={`${tdClass} text-slate-500`}>{m.note || '-'}</td>
                  <td className={`${tdClass} text-slate-500`}>{m.user?.name || '-'}</td>
                </tr>
              ))}
            </tbody>
          </CardTable>
        </div>
      )}
    </Frame>
  );
};
