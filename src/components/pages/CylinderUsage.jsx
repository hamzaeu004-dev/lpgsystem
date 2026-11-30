import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSelector, useDispatch } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { fetchCylinderUsages } from '../../features/cylinderUsages/cylinderUsageSlice';
import { cylinderUsageAPI } from '../../features/cylinderUsages/cylinderUsageAPI';
import { fetchSizes } from '../../features/cylinders/cylinderSlice';
import { FaPlus, FaTimes, FaTrash } from 'react-icons/fa';

const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';
const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7]';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';
const filterClass =
  'px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none';

const emptyFilters = { branch_id: '', from: '', to: '' };

/**
 * Cylinder usage: a filled shop cylinder was emptied to sell loose gas.
 * Saving it moves one cylinder from filled to empty in that branch's stock.
 * There is no edit: delete the wrong entry and add it again.
 */
const CylinderUsage = () => {
  const dispatch = useDispatch();
  const { usages, totalQuantity, loading } = useSelector((state) => state.cylinderUsages);
  const { shops } = useSelector((state) => state.shops);
  const { sizes } = useSelector((state) => state.cylinders);

  const [filters, setFilters] = useState(emptyFilters);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({});

  const params = useMemo(
    () => Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== '')),
    [filters]
  );

  useEffect(() => {
    dispatch(fetchCylinderUsages(params));
  }, [dispatch, params]);

  useEffect(() => {
    dispatch(fetchSizes());
  }, [dispatch]);

  const setFilter = (key, value) => setFilters((f) => ({ ...f, [key]: value }));

  const openModal = () => {
    setForm({
      branch_id: shops.find((s) => s.status)?.id || '',
      cylinder_size_id: '',
      regulator_number: 20,
      quantity: 1,
      usage_date: format(new Date(), 'yyyy-MM-dd'),
      description: '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await cylinderUsageAPI.create({
        branch_id: Number(form.branch_id),
        cylinder_size_id: Number(form.cylinder_size_id),
        regulator_number: Number(form.regulator_number),
        quantity: Number(form.quantity),
        usage_date: form.usage_date,
        description: form.description || null,
      });
      toast.success('Usage saved. Filled moved to empty.');
      setIsModalOpen(false);
      dispatch(fetchCylinderUsages(params));
    } catch {
      // e.g. "only 0 filled cylinder(s) in this branch" — shown by interceptor
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (u) => {
    if (!window.confirm('Delete this usage? The cylinder goes back to filled in stock.')) return;
    try {
      await cylinderUsageAPI.delete(u.id);
      toast.success('Usage deleted. Stock reversed.');
      dispatch(fetchCylinderUsages(params));
    } catch {
      // shown by interceptor
    }
  };

  return (
    <div className="space-y-6 fade-in-up">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">Cylinder Usage</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">Shop cylinders emptied for loose gas sale (filled → empty)</p>
        </div>
        <button onClick={openModal} className="btn-primary flex items-center space-x-2 text-sm shadow-md shadow-[#A5D6A7]/25 cursor-pointer">
          <FaPlus size={12} />
          <span>Add Usage</span>
        </button>
      </div>

      {/* Filters + total */}
      <div className="flex flex-wrap items-center gap-3">
        <select value={filters.branch_id} onChange={(e) => setFilter('branch_id', e.target.value)} className={`${filterClass} cursor-pointer`}>
          <option value="">All branches</option>
          {shops.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <input type="date" value={filters.from} onChange={(e) => setFilter('from', e.target.value)} className={filterClass} title="From date" />
        <input type="date" value={filters.to} onChange={(e) => setFilter('to', e.target.value)} className={filterClass} title="To date" />
        {Object.values(filters).some(Boolean) && (
          <button onClick={() => setFilters(emptyFilters)} className="text-sm font-bold text-[#9B1C1C] dark:text-red-400 hover:underline cursor-pointer">
            Clear
          </button>
        )}
        <span className="ml-auto text-sm text-slate-500 dark:text-slate-400">
          Cylinders used: <strong className="text-slate-900 dark:text-white">{totalQuantity}</strong>
        </span>
      </div>

      {/* List */}
      {loading ? (
        <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">Loading...</div>
      ) : usages.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
          <h3 className="text-lg font-black text-slate-900 dark:text-white">No Usage Recorded</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Click "Add Usage" when a shop cylinder is emptied for loose gas.</p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className={thClass}>Date</th>
                <th className={thClass}>Branch</th>
                <th className={thClass}>Cylinder</th>
                <th className={thClass}>Reg</th>
                <th className={`${thClass} text-right`}>Qty</th>
                <th className={thClass}>Note</th>
                <th className={`${thClass} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {usages.map((u) => (
                <tr key={u.id}>
                  <td className={tdClass}>{u.usage_date}</td>
                  <td className={tdClass}>{u.branch?.name}</td>
                  <td className={tdClass}>{u.cylinder_size?.name} ({Number(u.cylinder_size?.weight)} kg)</td>
                  <td className={tdClass}>{u.regulator_number}</td>
                  <td className={`${tdClass} text-right font-bold`}>{u.quantity}</td>
                  <td className={`${tdClass} text-slate-500`}>{u.description || '-'}</td>
                  <td className={tdClass}>
                    <div className="flex justify-end">
                      <button onClick={() => handleDelete(u)} title="Delete"
                        className="p-2 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer transition-colors">
                        <FaTrash size={12} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add usage modal */}
      {isModalOpen && createPortal(
        <AnimatePresence>
          <div className="fixed inset-0 w-screen h-screen z-[9999] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative my-auto w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
                <h3 className="text-xl font-bold">Add Cylinder Usage</h3>
                <button onClick={() => setIsModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer">
                  <FaTimes />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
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
                    <input type="date" required value={form.usage_date} onChange={(e) => setForm({ ...form, usage_date: e.target.value })} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Cylinder</label>
                    <select required value={form.cylinder_size_id} onChange={(e) => setForm({ ...form, cylinder_size_id: e.target.value })} className={`${inputClass} cursor-pointer`}>
                      <option value="">Select size</option>
                      {sizes.filter((s) => s.status).map((s) => (
                        <option key={s.id} value={s.id}>{s.name} ({Number(s.weight)} kg)</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={labelClass}>Reg</label>
                      <select value={form.regulator_number} onChange={(e) => setForm({ ...form, regulator_number: e.target.value })} className={`${inputClass} cursor-pointer`}>
                        <option value={20}>20</option>
                        <option value={22}>22</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelClass}>Qty</label>
                      <input type="number" required min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className={inputClass} />
                    </div>
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Note (optional)</label>
                  <input type="text" placeholder="e.g. Used for walk-in gas" value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputClass} />
                </div>

                <div className="pt-4 flex justify-end space-x-3 border-t border-slate-100 dark:border-slate-800">
                  <button type="button" onClick={() => setIsModalOpen(false)}
                    className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
                    {saving ? 'Saving...' : 'Save Usage'}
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

export default CylinderUsage;
