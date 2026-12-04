import React, { useEffect, useMemo, useState } from 'react';
import { can } from '../../utils/permissions';
import { createPortal } from 'react-dom';
import { useSelector, useDispatch } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { fetchCustomers, createCustomer, updateCustomer, deleteCustomer } from '../../features/customers/customerSlice';
import { formatCurrency, cylinderList } from '../../utils/helpers';
import CustomerKhata from '../customers/CustomerKhata';
import {
  FaUserPlus, FaSearch, FaTimes, FaEdit, FaTrash, FaPowerOff,
  FaSort, FaSortUp, FaSortDown, FaChevronLeft, FaChevronRight,
} from 'react-icons/fa';

const PAGE_SIZE = 20;

const emptyForm = {
  name: '', type: 'domestic', phone: '', email: '', address: '', notes: '',
  cylinder_ownership: 'own', issued_cylinders: '', security_deposit: '',
};

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7]';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';
const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';
const iconBtnClass = 'p-2 rounded-lg border cursor-pointer transition-colors';

// Cylinders a customer took in the selected month, for home, shop or both
const cylinderCount = (c, cylFor) =>
  cylFor === 'home' ? Number(c.cylinders_home || 0)
    : cylFor === 'shop' ? Number(c.cylinders_shop || 0)
      : Number(c.cylinders_home || 0) + Number(c.cylinders_shop || 0);

// Customer keeps our cylinders: issued to them, or filled ones taken and empties not returned yet
const usesOurCylinders = (c) => c.cylinder_ownership === 'ours' || Number(c.our_cylinders || 0) > 0;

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
  const [month, setMonth] = useState(format(new Date(), 'yyyy-MM')); // month for the cylinder counts
  const [cylFor, setCylFor] = useState('all'); // 'all' | 'home' | 'shop'
  const [cylSort, setCylSort] = useState(''); // '' | 'desc' | 'asc'
  const [onlyBuyers, setOnlyBuyers] = useState(false); // only customers who took cylinders that month
  const [ownerFilter, setOwnerFilter] = useState('all'); // 'all' | 'own' | 'ours'
  const [page, setPage] = useState(1);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null); // null = adding
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [khataCustomer, setKhataCustomer] = useState(null); // customer whose ledger is open

  // Type and month are filtered by the backend
  useEffect(() => {
    dispatch(fetchCustomers({ type: typeFilter, month }));
  }, [dispatch, typeFilter, month]);

  // Any filter change starts again from page 1
  useEffect(() => {
    setPage(1);
  }, [typeFilter, searchTerm, onlyUdhaar, balanceSort, month, cylFor, cylSort, onlyBuyers, ownerFilter]);

  // Search + balance / buyers filter + sort (all done in the browser)
  const visibleCustomers = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    let list = customers.filter((c) => {
      if (onlyUdhaar && Number(c.balance) <= 0) return false;
      if (onlyBuyers && cylinderCount(c, cylFor) === 0) return false;
      if (ownerFilter === 'ours' && !usesOurCylinders(c)) return false;
      if (ownerFilter === 'own' && usesOurCylinders(c)) return false;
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
    } else if (cylSort) {
      list = [...list].sort((a, b) =>
        cylSort === 'desc' ? cylinderCount(b, cylFor) - cylinderCount(a, cylFor) : cylinderCount(a, cylFor) - cylinderCount(b, cylFor)
      );
    }
    return list;
  }, [customers, searchTerm, onlyUdhaar, balanceSort, onlyBuyers, cylFor, cylSort, ownerFilter]);

  const totalPages = Math.max(1, Math.ceil(visibleCustomers.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pageCustomers = visibleCustomers.slice(pageStart, pageStart + PAGE_SIZE);

  const totalUdhaar = customers.reduce((sum, c) => sum + Number(c.balance || 0), 0);
  const udhaarCount = customers.filter((c) => Number(c.balance) > 0).length;
  const monthCylinders = customers.reduce((sum, c) => sum + cylinderCount(c, cylFor), 0);
  const ourCylindersCustomers = customers.filter(usesOurCylinders).length;
  const ownCylindersCustomers = customers.length - ourCylindersCustomers;
  const ourCylindersOut = customers.reduce((sum, c) => sum + Number(c.our_cylinders || 0), 0);
  const monthLabel = month ? format(new Date(`${month}-01T00:00:00`), 'MMM yyyy') : '';

  // Balance header click: none -> highest first -> lowest first -> none
  // Only one column is sorted at a time
  const nextSort = (s) => (s === '' ? 'desc' : s === 'desc' ? 'asc' : '');
  const toggleBalanceSort = () => {
    setCylSort('');
    setBalanceSort(nextSort);
  };
  const toggleCylSort = () => {
    setBalanceSort('');
    setCylSort(nextSort);
  };
  const sortIconFor = (s) => (s === 'desc' ? FaSortDown : s === 'asc' ? FaSortUp : FaSort);
  const SortIcon = sortIconFor(balanceSort);
  const CylSortIcon = sortIconFor(cylSort);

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
      notes: customer.notes || '',
      cylinder_ownership: customer.cylinder_ownership || 'own',
      issued_cylinders: Number(customer.issued_cylinders) || '',
      security_deposit: Number(customer.security_deposit) || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Own cylinders = nothing issued and no deposit
    const isOurs = form.cylinder_ownership === 'ours';
    const data = {
      ...form,
      issued_cylinders: isOurs ? Number(form.issued_cylinders) || 0 : 0,
      security_deposit: isOurs ? Number(form.security_deposit) || 0 : 0,
    };
    setSaving(true);
    try {
      if (editingCustomer) {
        await dispatch(updateCustomer({ id: editingCustomer.id, data })).unwrap();
        toast.success('Customer updated successfully!');
      } else {
        await dispatch(createCustomer(data)).unwrap();
        toast.success(`Customer "${form.name}" added successfully!`);
      }
      setIsModalOpen(false);
      // Reload so "Our cylinders" (issued + pending) is recalculated by the backend
      dispatch(fetchCustomers({ type: typeFilter, month }));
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

  // Action buttons sit inside a clickable row, so stop the click from also opening the ledger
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
      {can('customers.update') && (<button
        onClick={stop(() => openEditModal(cust))}
        title="Edit"
        className={`${iconBtnClass} border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800`}
      >
        <FaEdit size={12} />
      </button>)}
      {can('customers.update') && (<button
        onClick={stop(() => handleToggleStatus(cust))}
        title={cust.status ? 'Deactivate' : 'Activate'}
        className={`${iconBtnClass} border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40`}
      >
        <FaPowerOff size={12} />
      </button>)}
      {can('customers.delete') && (<button
        onClick={stop(() => handleDelete(cust))}
        title="Delete"
        className={`${iconBtnClass} border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40`}
      >
        <FaTrash size={12} />
      </button>)}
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

          {can('customers.create') && (<button onClick={openAddModal} className="btn-primary flex items-center space-x-2 text-sm shadow-md shadow-[#A5D6A7]/25 cursor-pointer">
            <FaUserPlus size={14} />
            <span>Add Customer</span>
          </button>)}
        </div>
      </div>

      {/* Filters + summary */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 flex-wrap">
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
            Balance Due ({udhaarCount})
          </button>
        </div>

        {/* Monthly cylinders filter */}
        <div className="flex flex-wrap items-center gap-2">
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} title="Month for cylinder count"
            className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none" />
          <select value={cylFor} onChange={(e) => setCylFor(e.target.value)} title="Count cylinders for"
            className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none cursor-pointer">
            <option value="all">Home + Shop</option>
            <option value="home">Home only</option>
            <option value="shop">Shop only</option>
          </select>
          <button
            onClick={() => setOnlyBuyers((v) => !v)}
            className={`px-4 py-2 rounded-xl text-sm font-bold border cursor-pointer ${onlyBuyers
                ? 'bg-[#9B1C1C] text-white border-[#9B1C1C]'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
          >
            Bought in {monthLabel}
          </button>
        </div>

        {/* Own cylinders / our cylinders */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: 'all', label: 'All cylinders' },
            { key: 'own', label: `Own cylinders (${ownCylindersCustomers})` },
            { key: 'ours', label: `Our cylinders (${ourCylindersCustomers})` },
          ].map((o) => (
            <button
              key={o.key}
              onClick={() => setOwnerFilter(o.key)}
              className={`px-4 py-2 rounded-xl text-sm font-bold border cursor-pointer ${ownerFilter === o.key
                  ? 'bg-[#9B1C1C] text-white border-[#9B1C1C]'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
            >
              {o.label}
            </button>
          ))}
        </div>

        <div className="flex gap-4 text-sm">
          <span className="text-slate-500 dark:text-slate-400">
            Customers: <strong className="text-slate-900 dark:text-white">{customers.length}</strong>
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            Total Receivable: <strong className="text-rose-600 dark:text-rose-400">{formatCurrency(totalUdhaar)}</strong>
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            Cylinders ({monthLabel}): <strong className="text-slate-900 dark:text-white">{monthCylinders}</strong>
          </span>
          <span className="text-slate-500 dark:text-slate-400" title="Issued cylinders + pending empties">
            Our cylinders out: <strong className="text-amber-600 dark:text-amber-400">{ourCylindersOut}</strong>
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
                      Balance <SortIcon size={11} />
                    </button>
                  </th>
                  <th className={thClass}>
                    <button onClick={toggleCylSort} className="flex items-center gap-1 uppercase cursor-pointer hover:text-slate-700 dark:hover:text-slate-200"
                      title="Cylinders taken in the selected month">
                      Cylinders ({monthLabel}) <CylSortIcon size={11} />
                    </button>
                  </th>
                  <th className={thClass} title="Our cylinders with the customer: issued + pending empties">Our cylinders</th>
                  <th className={thClass}>Status</th>
                  <th className={`${thClass} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {pageCustomers.map((cust) => (
                  <tr
                    key={cust.id}
                    onClick={() => setKhataCustomer(cust)}
                    title="Open ledger"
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
                      <span className="font-black text-slate-900 dark:text-white">{cylinderCount(cust, cylFor)}</span>
                      {cylFor === 'all' && cylinderCount(cust, 'all') > 0 && (
                        <span className="text-xs text-slate-400"> ({Number(cust.cylinders_home || 0)} home · {Number(cust.cylinders_shop || 0)} shop)</span>
                      )}
                    </td>
                    <td className={tdClass}>
                      {usesOurCylinders(cust) ? (
                        <>
                          <span className="font-black text-amber-600 dark:text-amber-400">{Number(cust.our_cylinders || 0)}</span>
                          <span className="text-xs text-slate-400"> ({Number(cust.issued_cylinders || 0)} issued · {Number(cust.pending_empties || 0)} pending)</span>
                          {Number(cust.security_deposit) > 0 && (
                            <div className="text-xs text-slate-400">Deposit {formatCurrency(Number(cust.security_deposit))}</div>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">Own cylinders</span>
                      )}
                      {/* From the last cylinder sale: our cylinders they took, their cylinders they gave */}
                      {cust.uses_ours?.length > 0 && (
                        <div className="text-[11px] text-slate-500 mt-0.5">Uses ours: {cylinderList(cust.uses_ours)}</div>
                      )}
                      {cust.gave_us?.length > 0 && (
                        <div className="text-[11px] text-slate-500">Gave us: {cylinderList(cust.gave_us)}</div>
                      )}
                    </td>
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
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Cylinders ({monthLabel}): <strong className="text-slate-900 dark:text-white">{cylinderCount(cust, cylFor)}</strong>
                      {' · '}{usesOurCylinders(cust) ? `Our cylinders: ${Number(cust.our_cylinders || 0)}` : 'Own cylinders'}
                    </div>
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

                {/* Whose cylinders the customer uses */}
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className={labelClass}>Cylinders</label>
                    <select value={form.cylinder_ownership} onChange={(e) => setForm({ ...form, cylinder_ownership: e.target.value })}
                      className={`${inputClass} cursor-pointer`}>
                      <option value="own">Own cylinders</option>
                      <option value="ours">Our cylinders</option>
                    </select>
                  </div>
                  {form.cylinder_ownership === 'ours' && (
                    <>
                      <div>
                        <label className={labelClass}>Issued cylinders</label>
                        <input type="number" min="0" placeholder="e.g. 2" value={form.issued_cylinders}
                          onChange={(e) => setForm({ ...form, issued_cylinders: e.target.value })} className={inputClass}
                          title="How many of our cylinders the customer keeps" />
                      </div>
                      <div>
                        <label className={labelClass}>Security deposit</label>
                        <input type="number" min="0" step="0.01" placeholder="Rs" value={form.security_deposit}
                          onChange={(e) => setForm({ ...form, security_deposit: e.target.value })} className={inputClass} />
                      </div>
                    </>
                  )}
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

                <div>
                  <label className={labelClass}>Important note (optional)</label>
                  <textarea rows={2} maxLength={1000} placeholder="e.g. Pays on the 1st, deliver after 5pm, keeps 2 cylinders"
                    value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={inputClass} />
                  <p className="text-[11px] text-slate-400 mt-1">Shown in the sale form when this customer is selected.</p>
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

      {/* Ledger window */}
      {khataCustomer && (
        <CustomerKhata
          customer={khataCustomer}
          onClose={() => setKhataCustomer(null)}
          onChanged={() => dispatch(fetchCustomers({ type: typeFilter, month }))}
        />
      )}
    </div>
  );
};

export default Customers;
