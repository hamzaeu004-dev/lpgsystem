import React, { useEffect, useState } from 'react';
import { can } from '../../utils/permissions';
import { createPortal } from 'react-dom';
import { useSelector, useDispatch } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { FaStore, FaPlus, FaSearch, FaMapMarkerAlt, FaPhoneAlt, FaTimes, FaEdit, FaTrash, FaPowerOff } from 'react-icons/fa';
import toast from 'react-hot-toast';
import { fetchShops, createShop, updateShop, deleteShop } from '../../features/shops/shopSlice';

const emptyForm = { name: '', code: '', address: '', phone: '', is_main: false };

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7]';

const Shops = () => {
  const dispatch = useDispatch();
  const { shops, loading } = useSelector((state) => state.shops);

  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingShop, setEditingShop] = useState(null); // null = adding a new branch
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  // Load branches from the backend when the page opens
  useEffect(() => {
    dispatch(fetchShops());
  }, [dispatch]);

  const filteredShops = shops.filter((shop) => {
    const term = searchTerm.toLowerCase();
    return (
      shop.name.toLowerCase().includes(term) ||
      shop.code.toLowerCase().includes(term) ||
      (shop.address || '').toLowerCase().includes(term)
    );
  });

  const openAddModal = () => {
    setEditingShop(null);
    setForm(emptyForm);
    setIsModalOpen(true);
  };

  const openEditModal = (shop) => {
    setEditingShop(shop);
    setForm({ name: shop.name, code: shop.code, address: shop.address || '', phone: shop.phone || '', is_main: Boolean(shop.is_main) });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingShop) {
        await dispatch(updateShop({ id: editingShop.id, data: form })).unwrap();
        toast.success('Branch updated successfully!');
      } else {
        await dispatch(createShop(form)).unwrap();
        toast.success(`Branch "${form.name}" created successfully!`);
      }
      setIsModalOpen(false);
      // Making this branch main un-marks the old one on the server, so reload the list
      if (form.is_main) dispatch(fetchShops());
    } catch {
      // Error message is already shown by the axios interceptor
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (shop) => {
    try {
      await dispatch(updateShop({ id: shop.id, data: { status: !shop.status } })).unwrap();
      toast.success(shop.status ? 'Branch deactivated.' : 'Branch activated.');
    } catch {
      // shown by interceptor
    }
  };

  const handleDelete = async (shop) => {
    if (!window.confirm(`Delete branch "${shop.name}"? This cannot be undone.`)) return;
    try {
      await dispatch(deleteShop(shop.id)).unwrap();
      toast.success('Branch deleted.');
    } catch {
      // e.g. "This branch has stock or purchases..." — shown by interceptor
    }
  };

  return (
    <div className="space-y-6 fade-in-up">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">Branches</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">Manage LPG branches and see each branch's cylinder stock</p>
        </div>

        <div className="page-actions">
          <div className="relative">
            <FaSearch className="absolute left-3.5 top-3 text-slate-400 dark:text-slate-500" size={14} />
            <input
              type="text"
              placeholder="Search by name, code or address..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7] w-full sm:w-64 transition-all"
            />
          </div>

          {can('branches.create') && (<button onClick={openAddModal} className="btn-primary flex items-center space-x-2 text-sm shadow-md shadow-[#A5D6A7]/25 cursor-pointer">
            <FaPlus size={12} />
            <span>Add New Branch</span>
          </button>)}
        </div>
      </div>

      {/* Branch cards */}
      {loading ? (
        <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">Loading branches...</div>
      ) : filteredShops.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredShops.map((shop) => (
            <div key={shop.id} className="card-premium flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 rounded-2xl bg-[#9B1C1C] flex items-center justify-center text-white font-black text-lg shadow-lg shadow-[#9B1C1C]/20 shrink-0">
                      <FaStore />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-white text-lg">{shop.name}</h3>
                      <span className="font-mono text-xs text-[#9B1C1C] dark:text-red-400 font-extrabold">{shop.code.toUpperCase()}</span>
                      {shop.is_main && (
                        <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300" title="Branch day books are sent here">
                          Main branch
                        </span>
                      )}
                    </div>
                  </div>
                  <span className={`badge-premium ${shop.status ? 'badge-success' : 'badge-danger'}`}>
                    {shop.status ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300 border-t border-b border-slate-100 dark:border-slate-800 py-3">
                  <div className="flex items-center space-x-2">
                    <FaMapMarkerAlt className="text-rose-500 shrink-0" />
                    <span className="truncate">{shop.address || 'No address'}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <FaPhoneAlt className="text-emerald-500 shrink-0" />
                    <span>{shop.phone || 'No phone'}</span>
                  </div>
                </div>

                {/* Stock from /api/stocks */}
                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 bg-slate-50 dark:bg-slate-800/80 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                    <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">Total</p>
                    <p className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">{shop.totalCylinders}</p>
                  </div>
                  <div className="p-2 bg-emerald-50 dark:bg-emerald-950/60 rounded-xl border border-emerald-200/60 dark:border-emerald-800/60">
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Filled</p>
                    <p className="text-base font-extrabold text-emerald-700 dark:text-emerald-300 mt-0.5">{shop.filled}</p>
                  </div>
                  <div className="p-2 bg-red-50 dark:bg-red-950/40 rounded-xl border border-red-200/60 dark:border-red-900/40">
                    <p className="text-xs text-rose-600 dark:text-rose-400 font-bold">Empty</p>
                    <p className="text-base font-extrabold text-rose-600 dark:text-rose-400 mt-0.5">{shop.empty}</p>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 text-xs">
                {can('branches.update') && (<button
                  onClick={() => openEditModal(shop)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                >
                  <FaEdit /> Edit
                </button>)}
                {can('branches.update') && (<button
                  onClick={() => handleToggleStatus(shop)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer transition-colors"
                >
                  <FaPowerOff /> {shop.status ? 'Deactivate' : 'Activate'}
                </button>)}
                {can('branches.delete') && (<button
                  onClick={() => handleDelete(shop)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer transition-colors"
                >
                  <FaTrash /> Delete
                </button>)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
          <div className="w-16 h-16 rounded-2xl bg-red-50 dark:bg-red-950/40 text-[#9B1C1C] dark:text-red-400 flex items-center justify-center text-2xl font-black mx-auto mb-3">
            <FaStore />
          </div>
          <h3 className="text-lg font-black text-slate-900 dark:text-white">No Branches Found</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">Click "+ Add New Branch" to create your first branch.</p>
        </div>
      )}

      {/* Add / Edit Modal */}
      {isModalOpen && createPortal(
        <AnimatePresence>
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative my-auto w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
                <h3 className="text-xl font-bold flex items-center space-x-2">
                  <FaStore className="text-[#0f2912] dark:text-[#A5D6A7]" />
                  <span>{editingShop ? 'Edit Branch' : 'Add New Branch'}</span>
                </h3>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <FaTimes />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-2">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase">Branch Name</label>
                    <input type="text" required placeholder="e.g. Main Branch" value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase">Code</label>
                    <input type="text" required maxLength={10} placeholder="e.g. MB" value={form.code}
                      onChange={(e) => setForm({ ...form, code: e.target.value })} className={inputClass} />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase">Address</label>
                  <input type="text" placeholder="e.g. Chowk Bazar, Lahore" value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputClass} />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase">Phone Number</label>
                  <input type="text" placeholder="03001234567" value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputClass} />
                </div>

                <label className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={form.is_main} disabled={Boolean(editingShop?.is_main)}
                    onChange={(e) => setForm({ ...form, is_main: e.target.checked })} className="mt-1 cursor-pointer" />
                  <span>
                    <span className="font-bold">Main branch (head office)</span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      {editingShop?.is_main
                        ? 'This is the main branch. To change it, edit another branch and make that one main.'
                        : 'Other branches send their day book here. Only one branch can be main.'}
                    </span>
                  </span>
                </label>

                <div className="pt-4 form-actions flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                  <button type="button" onClick={() => setIsModalOpen(false)}
                    className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
                    {saving ? 'Saving...' : editingShop ? 'Save Changes' : 'Create Branch'}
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

export default Shops;