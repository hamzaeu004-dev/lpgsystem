import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSelector, useDispatch } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { fetchCustomers, createCustomer, updateCustomer, deleteCustomer } from '../../features/customers/customerSlice';
import { formatCurrency } from '../../utils/helpers';
import CustomerKhata from '../customers/CustomerKhata';
import {
  FaUserPlus, FaSearch, FaTimes, FaEdit, FaTrash, FaPowerOff,
  FaSort, FaSortUp, FaSortDown, FaChevronLeft, FaChevronRight,
} from 'react-icons/fa';

const PAGE_SIZE = 20;

const emptyForm = { name: '', type: 'domestic', phone: '', email: '', address: '' };

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7]';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';
const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';
const iconBtnClass = 'p-2 rounded-lg border cursor-pointer transition-colors';

const typeTabs = [
  { key: '', label: 'All' },
  { key: 'domestic', label: 'Domestic (Home)' },
  { key: 'commercial', label: 'Commercial (Shop)' },
];

const Customers = () => {
  const dispatch = useDispatch();
  const { customers, loading } = useSelector((state) => state.customers);

  const [typeFilter, setTypeFilter] = useState(''); // '' = all (filtered by the backend)
  const [searchTerm, setSearchTerm] = useState('');
  const [onlyUdhaar, setOnlyUdhaar] = useState(false); // show only customers who owe money
  const [balanceSort, setBalanceSort] = useState(''); // '' (latest first) | 'desc' | 'asc'
  const [page, setPage] = useState(1);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null); // null = adding
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [khataCustomer, setKhataCustomer] = useState(null); // customer whose khata is open

  useEffect(() => {
    dispatch(fetchCustomers(typeFilter));
  }, [dispatch, typeFilter]);

  // Any filter change starts again from page 1
  useEffect(() => {
    setPage(1);
  }, [typeFilter, searchTerm, onlyUdhaar, balanceSort]);

  // Search + udhaar filter + sort (all done in the browser)
  const visibleCustomers = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    let list = customers.filter((c) => {
      if (onlyUdhaar && Number(c.balance) <= 0) return false;
      if (!term) return true;
      return (
        c.name.toLowerCase().includes(term) ||
        (c.phone || '').includes(term) ||
        (c.address || '').toLowerCase().includes(term)
      );
    });
    if (balanceSort) {
      list = [...list].sort((a, b) =>
        balanceSort === 'desc' ? Number(b.balance) - Number(a.balance) : Number(a.balance) - Number(b.balance)
      );
    }
    return list;
  }, [customers, searchTerm, onlyUdhaar, balanceSort]);

  const totalPages = Math.max(1, Math.ceil(visibleCustomers.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pageCustomers = visibleCustomers.slice(pageStart, pageStart + PAGE_SIZE);

  const totalUdhaar = customers.reduce((sum, c) => sum + Number(c.balance || 0), 0);
  const udhaarCount = customers.filter((c) => Number(c.balance) > 0).length;

  // Udhaar header click: none -> highest first -> lowest first -> none
  const toggleBalanceSort = () => {
    setBalanceSort((s) => (s === '' ? 'desc' : s === 'desc' ? 'asc' : ''));
  };
  const SortIcon = balanceSort === 'desc' ? FaSortDown : balanceSort === 'asc' ? FaSortUp : FaSort;

  const openAddModal = () => {
    setEditingCustomer(null);
    setForm(emptyForm);
    setIsModalOpen(true);
  };

  const openEditModal = (customer) => {
    setEditingCustomer(customer);
    setForm({
      name: customer.name,
      type: customer.type,
      phone: customer.phone || '',
      email: customer.email || '',
      address: customer.address || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingCustomer) {
        await dispatch(updateCustomer({ id: editingCustomer.id, data: form })).unwrap();
        toast.success('Customer updated successfully!');
      } else {
        await dispatch(createCustomer(form)).unwrap();
        toast.success(`Customer "${form.name}" added successfully!`);
      }
      setIsModalOpen(false);
    } catch {
      // Error message (e.g. phone already registered) is already shown by the axios interceptor
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (customer) => {
    try {
      await dispatch(updateCustomer({ id: customer.id, data: { status: !customer.status } })).unwrap();
      toast.success(customer.status ? 'Customer deactivated.' : 'Customer activated.');
    } catch {
      // shown by interceptor
    }
  };

  const handleDelete = async (customer) => {
    if (!window.confirm(`Delete customer "${customer.name}"? This cannot be undone.`)) return;
    try {
      await dispatch(deleteCustomer(customer.id)).unwrap();
      toast.success('Customer deleted.');
    } catch {
      // e.g. "This customer has account entries..." — shown by interceptor
    }
  };

  // Action buttons sit inside a clickable row, so stop the click from also opening the khata
  const stop = (fn) => (e) => {
    e.stopPropagation();
    fn();
  };

  const balanceClass = (balance) =>
    Number(balance) > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400';

  const typeBadge = (type) => (
    <span className={`badge-premium ${type === 'commercial' ? 'badge-warning' : 'badge-info'}`}>
      {type === 'commercial' ? 'Commercial' : 'Domestic'}
    </span>
  );

  const actionButtons = (cust) => (
    <div className="flex items-center justify-end gap-1.5">
      <button
        onClick={stop(() => openEditModal(cust))}
        title="Edit"
        className={`${iconBtnClass} border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800`}
      >
        <FaEdit size={12} />
      </button>
      <button
        onClick={stop(() => handleToggleStatus(cust))}
        title={cust.status ? 'Deactivate' : 'Activate'}
        className={`${iconBtnClass} border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40`}
      >
        <FaPowerOff size={12} />
      </button>
      <button
        onClick={stop(() => handleDelete(cust))}
        title="Delete"
        className={`${iconBtnClass} border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40`}
      >
        <FaTrash size={12} />
      </button>
    </div>
  );

  return (
    <div className="space-y-6 fade-in-up">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">Customers</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">Registered customers and how much each one owes</p>
        </div>

        <div className="flex items-center space-x-3">
          <div className="relative">
            <FaSearch className="absolute left-3.5 top-3 text-slate-400 dark:text-slate-500" size={14} />
            <input
              type="text"
              placeholder="Search by name, phone, address..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7] w-full sm:w-64 transition-all"
            />
          </div>

          <button onClick={openAddModal} className="btn-primary flex items-center space-x-2 text-sm shadow-md shadow-[#A5D6A7]/25 cursor-pointer">
            <FaUserPlus size={14} />
            <span>Add Customer</span>
          </button>
        </div>
      </div>

      {/* Filters + summary */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {typeTabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTypeFilter(t.key)}
              className={`px-4 py-2 rounded-xl text-sm font-bold border cursor-pointer transition-colors ${typeFilter === t.key
                  ? 'bg-[#9B1C1C] text-white border-[#9B1C1C]'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
            >
              {t.label}
            </button>
          ))}
          <button
            onClick={() => setOnlyUdhaar((v) => !v)}
            className={`px-4 py-2 rounded-xl text-sm font-bold border cursor-pointer transition-colors ${onlyUdhaar
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900 hover:bg-rose-50 dark:hover:bg-rose-950/40'
              }`}
          >
            Only Udhaar ({udhaarCount})
          </button>
        </div>

        <div className="flex gap-4 text-sm">
          <span className="text-slate-500 dark:text-slate-400">
            Customers: <strong className="text-slate-900 dark:text-white">{customers.length}</strong>
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            Total Udhaar: <strong className="text-rose-600 dark:text-rose-400">{formatCurrency(totalUdhaar)}</strong>
          </span>
        </div>
      </div>

      {/* Customer list */}
      {loading ? (
        <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">Loading customers...</div>
      ) : visibleCustomers.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
          <h3 className="text-lg font-black text-slate-900 dark:text-white">No Customers Found</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {customers.length ? 'Try another search or filter.' : 'Click "Add Customer" to register a customer.'}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          {/* Desktop: table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className={thClass}>Customer</th>
                  <th className={thClass}>Phone</th>
                  <th className={thClass}>Type</th>
                  <th className={thClass}>
                    <button onClick={toggleBalanceSort} className="flex items-center gap-1 uppercase cursor-pointer hover:text-slate-700 dark:hover:text-slate-200">
                      Udhaar <SortIcon size={11} />
                    </button>
                  </th>
                  <th className={thClass}>Status</th>
                  <th className={`${thClass} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {pageCustomers.map((cust) => (
                  <tr
                    key={cust.id}
                    onClick={() => setKhataCustomer(cust)}
                    title="Open khata"
                    className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className={tdClass}>
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-[#9B1C1C] flex items-center justify-center text-white font-black text-xs shrink-0">
                          {cust.name.substring(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white">{cust.name}</div>
                          {cust.address && <div className="text-xs text-slate-400 truncate max-w-[220px]">{cust.address}</div>}
                        </div>
                      </div>
                    </td>
                    <td className={tdClass}>{cust.phone}</td>
                    <td className={tdClass}>{typeBadge(cust.type)}</td>
                    <td className={`${tdClass} font-black ${balanceClass(cust.balance)}`}>{formatCurrency(Number(cust.balance || 0))}</td>
                    <td className={tdClass}>
                      <span className={`badge-premium ${cust.status ? 'badge-success' : 'badge-danger'}`}>
                        {cust.status ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className={tdClass}>{actionButtons(cust)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile: compact list */}
          <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {pageCustomers.map((cust) => (
              <div key={cust.id} onClick={() => setKhataCustomer(cust)} className="p-4 cursor-pointer active:bg-slate-50 dark:active:bg-slate-800/50">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white">
                      {cust.name} {!cust.status && <span className="text-xs text-red-500">(Inactive)</span>}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{cust.phone}</div>
                    <div className="mt-1.5">{typeBadge(cust.type)}</div>
                  </div>
                  <div className={`font-black ${balanceClass(cust.balance)}`}>{formatCurrency(Number(cust.balance || 0))}</div>
                </div>
                <div className="mt-3">{actionButtons(cust)}</div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 dark:border-slate-800 text-sm">
            <span className="text-slate-500 dark:text-slate-400">
              Showing {pageStart + 1}–{pageStart + pageCustomers.length} of {visibleCustomers.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage(currentPage - 1)}
                disabled={currentPage === 1}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <FaChevronLeft size={12} />
              </button>
              <span className="text-slate-700 dark:text-slate-200 font-semibold">
                Page {currentPage} of {totalPages}
              </span>
              <button
                onClick={() => setPage(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <FaChevronRight size={12} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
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
                <h3 className="text-xl font-bold">{editingCustomer ? 'Edit Customer' : 'Add Customer'}</h3>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <FaTimes />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className={labelClass}>Full Name</label>
                  <input type="text" required placeholder="e.g. Ali Khan" value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Phone</label>
                    <input type="text" required placeholder="03001234567" value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Type</label>
                    <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={`${inputClass} cursor-pointer`}>
                      <option value="domestic">Domestic (Home)</option>
                      <option value="commercial">Commercial (Shop)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Email (optional)</label>
                  <input type="email" placeholder="name@example.com" value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} />
                </div>

                <div>
                  <label className={labelClass}>Address (optional)</label>
                  <input type="text" placeholder="e.g. Chowk Bazar" value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputClass} />
                </div>

                <div className="pt-4 flex justify-end space-x-3 border-t border-slate-100 dark:border-slate-800">
                  <button type="button" onClick={() => setIsModalOpen(false)}
                    className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
                    {saving ? 'Saving...' : editingCustomer ? 'Save Changes' : 'Add Customer'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        </AnimatePresence>,
        document.body
      )}

      {/* Khata window */}
      {khataCustomer && (
        <CustomerKhata
          customer={khataCustomer}
          onClose={() => setKhataCustomer(null)}
          onChanged={() => dispatch(fetchCustomers(typeFilter))}
        />
      )}
    </div>
  );
};

export default Customers;
