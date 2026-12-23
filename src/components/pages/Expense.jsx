import React, { useEffect, useMemo, useState } from 'react';
import ExcelButton from '../common/ExcelButton';
import { downloadExcel, xNum, xText, fileDate } from '../../utils/excel';
import { can } from '../../utils/permissions';
import { createPortal } from 'react-dom';
import { useSelector, useDispatch } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { fetchExpenses } from '../../features/expense/expenseSlice';
import { expenseAPI } from '../../features/expense/expenseAPI';
import { formatCurrency } from '../../utils/helpers';
import { PAYMENT_METHODS, EXPENSE_CATEGORIES } from '../../utils/constants';
import { FaPlus, FaSearch, FaTimes, FaEdit, FaTrash } from 'react-icons/fa';
import CardTable from '../common/CardTable';

const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';
const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7] disabled:opacity-50';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';
const filterClass =
  'px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none';
const iconBtnClass = 'p-2 rounded-lg border cursor-pointer transition-colors';

const emptyFilters = { branch_id: '', category: '', from: '', to: '' };
const methodLabel = (value) => PAYMENT_METHODS.find((m) => m.value === value)?.label || value;

const Expense = () => {
  const dispatch = useDispatch();
  const { expenses, summary, categories: usedCategories, loading } = useSelector((state) => state.expenses);
  const { shops } = useSelector((state) => state.shops);

  // branch / category / dates are filtered by the backend, search is done here
  const [filters, setFilters] = useState(emptyFilters);
  const [searchTerm, setSearchTerm] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState(null); // null = adding
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  const params = useMemo(
    () => Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== '')),
    [filters]
  );

  useEffect(() => {
    dispatch(fetchExpenses(params));
  }, [dispatch, params]);

  // Suggested categories + any custom ones already saved
  const allCategories = useMemo(
    () => [...new Set([...EXPENSE_CATEGORIES, ...usedCategories])],
    [usedCategories]
  );

  const visibleExpenses = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return expenses;
    return expenses.filter(
      (e) => e.title.toLowerCase().includes(term) || (e.description || '').toLowerCase().includes(term)
    );
  }, [expenses, searchTerm]);

  const setFilter = (key, value) => setFilters((f) => ({ ...f, [key]: value }));
  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const openAdd = () => {
    setEditing(null);
    setForm({
      branch_id: shops.find((s) => s.status)?.id || '',
      title: '',
      category: EXPENSE_CATEGORIES[0],
      amount: '',
      expense_date: format(new Date(), 'yyyy-MM-dd'),
      payment_method: 'cash',
      reference_no: '',
      description: '',
    });
    setIsModalOpen(true);
  };

  const openEdit = (exp) => {
    setEditing(exp);
    setForm({
      branch_id: exp.branch_id || '',
      title: exp.title,
      category: exp.category,
      amount: Number(exp.amount),
      expense_date: exp.expense_date,
      payment_method: exp.payment_method,
      reference_no: exp.reference_no || '',
      description: exp.description || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const data = {
      ...form,
      branch_id: form.branch_id ? Number(form.branch_id) : null, // empty = general expense
      category: form.category.trim(),
      amount: Number(form.amount),
      reference_no: form.reference_no || null,
      description: form.description || null,
    };

    setSaving(true);
    try {
      if (editing) {
        await expenseAPI.update(editing.id, data);
        toast.success('Expense updated.');
      } else {
        const res = await expenseAPI.create(data);
        toast.success(res.offline ? res.message : 'Expense added.');
      }
      setIsModalOpen(false);
      dispatch(fetchExpenses(params));
    } catch {
      // shown by interceptor
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (exp) => {
    if (!window.confirm(`Delete expense "${exp.title}"?`)) return;
    try {
      await expenseAPI.delete(exp.id);
      toast.success('Expense deleted.');
      dispatch(fetchExpenses(params));
    } catch {
      // shown by interceptor
    }
  };

  const topCategories = (summary?.by_category || []).slice(0, 4);

  // Download the expenses shown (with filters / search) as Excel
  const exportExcel = () =>
    downloadExcel(`expenses-${fileDate()}`, [{
      name: 'Expenses',
      columns: [
        xText('Date', (e) => e.expense_date),
        xText('Title', (e) => e.title),
        xText('Category', (e) => e.category),
        xText('Branch', (e) => e.branch?.name || 'General'),
        xText('Paid by', (e) => methodLabel(e.payment_method)),
        xText('Reference', (e) => e.reference_no),
        xNum('Amount', (e) => Number(e.amount)),
        xText('Description', (e) => e.description),
      ],
      rows: visibleExpenses,
    }]);

  return (
    <div className="space-y-6 fade-in-up">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">Expenses</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">Fuel, salary, rent and other shop costs</p>
        </div>
        <div className="page-actions">
          <ExcelButton onExport={exportExcel} count={visibleExpenses.length} />
          {can('expenses.create') && (<button onClick={openAdd} className="btn-primary flex items-center space-x-2 text-sm shadow-md shadow-[#A5D6A7]/25 cursor-pointer">
          <FaPlus size={12} />
          <span>Add Expense</span>
        </button>)}
        </div>
      </div>

      {/* Filters */}
      <div className="filter-bar flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-auto">
          <FaSearch className="absolute left-3.5 top-3 text-slate-400 dark:text-slate-500" size={14} />
          <input
            type="text"
            placeholder="Search title or note..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7] w-full sm:w-64"
          />
        </div>
        <select value={filters.branch_id} onChange={(e) => setFilter('branch_id', e.target.value)} className={`${filterClass} cursor-pointer`}>
          <option value="">All branches</option>
          <option value="general">General (no branch)</option>
          {shops.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <select value={filters.category} onChange={(e) => setFilter('category', e.target.value)} className={`${filterClass} cursor-pointer`}>
          <option value="">All categories</option>
          {allCategories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <input type="date" value={filters.from} onChange={(e) => setFilter('from', e.target.value)} className={filterClass} title="From date" />
        <input type="date" value={filters.to} onChange={(e) => setFilter('to', e.target.value)} className={filterClass} title="To date" />
        {Object.values(filters).some(Boolean) && (
          <button onClick={() => setFilters(emptyFilters)} className="text-sm font-bold text-[#9B1C1C] dark:text-red-400 hover:underline cursor-pointer">
            Clear
          </button>
        )}
      </div>

      {/* Summary from the backend */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card-premium">
          <p className="text-xs text-slate-400 font-bold uppercase">Total Expenses</p>
          <p className="text-3xl font-black mt-1 text-rose-600 dark:text-rose-400">{formatCurrency(summary?.total_amount || 0)}</p>
          <p className="text-xs text-slate-400 mt-1">{summary?.total_expenses ?? 0} entries</p>
        </div>
        <div className="card-premium md:col-span-2">
          <p className="text-xs text-slate-400 font-bold uppercase mb-2">By Category</p>
          {topCategories.length === 0 ? (
            <p className="text-sm text-slate-400">No expenses yet.</p>
          ) : (
            <div className="space-y-2">
              {topCategories.map((c) => {
                const percent = summary.total_amount ? (c.amount / summary.total_amount) * 100 : 0;
                return (
                  <div key={c.category}>
                    <div className="flex justify-between text-xs mb-0.5">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">{c.category}</span>
                      <span className="text-slate-500">{formatCurrency(c.amount)} · {Math.round(percent)}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className="h-1.5 rounded-full bg-[#9B1C1C]" style={{ width: `${percent}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">Loading expenses...</div>
      ) : visibleExpenses.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
          <h3 className="text-lg font-black text-slate-900 dark:text-white">No Expenses Found</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {expenses.length ? 'Try another search.' : 'Click "Add Expense" to record one.'}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <CardTable className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className={thClass}>Date</th>
                <th className={thClass}>Title</th>
                <th className={thClass}>Category</th>
                <th className={thClass}>Branch</th>
                <th className={thClass}>Paid By</th>
                <th className={`${thClass} text-right`}>Amount</th>
                <th className={`${thClass} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleExpenses.map((exp) => (
                <tr key={exp.id} onClick={can('expenses.update') ? () => openEdit(exp) : undefined} title={can('expenses.update') ? 'Open to edit' : undefined}
                  className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className={tdClass}>{exp.expense_date}</td>
                  <td className={tdClass}>
                    <div className="font-semibold">{exp.title}</div>
                    {exp.description && <div className="text-xs text-slate-400 truncate max-w-[240px]">{exp.description}</div>}
                  </td>
                  <td className={tdClass}><span className="badge-premium badge-info">{exp.category}</span></td>
                  <td className={tdClass}>{exp.branch?.name || <span className="text-slate-400">General</span>}</td>
                  <td className={tdClass}>
                    {methodLabel(exp.payment_method)}
                    {exp.reference_no && <div className="text-xs text-slate-400">{exp.reference_no}</div>}
                  </td>
                  <td className={`${tdClass} text-right font-bold text-rose-600 dark:text-rose-400`}>{formatCurrency(Number(exp.amount))}</td>
                  <td className={tdClass}>
                    <div className="flex items-center justify-end gap-1.5">
                      {can('expenses.update') && (<button onClick={(e) => { e.stopPropagation(); openEdit(exp); }} title="Edit"
                        className={`${iconBtnClass} border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800`}>
                        <FaEdit size={12} />
                      </button>)}
                      {can('expenses.delete') && (<button onClick={(e) => { e.stopPropagation(); handleDelete(exp); }} title="Delete"
                        className={`${iconBtnClass} border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40`}>
                        <FaTrash size={12} />
                      </button>)}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </CardTable>
        </div>
      )}

      {/* Add / Edit modal */}
      {isModalOpen && createPortal(
        <AnimatePresence>
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative my-auto w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
                <h3 className="text-xl font-bold">{editing ? 'Edit Expense' : 'Add Expense'}</h3>
                <button onClick={() => setIsModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer">
                  <FaTimes />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className={labelClass}>Title</label>
                  <input type="text" required placeholder="e.g. Bike fuel for delivery" value={form.title}
                    onChange={(e) => setField('title', e.target.value)} className={inputClass} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={labelClass}>Category</label>
                    <input type="text" required list="expense-categories" value={form.category}
                      onChange={(e) => setField('category', e.target.value)} className={inputClass}
                      placeholder="Pick or type a new one" />
                    <datalist id="expense-categories">
                      {allCategories.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className={labelClass}>Branch</label>
                    <select value={form.branch_id} onChange={(e) => setField('branch_id', e.target.value)} className={`${inputClass} cursor-pointer`}>
                      <option value="">General (no branch)</option>
                      {shops.filter((s) => s.status || s.id === form.branch_id).map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Amount</label>
                    <input type="number" required min="0.01" step="0.01" value={form.amount}
                      onChange={(e) => setField('amount', e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Date</label>
                    <input type="date" required value={form.expense_date}
                      onChange={(e) => setField('expense_date', e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Paid By</label>
                    <select value={form.payment_method} onChange={(e) => setField('payment_method', e.target.value)} className={`${inputClass} cursor-pointer`}>
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m.value} value={m.value}>{m.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Reference</label>
                    <input type="text" placeholder="Optional" value={form.reference_no}
                      onChange={(e) => setField('reference_no', e.target.value)} className={inputClass} />
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Note (optional)</label>
                  <input type="text" value={form.description} onChange={(e) => setField('description', e.target.value)} className={inputClass} />
                </div>

                <div className="pt-4 form-actions flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                  <button type="button" onClick={() => setIsModalOpen(false)}
                    className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
                    {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Expense'}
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

export default Expense;
