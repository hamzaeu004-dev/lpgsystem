import React, { useEffect, useMemo, useRef, useState } from 'react';
import ExcelButton from '../common/ExcelButton';
import { downloadExcel, xNum, xText, fileDate } from '../../utils/excel';
import { can } from '../../utils/permissions';
import { createPortal } from 'react-dom';
import { useSelector, useDispatch } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { fetchCustomers, createCustomer, updateCustomer, deleteCustomer } from '../../features/customers/customerSlice';
import { formatCurrency, cylinderList } from '../../utils/helpers';
import CustomerLedger from '../customers/CustomerLedger';
import { getCurrentUser } from '../../utils/authHelper';
import { REGULATORS, CUSTOMER_TYPES, customerTypeLabel } from '../../utils/constants';
import {
  FaUserPlus, FaSearch, FaTimes, FaEdit, FaTrash, FaPowerOff,
  FaHandHoldingUsd, FaSort, FaSortUp, FaSortDown, FaChevronLeft, FaChevronRight,
} from 'react-icons/fa';

const PAGE_SIZE = 20;

const emptyForm = {
  name: '', type: 'domestic', phone: '', email: '', address: '', notes: '',
  branch_id: '', // admin picks; a branch user always gets their own branch
  cylinder_ownership: 'own', own_regulator: '', issued_cylinders: '', security_deposit: '',
  opening_balance: '', // old dues from before the software
};

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7]';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';
const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';
const iconBtnClass = 'p-2 rounded-lg border cursor-pointer transition-colors';

// Cylinders a customer took in the selected month (home + shop)
const cylinderCount = (c) => Number(c.cylinders_home || 0) + Number(c.cylinders_shop || 0);

// Customer keeps our cylinders: issued to them, or filled ones taken and empties not returned yet
const usesOurCylinders = (c) => c.cylinder_ownership === 'ours' || Number(c.our_cylinders || 0) > 0;

const selectClass =
  'px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none cursor-pointer';

const Customers = () => {
  const dispatch = useDispatch();
  const { customers, loading } = useSelector((state) => state.customers);
  const { shops } = useSelector((state) => state.shops);

  // A branch user only works with their own branch's customers; admin can see all or filter by branch
  const currentUser = getCurrentUser();
  const lockedBranchId = (currentUser && !currentUser.is_super_admin && currentUser.branch_id) || null;
  const showBranch = !lockedBranchId && shops.length > 1;
  const [branchFilter, setBranchFilter] = useState(''); // '' = all branches (admin only)

  const [typeFilter, setTypeFilter] = useState(''); // '' = all (filtered by the backend)
  const [searchTerm, setSearchTerm] = useState('');
  const [showFilter, setShowFilter] = useState(''); // '' = all | 'due' = owes money | 'buyers' = took cylinders that month
  const [balanceSort, setBalanceSort] = useState(''); // '' (latest first) | 'desc' | 'asc'
  const [month, setMonth] = useState(format(new Date(), 'yyyy-MM')); // month for the cylinder counts
  const [cylSort, setCylSort] = useState(''); // '' | 'desc' | 'asc'
  const [ownerFilter, setOwnerFilter] = useState('all'); // 'all' | 'own' | 'ours'
  const [page, setPage] = useState(1);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null); // null = adding
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [ledgerCustomer, setLedgerCustomer] = useState(null); // customer whose ledger is open

  // Opened from the dashboard "Receive Payment" button (/customers?receive=1):
  // only customers who owe money are listed, and a click opens the ledger with the payment form ready
  const [searchParams, setSearchParams] = useSearchParams();
  const receiving = searchParams.get('receive') === '1' && can('customer-payments.create');
  const searchRef = useRef(null);
  useEffect(() => {
    setShowFilter(receiving ? 'due' : '');
    if (receiving) searchRef.current?.focus();
  }, [receiving]);

  // Type and month are filtered by the backend
  useEffect(() => {
    dispatch(fetchCustomers({ type: typeFilter, month, branch_id: branchFilter }));
  }, [dispatch, typeFilter, month, branchFilter]);

  // Any filter change starts again from page 1
  useEffect(() => {
    setPage(1);
  }, [typeFilter, searchTerm, showFilter, balanceSort, month, cylSort, ownerFilter]);

  // Search + balance / buyers filter + sort (all done in the browser)
  const visibleCustomers = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    let list = customers.filter((c) => {
      if (showFilter === 'due' && Number(c.balance) <= 0) return false;
      if (showFilter === 'buyers' && cylinderCount(c) === 0) return false;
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
        cylSort === 'desc' ? cylinderCount(b) - cylinderCount(a) : cylinderCount(a) - cylinderCount(b)
      );
    }
    return list;
  }, [customers, searchTerm, showFilter, balanceSort, cylSort, ownerFilter]);

  const totalPages = Math.max(1, Math.ceil(visibleCustomers.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pageCustomers = visibleCustomers.slice(pageStart, pageStart + PAGE_SIZE);

  const totalUdhaar = customers.reduce((sum, c) => sum + Number(c.balance || 0), 0);
  const udhaarCount = customers.filter((c) => Number(c.balance) > 0).length;
  const monthCylinders = customers.reduce((sum, c) => sum + cylinderCount(c), 0);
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
    // Admin with a branch filter: new customer goes to that branch by default
    setForm({ ...emptyForm, branch_id: branchFilter || '' });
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
      own_regulator: customer.own_regulator || '',
      issued_cylinders: Number(customer.issued_cylinders) || '',
      security_deposit: Number(customer.security_deposit) || '',
      opening_balance: Number(customer.opening_balance) || '',
      branch_id: customer.branch_id || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Own cylinders = nothing issued and no deposit
    const isOurs = form.cylinder_ownership === 'ours';
    const data = {
      ...form,
      own_regulator: isOurs ? null : Number(form.own_regulator) || null,
      issued_cylinders: isOurs ? Number(form.issued_cylinders) || 0 : 0,
      security_deposit: isOurs ? Number(form.security_deposit) || 0 : 0,
      opening_balance: Number(form.opening_balance) || 0,
      branch_id: Number(lockedBranchId || form.branch_id) || null,
    };
    setSaving(true);
    try {
      if (editingCustomer) {
        await dispatch(updateCustomer({ id: editingCustomer.id, data })).unwrap();
        toast.success('Customer updated successfully!');
      } else {
        // null = saved offline, it shows in the list after it is sent
        const saved = await dispatch(createCustomer(data)).unwrap();
        toast.success(saved ? `Customer "${form.name}" added successfully!` : `Customer "${form.name}" saved on this device. It will be sent when the internet is back.`);
      }
      setIsModalOpen(false);
      // Reload so "Our cylinders" (issued + pending) is recalculated by the backend
      dispatch(fetchCustomers({ type: typeFilter, month, branch_id: branchFilter }));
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
      {customerTypeLabel(type)}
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

  // Download the customers shown (with filters / search) as Excel
  const exportExcel = () =>
    downloadExcel(`customers-${fileDate()}`, [{
      name: 'Customers',
      columns: [
        xText('Name', (c) => c.name),
        xText('Phone', (c) => c.phone),
        xText('Type', (c) => customerTypeLabel(c.type)),
        xText('Branch', (c) => c.branch?.name),
        xText('Address', (c) => c.address),
        xNum('Balance (owes us)', (c) => Number(c.balance || 0)),
        xNum(`Cylinders home (${monthLabel})`, (c) => Number(c.cylinders_home || 0)),
        xNum(`Cylinders shop (${monthLabel})`, (c) => Number(c.cylinders_shop || 0)),
        xText('Cylinders', (c) => (usesOurCylinders(c) ? 'Our cylinders' : 'Own cylinders')),
        xNum('Our cylinders with them', (c) => Number(c.our_cylinders || 0)),
        xText('Status', (c) => (c.status ? 'Active' : 'Inactive')),
      ],
      rows: visibleCustomers,
    }]);

  return (
    <div className="space-y-6 fade-in-up">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">Customers</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">Registered customers and how much each one owes</p>
        </div>

        <div className="page-actions">
          <div className="relative">
            <FaSearch className="absolute left-3.5 top-3 text-slate-400 dark:text-slate-500" size={14} />
            <input
              type="text"
              placeholder="Search by name, phone, address..."
              ref={searchRef}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7] w-full sm:w-64 transition-all"
            />
          </div>

          {<ExcelButton onExport={exportExcel} count={visibleCustomers.length} />}
{can('customers.create') && (<button onClick={openAddModal} className="btn-primary flex items-center space-x-2 text-sm shadow-md shadow-[#A5D6A7]/25 cursor-pointer">
            <FaUserPlus size={14} />
            <span>Add Customer</span>
          </button>)}
        </div>
      </div>

      {receiving && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-sm text-emerald-800 dark:text-emerald-300">
          <span className="flex items-center gap-2 font-semibold">
            <FaHandHoldingUsd className="shrink-0" /> Receive payment: search and click the customer who is paying.
          </span>
          <button onClick={() => setSearchParams({}, { replace: true })} className="font-bold underline hover:no-underline cursor-pointer">
            Show all customers
          </button>
        </div>
      )}

      {/* Filters + summary */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 flex-wrap">
        {/* All filters as dropdowns */}
        <div className="filter-bar flex flex-wrap items-center gap-2">
          {showBranch && (
            <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} title="Branch" className={selectClass}>
              <option value="">All branches</option>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          )}
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} title="Customer type" className={selectClass}>
            <option value="">All types</option>
            {CUSTOMER_TYPES.map((t) => <option key={t.value} value={t.value}>{t.long}</option>)}
          </select>
          <select value={showFilter} onChange={(e) => setShowFilter(e.target.value)} title="Show" className={selectClass}>
            <option value="">All customers</option>
            <option value="due">Balance due ({udhaarCount})</option>
            <option value="buyers">Bought in {monthLabel}</option>
          </select>
          <select value={ownerFilter} onChange={(e) => setOwnerFilter(e.target.value)} title="Cylinder owner" className={selectClass}>
            <option value="all">All cylinders</option>
            <option value="own">Own cylinders ({ownCylindersCustomers})</option>
            <option value="ours">Our cylinders ({ourCylindersCustomers})</option>
          </select>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} title="Month for cylinder count"
            className={selectClass} />
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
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
            {receiving && customers.length ? 'Only customers with a balance due are shown here.' : customers.length ? 'Try another search or filter.' : 'Click "Add Customer" to register a customer.'}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          {/* Desktop: table */}
          <div className="hidden xl:block overflow-x-auto">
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
                    onClick={() => setLedgerCustomer(cust)}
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
                          {showBranch && (
                            <div className={`text-[11px] font-semibold ${cust.branch ? 'text-slate-500 dark:text-slate-400' : 'text-amber-600 dark:text-amber-400'}`}>
                              {cust.branch?.name || 'No branch — edit to set'}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className={tdClass}>{cust.phone}</td>
                    <td className={tdClass}>{typeBadge(cust.type)}</td>
                    <td className={`${tdClass} font-black ${balanceClass(cust.balance)}`}>{formatCurrency(Number(cust.balance || 0))}</td>
                    <td className={tdClass}>
                      <span className="font-black text-slate-900 dark:text-white">{cylinderCount(cust)}</span>
                      {cylinderCount(cust) > 0 && (
                        <span className="text-xs text-slate-400"> ({Number(cust.cylinders_home || 0)} home · {Number(cust.cylinders_shop || 0)} shop)</span>
                      )}
                    </td>
                    <td className={`${tdClass} !whitespace-normal`}>
                      {usesOurCylinders(cust) ? (
                        <>
                          <span className="font-black text-amber-600 dark:text-amber-400">{Number(cust.our_cylinders || 0)}</span>
                          <span className="text-xs text-slate-400"> ({Number(cust.issued_cylinders || 0)} issued · {Number(cust.pending_empties || 0)} pending)</span>
                          {Number(cust.security_deposit) > 0 && (
                            <div className="text-xs text-slate-400">Deposit {formatCurrency(Number(cust.security_deposit))}</div>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">Own cylinders{cust.own_regulator ? ` · reg ${cust.own_regulator}` : ''}</span>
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
          <div className="xl:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {pageCustomers.map((cust) => (
              <div key={cust.id} onClick={() => setLedgerCustomer(cust)} className="p-4 cursor-pointer active:bg-slate-50 dark:active:bg-slate-800/50">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white">
                      {cust.name} {!cust.status && <span className="text-xs text-red-500">(Inactive)</span>}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{cust.phone}</div>
                    <div className="mt-1.5">{typeBadge(cust.type)}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Cylinders ({monthLabel}): <strong className="text-slate-900 dark:text-white">{cylinderCount(cust)}</strong>
                      {' · '}{usesOurCylinders(cust) ? `Our cylinders: ${Number(cust.our_cylinders || 0)}` : `Own cylinders${cust.own_regulator ? ` · reg ${cust.own_regulator}` : ''}`}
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
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative my-auto w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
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

                {/* Branch: only the admin chooses; a branch user's customers always go to their own branch */}
                {!lockedBranchId && (
                  <div>
                    <label className={labelClass}>Branch</label>
                    <select required value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })}
                      className={`${inputClass} cursor-pointer`}>
                      <option value="">Select branch</option>
                      {shops.filter((s) => s.status || s.id === Number(form.branch_id)).map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                    {editingCustomer && editingCustomer.branch_id && Number(form.branch_id) !== editingCustomer.branch_id && (
                      <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                        The customer moves to this branch. Only this branch's staff will see them.
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Phone</label>
                    <input type="text" required placeholder="03001234567" value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Type</label>
                    <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={`${inputClass} cursor-pointer`}>
                      {CUSTOMER_TYPES.map((t) => <option key={t.value} value={t.value}>{t.long}</option>)}
                    </select>
                  </div>
                </div>

                {/* Whose cylinders the customer uses */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className={labelClass}>Cylinders</label>
                    <select value={form.cylinder_ownership} onChange={(e) => setForm({ ...form, cylinder_ownership: e.target.value })}
                      className={`${inputClass} cursor-pointer`}>
                      <option value="own">Own cylinders</option>
                      <option value="ours">Our cylinders</option>
                    </select>
                  </div>
                  {form.cylinder_ownership === 'own' && (
                    <div>
                      <label className={labelClass}>Regulator no.</label>
                      <select value={form.own_regulator} onChange={(e) => setForm({ ...form, own_regulator: e.target.value })}
                        className={`${inputClass} cursor-pointer`} title="Regulator number of the customer's own cylinder">
                        <option value="">Not noted</option>
                        {REGULATORS.map((r) => <option key={r} value={r}>Regulator {r}</option>)}
                      </select>
                    </div>
                  )}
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

                {/* Old dues from manual records, added to the customer ledger as the first entry */}
                <div>
                  <label className={labelClass}>Opening balance / old dues (optional)</label>
                  <input type="number" min="0" step="0.01" placeholder="Rs 0" value={form.opening_balance}
                    onChange={(e) => setForm({ ...form, opening_balance: e.target.value })} className={inputClass} />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Amount this customer already owes from before (old register). It is added to the customer ledger.
                  </p>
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

                <div className="pt-4 form-actions flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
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
      {ledgerCustomer && (
        <CustomerLedger
          customer={ledgerCustomer}
          startWithPayment={receiving && Number(ledgerCustomer.balance) > 0}
          onClose={() => setLedgerCustomer(null)}
          onChanged={() => dispatch(fetchCustomers({ type: typeFilter, month, branch_id: branchFilter }))}
        />
      )}
    </div>
  );
};

export default Customers;
