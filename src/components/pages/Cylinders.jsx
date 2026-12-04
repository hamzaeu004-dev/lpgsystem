import React, { useEffect, useState } from 'react';
import { can } from '../../utils/permissions';
import { createPortal } from 'react-dom';
import { useSelector, useDispatch } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { FaGasPump, FaPlus, FaTimes, FaEdit, FaTrash, FaPowerOff, FaBoxes, FaWarehouse } from 'react-icons/fa';
import toast from 'react-hot-toast';
import { formatCurrency } from '../../utils/helpers';
import {
  fetchSizes,
  createSize,
  updateSize,
  deleteSize,
  fetchStock,
  saveOpeningStock,
} from '../../features/cylinders/cylinderSlice';

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7]';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';
const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';

const emptyOpeningRow = { cylinder_size_id: '', regulator_number: 22, filled_quantity: 0, empty_quantity: 0 };

// Shared modal frame
const Modal = ({ title, onClose, children }) =>
  createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 w-screen h-screen z-[9999] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative my-auto w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
            <h3 className="text-xl font-bold">{title}</h3>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <FaTimes />
            </button>
          </div>
          {children}
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );

const Cylinders = () => {
  const dispatch = useDispatch();
  const { shops } = useSelector((state) => state.shops);
  const { sizes, stocks, stockSummary, loadingSizes, loadingStock } = useSelector((state) => state.cylinders);

  const [tab, setTab] = useState('stock'); // 'stock' | 'sizes'
  const [branchFilter, setBranchFilter] = useState(''); // '' = all branches

  // Size modal
  const [sizeModalOpen, setSizeModalOpen] = useState(false);
  const [editingSize, setEditingSize] = useState(null);
  const [sizeForm, setSizeForm] = useState({ name: '', weight: '', empty_value: '', filled_value: '' });

  // Opening stock modal
  const [openingModalOpen, setOpeningModalOpen] = useState(false);
  const [openingBranch, setOpeningBranch] = useState('');
  const [openingRows, setOpeningRows] = useState([emptyOpeningRow]);

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    dispatch(fetchSizes());
  }, [dispatch]);

  // Reload stock whenever the branch filter changes
  useEffect(() => {
    dispatch(fetchStock(branchFilter));
  }, [dispatch, branchFilter]);

  const activeSizes = sizes.filter((s) => s.status);

  // ---------- Size actions ----------
  const openAddSize = () => {
    setEditingSize(null);
    setSizeForm({ name: '', weight: '', empty_value: '', filled_value: '' });
    setSizeModalOpen(true);
  };

  const openEditSize = (size) => {
    setEditingSize(size);
    setSizeForm({
      name: size.name,
      weight: size.weight,
      empty_value: Number(size.empty_value) || '',
      filled_value: Number(size.filled_value) || '',
    });
    setSizeModalOpen(true);
  };

  // Empty value fields are sent as 0
  const sizeData = () => ({
    ...sizeForm,
    empty_value: Number(sizeForm.empty_value) || 0,
    filled_value: Number(sizeForm.filled_value) || 0,
  });

  const handleSizeSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingSize) {
        await dispatch(updateSize({ id: editingSize.id, data: sizeData() })).unwrap();
        toast.success('Cylinder size updated.');
      } else {
        await dispatch(createSize(sizeData())).unwrap();
        toast.success('Cylinder size added.');
      }
      setSizeModalOpen(false);
      dispatch(fetchStock(branchFilter)); // stock value uses the size values
    } catch {
      // Error message is already shown by the axios interceptor
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSize = async (size) => {
    try {
      await dispatch(updateSize({ id: size.id, data: { status: !size.status } })).unwrap();
      toast.success(size.status ? 'Size deactivated.' : 'Size activated.');
    } catch {
      // shown by interceptor
    }
  };

  const handleDeleteSize = async (size) => {
    if (!window.confirm(`Delete cylinder size "${size.name}"?`)) return;
    try {
      await dispatch(deleteSize(size.id)).unwrap();
      toast.success('Cylinder size deleted.');
    } catch {
      // e.g. "This cylinder size is used in stock..." — shown by interceptor
    }
  };

  // ---------- Opening stock actions ----------
  const openOpeningStock = () => {
    setOpeningBranch(branchFilter || shops[0]?.id || '');
    setOpeningRows([{ ...emptyOpeningRow, cylinder_size_id: activeSizes[0]?.id || '' }]);
    setOpeningModalOpen(true);
  };

  const updateOpeningRow = (index, field, value) => {
    setOpeningRows((rows) => rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  };

  const handleOpeningSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await dispatch(
        saveOpeningStock({
          branch_id: Number(openingBranch),
          items: openingRows.map((row) => ({
            cylinder_size_id: Number(row.cylinder_size_id),
            regulator_number: Number(row.regulator_number),
            filled_quantity: Number(row.filled_quantity),
            empty_quantity: Number(row.empty_quantity),
          })),
        })
      ).unwrap();
      toast.success('Opening stock saved.');
      setOpeningModalOpen(false);
      dispatch(fetchStock(branchFilter));
    } catch {
      // shown by interceptor
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 fade-in-up">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight flex items-center space-x-3">
            <FaGasPump className="text-[#9B1C1C] dark:text-red-400" />
            <span>Assets & Stock</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">
            Filled and empty cylinders per branch, and what they are worth
          </p>
        </div>

        {tab === 'stock' ? (
          can('stock.create') && (<button onClick={openOpeningStock} className="btn-primary flex items-center space-x-2 text-sm cursor-pointer shrink-0">
            <FaPlus size={12} />
            <span>Opening Stock</span>
          </button>)
        ) : (
          can('stock.create') && (<button onClick={openAddSize} className="btn-primary flex items-center space-x-2 text-sm cursor-pointer shrink-0">
            <FaPlus size={12} />
            <span>Add Cylinder Size</span>
          </button>)
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        {[
          { key: 'stock', label: 'Stock', icon: FaWarehouse },
          { key: 'sizes', label: 'Cylinder Sizes', icon: FaBoxes },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border cursor-pointer transition-colors ${
              tab === key
                ? 'bg-[#9B1C1C] text-white border-[#9B1C1C]'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Icon /> {label}
          </button>
        ))}
      </div>

      {/* ---------- STOCK TAB ---------- */}
      {tab === 'stock' && (
        <>
          <div className="flex items-center gap-3">
            <label className={labelClass}>Branch</label>
            <select
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white cursor-pointer"
            >
              <option value="">All Branches</option>
              {shops.map((shop) => (
                <option key={shop.id} value={shop.id}>{shop.name}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card-premium">
              <p className="text-xs text-slate-400 font-bold uppercase">Total Cylinders</p>
              <p className="text-3xl font-black text-slate-900 dark:text-white mt-1">{stockSummary.total_cylinders}</p>
              <p className="text-sm font-bold text-slate-500 mt-1">Value: {formatCurrency(Number(stockSummary.total_value || 0))}</p>
            </div>
            <div className="card-premium border-l-4 border-l-emerald-500">
              <p className="text-xs text-slate-400 font-bold uppercase">Filled</p>
              <p className="text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{stockSummary.total_filled}</p>
              <p className="text-sm font-bold text-slate-500 mt-1">Value: {formatCurrency(Number(stockSummary.filled_value || 0))}</p>
            </div>
            <div className="card-premium border-l-4 border-l-rose-600">
              <p className="text-xs text-slate-400 font-bold uppercase">Empty</p>
              <p className="text-3xl font-black text-rose-600 dark:text-rose-400 mt-1">{stockSummary.total_empty}</p>
              <p className="text-sm font-bold text-slate-500 mt-1">Value: {formatCurrency(Number(stockSummary.empty_value || 0))}</p>
            </div>
          </div>
          <p className="text-xs text-slate-400 -mt-2">Values come from each size's Empty / Filled value (Cylinder Sizes tab).</p>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
            {loadingStock ? (
              <p className="p-8 text-center text-sm text-slate-500">Loading stock...</p>
            ) : stocks.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">No stock yet. Click "Opening Stock" to add the cylinders you already have.</p>
            ) : (
              <table className="w-full">
                <thead className="bg-slate-50 dark:bg-slate-800/60">
                  <tr>
                    <th className={thClass}>Branch</th>
                    <th className={thClass}>Cylinder</th>
                    <th className={thClass}>Regulator</th>
                    <th className={thClass}>Filled</th>
                    <th className={thClass}>Empty</th>
                    <th className={thClass}>Total</th>
                    <th className={`${thClass} text-right`}>Filled Value</th>
                    <th className={`${thClass} text-right`}>Empty Value</th>
                    <th className={`${thClass} text-right`}>Total Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {stocks.map((s) => (
                    <tr key={s.id}>
                      <td className={tdClass}>{s.branch}</td>
                      <td className={tdClass}>{s.cylinder_size} ({Number(s.weight)} kg)</td>
                      <td className={tdClass}>{s.regulator_number}</td>
                      <td className={`${tdClass} font-bold text-emerald-600 dark:text-emerald-400`}>{s.filled_quantity}</td>
                      <td className={`${tdClass} font-bold text-rose-600 dark:text-rose-400`}>{s.empty_quantity}</td>
                      <td className={`${tdClass} font-bold`}>{s.total_cylinders}</td>
                      <td className={`${tdClass} text-right`}>{formatCurrency(Number(s.filled_value || 0))}</td>
                      <td className={`${tdClass} text-right`}>{formatCurrency(Number(s.empty_value || 0))}</td>
                      <td className={`${tdClass} text-right font-bold`}>{formatCurrency(Number(s.total_value || 0))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* ---------- SIZES TAB ---------- */}
      {tab === 'sizes' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          {loadingSizes ? (
            <p className="p-8 text-center text-sm text-slate-500">Loading sizes...</p>
          ) : sizes.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">No cylinder sizes. Click "Add Cylinder Size".</p>
          ) : (
            <table className="w-full">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className={thClass}>Name</th>
                  <th className={thClass}>Gas Weight</th>
                  <th className={thClass}>Empty Value</th>
                  <th className={thClass}>Filled Value</th>
                  <th className={thClass}>Status</th>
                  <th className={`${thClass} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sizes.map((size) => (
                  <tr key={size.id}>
                    <td className={`${tdClass} font-bold`}>{size.name}</td>
                    <td className={tdClass}>{Number(size.weight)} kg</td>
                    <td className={tdClass}>{formatCurrency(Number(size.empty_value || 0))}</td>
                    <td className={tdClass}>{formatCurrency(Number(size.filled_value || 0))}</td>
                    <td className={tdClass}>
                      <span className={`badge-premium ${size.status ? 'badge-success' : 'badge-danger'}`}>
                        {size.status ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className={`${tdClass} text-right`}>
                      <div className="inline-flex gap-2">
                        {can('stock.update') && (<button
                          onClick={() => openEditSize(size)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <FaEdit /> Edit
                        </button>)}
                        {can('stock.update') && (<button
                          onClick={() => handleToggleSize(size)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-xs hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                        >
                          <FaPowerOff /> {size.status ? 'Deactivate' : 'Activate'}
                        </button>)}
                        {can('stock.delete') && (<button
                          onClick={() => handleDeleteSize(size)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <FaTrash /> Delete
                        </button>)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ---------- Add / Edit Size Modal ---------- */}
      {sizeModalOpen && (
        <Modal title={editingSize ? 'Edit Cylinder Size' : 'Add Cylinder Size'} onClose={() => setSizeModalOpen(false)}>
          <form onSubmit={handleSizeSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Name</label>
                <input type="text" required placeholder="e.g. Domestic" value={sizeForm.name}
                  onChange={(e) => setSizeForm({ ...sizeForm, name: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Gas Weight (kg)</label>
                <input type="number" required min="0.01" step="0.01" placeholder="e.g. 11.8" value={sizeForm.weight}
                  onChange={(e) => setSizeForm({ ...sizeForm, weight: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Empty cylinder value (Rs)</label>
                <input type="number" min="0" step="0.01" placeholder="e.g. 5000" value={sizeForm.empty_value}
                  onChange={(e) => setSizeForm({ ...sizeForm, empty_value: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Filled cylinder value (Rs)</label>
                <input type="number" min="0" step="0.01" placeholder="e.g. 9000" value={sizeForm.filled_value}
                  onChange={(e) => setSizeForm({ ...sizeForm, filled_value: e.target.value })} className={inputClass} />
              </div>
            </div>
            <div className="pt-4 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setSizeModalOpen(false)}
                className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
                {saving ? 'Saving...' : editingSize ? 'Save Changes' : 'Add Size'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ---------- Opening Stock Modal ---------- */}
      {openingModalOpen && (
        <Modal title="Opening Stock" onClose={() => setOpeningModalOpen(false)}>
          <form onSubmit={handleOpeningSubmit} className="space-y-4">
            <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 rounded-xl p-3">
              The numbers you enter replace the current count for that branch, size and regulator.
            </p>

            <div>
              <label className={labelClass}>Branch</label>
              <select required value={openingBranch} onChange={(e) => setOpeningBranch(e.target.value)} className={`${inputClass} cursor-pointer`}>
                {shops.map((shop) => (
                  <option key={shop.id} value={shop.id}>{shop.name}</option>
                ))}
              </select>
            </div>

            {openingRows.map((row, index) => (
              <div key={index} className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-4">
                  <label className={labelClass}>Cylinder</label>
                  <select required value={row.cylinder_size_id}
                    onChange={(e) => updateOpeningRow(index, 'cylinder_size_id', e.target.value)} className={`${inputClass} cursor-pointer`}>
                    {activeSizes.map((s) => (
                      <option key={s.id} value={s.id}>{s.name} ({Number(s.weight)} kg)</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className={labelClass}>Reg.</label>
                  <select value={row.regulator_number}
                    onChange={(e) => updateOpeningRow(index, 'regulator_number', e.target.value)} className={`${inputClass} cursor-pointer`}>
                    <option value={20}>20</option>
                    <option value={22}>22</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className={labelClass}>Filled</label>
                  <input type="number" min="0" required value={row.filled_quantity}
                    onChange={(e) => updateOpeningRow(index, 'filled_quantity', e.target.value)} className={inputClass} />
                </div>
                <div className="col-span-2">
                  <label className={labelClass}>Empty</label>
                  <input type="number" min="0" required value={row.empty_quantity}
                    onChange={(e) => updateOpeningRow(index, 'empty_quantity', e.target.value)} className={inputClass} />
                </div>
                <div className="col-span-2">
                  <button type="button" disabled={openingRows.length === 1}
                    onClick={() => setOpeningRows((rows) => rows.filter((_, i) => i !== index))}
                    className="w-full py-2.5 rounded-xl border border-red-200 dark:border-red-900 text-red-600 text-sm hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
                    Remove
                  </button>
                </div>
              </div>
            ))}

            <button type="button"
              onClick={() => setOpeningRows((rows) => [...rows, { ...emptyOpeningRow, cylinder_size_id: activeSizes[0]?.id || '' }])}
              className="text-sm font-bold text-[#9B1C1C] dark:text-red-400 hover:underline cursor-pointer">
              + Add another row
            </button>

            <div className="pt-4 flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setOpeningModalOpen(false)}
                className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
                {saving ? 'Saving...' : 'Save Opening Stock'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default Cylinders;