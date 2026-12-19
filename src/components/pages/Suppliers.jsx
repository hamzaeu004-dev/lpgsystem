import React, { useEffect, useMemo, useState } from 'react';
import ExcelButton from '../common/ExcelButton';
import { downloadExcel, xNum, xText, fileDate } from '../../utils/excel';
import { can } from '../../utils/permissions';
import { createPortal } from 'react-dom';
import { useSelector, useDispatch } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { fetchSuppliers, createSupplier, updateSupplier, deleteSupplier } from '../../features/suppliers/supplierSlice';
import { formatCurrency } from '../../utils/helpers';
import SupplierLedger from '../suppliers/SupplierLedger';
import { FaPlus, FaSearch, FaTimes, FaEdit, FaTrash, FaPowerOff } from 'react-icons/fa';
import CardTable from '../common/CardTable';

const emptyForm = { name: '', phone: '', email: '', address: '', opening_balance: '' };

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7]';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';
const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';
const iconBtnClass = 'p-2 rounded-lg border cursor-pointer transition-colors';

const Suppliers = () => {
  const dispatch = useDispatch();
  const { suppliers, loading } = useSelector((state) => state.suppliers);

  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null); // null = adding
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [ledgerSupplier, setLedgerSupplier] = useState(null); // supplier whose ledger is open

  useEffect(() => {
    dispatch(fetchSuppliers());
  }, [dispatch]);

  const visibleSuppliers = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return suppliers;
    return suppliers.filter(
      (s) => s.name.toLowerCase().includes(term) || (s.phone || '').includes(term)
    );
  }, [suppliers, searchTerm]);

  const totalPayable = suppliers.reduce((sum, s) => sum + Number(s.balance || 0), 0);

  const openAddModal = () => {
    setEditingSupplier(null);
    setForm(emptyForm);
    setIsModalOpen(true);
  };

  const openEditModal = (supplier) => {
    setEditingSupplier(supplier);
    setForm({
      name: supplier.name,
      phone: supplier.phone || '',
      email: supplier.email || '',
      address: supplier.address || '',
      opening_balance: Number(supplier.opening_balance) || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const data = { ...form, opening_balance: Number(form.opening_balance) || 0 };
    try {
      if (editingSupplier) {
        await dispatch(updateSupplier({ id: editingSupplier.id, data })).unwrap();
        toast.success('Supplier updated successfully!');
      } else {
        await dispatch(createSupplier(data)).unwrap();
        toast.success(`Supplier "${form.name}" added successfully!`);
      }
      setIsModalOpen(false);
      dispatch(fetchSuppliers()); // the balance includes the credit amount
    } catch {
      // shown by interceptor
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (supplier) => {
    try {
      await dispatch(updateSupplier({ id: supplier.id, data: { status: !supplier.status } })).unwrap();
      toast.success(supplier.status ? 'Supplier deactivated.' : 'Supplier activated.');
    } catch {
      // shown by interceptor
    }
  };

  const handleDelete = async (supplier) => {
    if (!window.confirm(`Delete supplier "${supplier.name}"? This cannot be undone.`)) return;
    try {
      await dispatch(deleteSupplier(supplier.id)).unwrap();
      toast.success('Supplier deleted.');
    } catch {
      // e.g. "This supplier has purchases..." — shown by interceptor
    }
  };

  // Action buttons sit inside a clickable row, so stop the click from also opening the ledger
  const stop = (fn) => (e) => {
    e.stopPropagation();
    fn();
  };

  const balanceClass = (balance) =>
    Number(balance) > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400';

  const actionButtons = (s) => (
    <div className="flex items-center justify-end gap-1.5">
      {can('suppliers.update') && (<button
        onClick={stop(() => openEditModal(s))}
        title="Edit"
        className={`${iconBtnClass} border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800`}
      >
        <FaEdit size={12} />
      </button>)}
      {can('suppliers.update') && (<button
        onClick={stop(() => handleToggleStatus(s))}
        title={s.status ? 'Deactivate' : 'Activate'}
        className={`${iconBtnClass} border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40`}
      >
        <FaPowerOff size={12} />
      </button>)}
      {can('suppliers.delete') && (<button
        onClick={stop(() => handleDelete(s))}
        title="Delete"
        className={`${iconBtnClass} border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40`}
      >
        <FaTrash size={12} />
      </button>)}
    </div>
  );

  // Download the suppliers shown as Excel
  const exportExcel = () =>
    downloadExcel(`suppliers-${fileDate()}`, [{
      name: 'Suppliers',
      columns: [
        xText('Supplier', (s) => s.name),
        xText('Phone', (s) => s.phone),
        xText('Address', (s) => s.address),
        xNum('Payable (we owe)', (s) => Number(s.balance || 0)),
        xText('Status', (s) => (s.status ? 'Active' : 'Inactive')),
      ],
      rows: visibleSuppliers,
    }]);

  return (
    <div className="space-y-6 fade-in-up">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">Suppliers</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">Gas plants we buy from and how much we owe each one</p>
        </div>

        <div className="page-actions">
          <div className="relative">
            <FaSearch className="absolute left-3.5 top-3 text-slate-400 dark:text-slate-500" size={14} />
            <input
              type="text"
              placeholder="Search by name or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7] w-full sm:w-64 transition-all"
            />
          </div>

          {<ExcelButton onExport={exportExcel} count={visibleSuppliers.length} />}
{can('suppliers.create') && (<button onClick={openAddModal} className="btn-primary flex items-center space-x-2 text-sm shadow-md shadow-[#A5D6A7]/25 cursor-pointer">
            <FaPlus size={12} />
            <span>Add Supplier</span>
          </button>)}
        </div>
      </div>

      {/* Summary */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <span className="text-slate-500 dark:text-slate-400">
          Suppliers: <strong className="text-slate-900 dark:text-white">{suppliers.length}</strong>
        </span>
        <span className="text-slate-500 dark:text-slate-400">
          Total Payable: <strong className="text-rose-600 dark:text-rose-400">{formatCurrency(totalPayable)}</strong>
        </span>
      </div>

      {/* Supplier list */}
      {loading ? (
        <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">Loading suppliers...</div>
      ) : visibleSuppliers.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
          <h3 className="text-lg font-black text-slate-900 dark:text-white">No Suppliers Found</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {suppliers.length ? 'Try another search.' : 'Click "Add Supplier" to register a gas plant.'}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          {/* Desktop: table */}
          <div className="hidden xl:block overflow-x-auto">
            <CardTable className="w-full">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className={thClass}>Supplier</th>
                  <th className={thClass}>Phone</th>
                  <th className={thClass}>Payable</th>
                  <th className={thClass}>Status</th>
                  <th className={`${thClass} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleSuppliers.map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => setLedgerSupplier(s)}
                    title="Open ledger"
                    className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className={tdClass}>
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-[#9B1C1C] flex items-center justify-center text-white font-black text-xs shrink-0">
                          {s.name.substring(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white">{s.name}</div>
                          {s.address && <div className="text-xs text-slate-400 truncate max-w-[220px]">{s.address}</div>}
                        </div>
                      </div>
                    </td>
                    <td className={tdClass}>{s.phone}</td>
                    <td className={`${tdClass} font-black ${balanceClass(s.balance)}`}>{formatCurrency(Number(s.balance || 0))}</td>
                    <td className={tdClass}>
                      <span className={`badge-premium ${s.status ? 'badge-success' : 'badge-danger'}`}>
                        {s.status ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className={tdClass}>{actionButtons(s)}</td>
                  </tr>
                ))}
              </tbody>
            </CardTable>
          </div>

          {/* Mobile: compact list */}
          <div className="xl:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {visibleSuppliers.map((s) => (
              <div key={s.id} onClick={() => setLedgerSupplier(s)} className="p-4 cursor-pointer active:bg-slate-50 dark:active:bg-slate-800/50">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white">
                      {s.name} {!s.status && <span className="text-xs text-red-500">(Inactive)</span>}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{s.phone}</div>
                  </div>
                  <div className={`font-black ${balanceClass(s.balance)}`}>{formatCurrency(Number(s.balance || 0))}</div>
                </div>
                <div className="mt-3">{actionButtons(s)}</div>
              </div>
            ))}
          </div>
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
                <h3 className="text-xl font-bold">{editingSupplier ? 'Edit Supplier' : 'Add Supplier'}</h3>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <FaTimes />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className={labelClass}>Supplier / Plant Name</label>
                  <input type="text" required placeholder="e.g. ABC LPG Plant" value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Phone</label>
                    <input type="text" required placeholder="03001234567" value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Email (optional)</label>
                    <input type="email" placeholder="name@example.com" value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Address (optional)</label>
                  <input type="text" placeholder="e.g. Industrial Area, Sargodha" value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputClass} />
                </div>

                <div>
                  <label className={labelClass}>Opening balance (old udhaar we owe)</label>
                  <input type="number" min="0" step="0.01" placeholder="Rs 0" value={form.opening_balance}
                    onChange={(e) => setForm({ ...form, opening_balance: e.target.value })} className={inputClass} />
                </div>

                <div className="pt-4 form-actions flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                  <button type="button" onClick={() => setIsModalOpen(false)}
                    className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
                    {saving ? 'Saving...' : editingSupplier ? 'Save Changes' : 'Add Supplier'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        </AnimatePresence>,
        document.body
      )}

      {/* Ledger window */}
      {ledgerSupplier && (
        <SupplierLedger
          supplier={ledgerSupplier}
          onClose={() => setLedgerSupplier(null)}
          onChanged={() => dispatch(fetchSuppliers())}
        />
      )}
    </div>
  );
};

export default Suppliers;
