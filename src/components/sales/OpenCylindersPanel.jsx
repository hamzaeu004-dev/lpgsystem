import React, { useCallback, useEffect, useState } from 'react';
import { can, canAny } from '../../utils/permissions';
import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { FaPlus, FaTimes, FaFireAlt } from 'react-icons/fa';
import { openCylinderAPI } from '../../features/openCylinders/openCylinderAPI';
import { REGULATORS } from '../../utils/constants';

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7]';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';

const kg = (v) => `${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 3 })} kg`;

/**
 * Shop cylinders opened for loose gas. Every parchun sale takes its kg from these (oldest first);
 * a finished cylinder goes back to stock as empty by itself.
 * reloadKey: change it to reload (e.g. after a parchun sale is saved or deleted).
 */
const OpenCylindersPanel = ({ branchId, reloadKey, onChanged }) => {
  const { shops } = useSelector((state) => state.shops);
  const { sizes } = useSelector((state) => state.cylinders);
  const parchunSizes = sizes.filter((s) => s.status && s.for_parchun); // only commercial is opened

  const [cylinders, setCylinders] = useState([]);
  const [available, setAvailable] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({});

  const load = useCallback(async () => {
    try {
      const res = await openCylinderAPI.getAll(branchId ? { branch_id: branchId } : {});
      setCylinders(res.data.cylinders);
      setAvailable(Math.max(Number(res.data.available_kg) || 0, 0));
    } catch {
      // shown by interceptor
    }
  }, [branchId]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const openModal = () => {
    setForm({
      branch_id: branchId || shops.find((s) => s.status)?.id || '',
      cylinder_size_id: parchunSizes[0]?.id || '',
      regulator_number: 20,
      opened_on: format(new Date(), 'yyyy-MM-dd'),
    });
    setModalOpen(true);
  };

  const afterChange = (message) => {
    toast.success(message);
    load();
    if (onChanged) onChanged();
  };

  const handleOpen = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await openCylinderAPI.open({
        branch_id: Number(form.branch_id),
        cylinder_size_id: Number(form.cylinder_size_id),
        regulator_number: Number(form.regulator_number),
        opened_on: form.opened_on,
      });
      setModalOpen(false);
      afterChange('Cylinder opened. 1 filled cylinder taken from stock.');
    } catch {
      // e.g. "Not enough filled cylinders in this branch" — shown by interceptor
    } finally {
      setSaving(false);
    }
  };

  const handleMarkEmpty = async (c) => {
    if (!window.confirm(`Mark this cylinder empty? ${kg(c.remaining_kg)} left will not be sold. It goes to empty stock.`)) return;
    try {
      await openCylinderAPI.markEmpty(c.id);
      afterChange('Cylinder marked empty.');
    } catch {
      // shown by interceptor
    }
  };

  const handleRemove = async (c) => {
    if (!window.confirm('Remove this cylinder? It was opened by mistake and goes back to filled stock.')) return;
    try {
      await openCylinderAPI.delete(c.id);
      afterChange('Cylinder returned to filled stock.');
    } catch {
      // shown by interceptor
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-black text-slate-900 dark:text-white flex items-center gap-2">
            <FaFireAlt className="text-[#9B1C1C]" /> Open cylinders for loose gas
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Gas left to sell: <strong className="text-slate-900 dark:text-white">{kg(available)}</strong>
            {' '}· every parchun sale takes from the oldest open cylinder; an empty one goes to empty stock by itself
          </p>
        </div>
        {canAny('stock.create', 'gas-sales.create') && (<button onClick={openModal} className="btn-primary flex items-center gap-2 text-sm cursor-pointer">
          <FaPlus size={11} /> Open cylinder
        </button>)}
      </div>

      {cylinders.length === 0 ? (
        <p className="mt-4 text-sm text-amber-600 dark:text-amber-400">
          No open cylinder{branchId ? ' in this branch' : ''}. Open one before selling loose gas.
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {cylinders.map((c) => {
            const left = Math.max(Number(c.remaining_kg), 0); // never show minus
            const percent = Number(c.total_kg) ? (left / Number(c.total_kg)) * 100 : 0;
            return (
              <div key={c.id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-slate-900 dark:text-white">
                      {c.cylinder_size?.name} ({Number(c.cylinder_size?.weight)} kg) · reg {c.regulator_number}
                    </p>
                    <p className="text-[11px] text-slate-500">{c.branch?.name} · opened {c.opened_on}</p>
                  </div>
                  <span className="text-sm font-black text-slate-900 dark:text-white whitespace-nowrap">{kg(left)}</span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className={`h-2 rounded-full ${percent < 15 ? 'bg-rose-500' : 'bg-emerald-500'}`} style={{ width: `${percent}%` }} />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    Sold {kg(Math.min(Number(c.sold_kg), Number(c.total_kg)))} of {kg(c.total_kg)}
                    {Number(c.loss_kg) > 0 && <span className="text-slate-400"> · {kg(c.loss_kg)} loss</span>}
                  </span>
                  <span className="flex gap-3">
                    {c.allocations_count === 0 && (
                      can('stock.delete') && (<button onClick={() => handleRemove(c)} className="font-bold text-slate-500 hover:underline cursor-pointer" title="Opened by mistake">
                        Undo
                      </button>)
                    )}
                    {canAny('stock.update', 'gas-sales.create') && (<button onClick={() => handleMarkEmpty(c)} className="font-bold text-[#9B1C1C] dark:text-red-400 hover:underline cursor-pointer">
                      Mark empty
                    </button>)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Open a cylinder */}
      {modalOpen && createPortal(
        <AnimatePresence>
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative my-auto w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
                <div>
                  <h3 className="text-xl font-bold">Open cylinder for loose gas</h3>
                  <p className="text-xs text-slate-500">1 filled cylinder leaves stock; its gas is used for parchun sales.</p>
                </div>
                <button onClick={() => setModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  <FaTimes />
                </button>
              </div>
              <form onSubmit={handleOpen} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Branch</label>
                    <select required value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })} className={`${inputClass} cursor-pointer`}>
                      <option value="">Select</option>
                      {shops.filter((s) => s.status).map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Date</label>
                    <input type="date" required value={form.opened_on} onChange={(e) => setForm({ ...form, opened_on: e.target.value })} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Cylinder</label>
                    <select required value={form.cylinder_size_id} onChange={(e) => setForm({ ...form, cylinder_size_id: e.target.value })} className={`${inputClass} cursor-pointer`}>
                      <option value="">Select weight</option>
                      {parchunSizes.map((s) => (
                        <option key={s.id} value={s.id}>{s.name} ({Number(s.weight)} kg, sell {Number(s.weight) - Number(s.parchun_loss_kg || 0)} kg)</option>
                      ))}
                    </select>
                    {parchunSizes.length === 0 && (
                      <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">No cylinder weight is marked for parchun. Mark the commercial weight in Assets &amp; Stock.</p>
                    )}
                  </div>
                  <div>
                    <label className={labelClass}>Regulator</label>
                    <select value={form.regulator_number} onChange={(e) => setForm({ ...form, regulator_number: e.target.value })} className={`${inputClass} cursor-pointer`}>
                      {REGULATORS.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </div>
                </div>
                <div className="pt-4 form-actions flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                  <button type="button" onClick={() => setModalOpen(false)}
                    className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
                    {saving ? 'Opening...' : 'Open cylinder'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
};

export default OpenCylindersPanel;
