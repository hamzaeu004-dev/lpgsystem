import React, { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { FaDownload, FaPrint } from 'react-icons/fa';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { format, startOfMonth, endOfMonth, subMonths, startOfYear } from 'date-fns';
import toast from 'react-hot-toast';
import { reportsAPI } from '../../features/reports/reportsAPI';
import { formatCurrency } from '../../utils/helpers';

const thClass = 'px-4 py-2.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200';
const filterClass =
  'px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none';
const cardClass = 'bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5';

const day = (d) => format(d, 'yyyy-MM-dd');

// Quick date ranges
const PRESETS = [
  { key: 'this_month', label: 'This month', range: () => [day(startOfMonth(new Date())), day(endOfMonth(new Date()))] },
  { key: 'last_month', label: 'Last month', range: () => [day(startOfMonth(subMonths(new Date(), 1))), day(endOfMonth(subMonths(new Date(), 1)))] },
  { key: 'last_3', label: 'Last 3 months', range: () => [day(startOfMonth(subMonths(new Date(), 2))), day(endOfMonth(new Date()))] },
  { key: 'this_year', label: 'This year', range: () => [day(startOfYear(new Date())), day(new Date())] },
];

// One CSV cell: wrap in quotes and escape quotes inside
const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

const Card = ({ label, value, hint, tone = 'text-slate-900 dark:text-white' }) => (
  <div className={cardClass}>
    <p className="text-xs text-slate-400 font-bold uppercase">{label}</p>
    <p className={`text-2xl font-black mt-1 ${tone}`}>{value}</p>
    {hint && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
  </div>
);

/**
 * Business report for a date range, from GET /api/reports.
 */
const Reports = () => {
  const { shops = [] } = useSelector((state) => state.shops || {});

  const [[from, to], setRange] = useState(PRESETS[0].range());
  const [branchId, setBranchId] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    reportsAPI
      .getReport({ from, to, ...(branchId ? { branch_id: branchId } : {}) })
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [from, to, branchId]);

  const s = data?.summary || {};
  const branchName = useMemo(() => shops.find((b) => String(b.id) === String(branchId))?.name || 'All branches', [shops, branchId]);

  // Download everything on the page as one CSV file (opens in Excel)
  const handleExportCSV = () => {
    if (!data) return;
    const rows = [
      ['LPG ERP Report'],
      ['From', from, 'To', to, 'Branch', branchName],
      [],
      ['Summary'],
      ['Sales', s.sales], ['Cylinder sales', s.cylinder_sales], ['Gas sales', s.gas_sales], ['Gas sold (kg)', s.gas_kg],
      ['Purchases', s.purchases], ['Refill purchases', s.refill_purchases], ['New cylinder purchases', s.new_cylinder_purchases],
      ['Expenses', s.expenses], ['Sales - purchases', s.gross], ['Sales - purchases - expenses', s.net], ['Money received', s.received],
      [],
      ['Monthly'], ['Month', 'Sales', 'Purchases', 'Expenses'],
      ...data.monthly.map((m) => [m.month, m.sales, m.purchases, m.expenses]),
      [],
      ['Cylinders sold by size'], ['Size', 'Weight (kg)', 'Quantity', 'Home', 'Shop', 'Amount'],
      ...data.by_size.map((r) => [r.cylinder_size, r.weight, r.quantity, r.home_quantity, r.shop_quantity, r.amount]),
      [],
      ['Expenses by category'], ['Category', 'Entries', 'Amount'],
      ...data.by_category.map((r) => [r.category, r.entries, r.amount]),
      [],
      ['Top customers'], ['Name', 'Phone', 'Bills', 'Amount'],
      ...data.top_customers.map((r) => [r.name, r.phone, r.bills, r.amount]),
      ...(data.by_branch.length
        ? [[], ['By branch'], ['Branch', 'Sales', 'Purchases', 'Expenses', 'Net'],
          ...data.by_branch.map((r) => [r.branch, r.sales, r.purchases, r.expenses, r.net])]
        : []),
    ];
    const csv = rows.map((r) => r.map(csvCell).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `lpg-report-${from}-to-${to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Report downloaded.');
  };

  return (
    <div className="space-y-6 fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">Reports</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">
            {from} to {to} · {branchName}
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <button onClick={handleExportCSV} disabled={!data}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-sm font-bold cursor-pointer disabled:opacity-50">
            <FaDownload /> Export CSV
          </button>
          <button onClick={() => window.print()} className="btn-primary flex items-center gap-2 text-sm cursor-pointer">
            <FaPrint /> Print
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        {PRESETS.map((p) => (
          <button key={p.key} onClick={() => setRange(p.range())}
            className="px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
            {p.label}
          </button>
        ))}
        <input type="date" value={from} onChange={(e) => setRange([e.target.value, to])} className={filterClass} title="From" />
        <input type="date" value={to} onChange={(e) => setRange([from, e.target.value])} className={filterClass} title="To" />
        <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className={`${filterClass} cursor-pointer`}>
          <option value="">All branches</option>
          {shops.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
        {loading && <span className="text-xs text-slate-400">Loading...</span>}
      </div>

      {data && (
        <>
          {/* Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card label="Sales" value={formatCurrency(s.sales)}
              hint={`Cylinder ${formatCurrency(s.cylinder_sales)} (${s.cylinder_sales_count}) · Gas ${formatCurrency(s.gas_sales)} (${s.gas_kg} kg)`}
              tone="text-emerald-600 dark:text-emerald-400" />
            <Card label="Purchases" value={formatCurrency(s.purchases)}
              hint={`Refill ${formatCurrency(s.refill_purchases)} · New cylinders ${formatCurrency(s.new_cylinder_purchases)}`}
              tone="text-blue-600 dark:text-blue-400" />
            <Card label="Expenses" value={formatCurrency(s.expenses)} tone="text-amber-600 dark:text-amber-400" />
            <Card label="Sales − purchases − expenses" value={formatCurrency(s.net)}
              hint={`Money received: ${formatCurrency(s.received)}`}
              tone={Number(s.net) < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'} />
          </div>

          {/* Monthly chart */}
          <div className={cardClass}>
            <h3 className="text-base font-black text-slate-800 dark:text-white mb-4">Monthly sales, purchases and expenses</h3>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthly}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="month" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis fontSize={11} tickLine={false} axisLine={false} width={60} />
                  <Tooltip formatter={(v) => formatCurrency(v)} />
                  <Legend />
                  <Bar dataKey="sales" name="Sales" fill="#C62828" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="purchases" name="Purchases" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="expenses" name="Expenses" fill="#f59e0b" radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* By size */}
            <div className={`${cardClass} !p-0 overflow-x-auto`}>
              <h3 className="text-base font-black text-slate-800 dark:text-white p-5 pb-3">Cylinders sold by size</h3>
              {data.by_size.length === 0 ? (
                <p className="px-5 pb-5 text-sm text-slate-400">No cylinder sales in this period.</p>
              ) : (
                <table className="w-full">
                  <thead className="bg-slate-50 dark:bg-slate-800/60">
                    <tr>
                      <th className={thClass}>Size</th>
                      <th className={`${thClass} text-right`}>Qty</th>
                      <th className={`${thClass} text-right`}>Home</th>
                      <th className={`${thClass} text-right`}>Shop</th>
                      <th className={`${thClass} text-right`}>Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.by_size.map((r) => (
                      <tr key={r.cylinder_size}>
                        <td className={tdClass}>{r.cylinder_size} ({r.weight} kg)</td>
                        <td className={`${tdClass} text-right font-bold`}>{r.quantity}</td>
                        <td className={`${tdClass} text-right`}>{r.home_quantity}</td>
                        <td className={`${tdClass} text-right`}>{r.shop_quantity}</td>
                        <td className={`${tdClass} text-right font-bold`}>{formatCurrency(r.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Expenses by category */}
            <div className={`${cardClass} !p-0 overflow-x-auto`}>
              <h3 className="text-base font-black text-slate-800 dark:text-white p-5 pb-3">Expenses by category</h3>
              {data.by_category.length === 0 ? (
                <p className="px-5 pb-5 text-sm text-slate-400">No expenses in this period.</p>
              ) : (
                <table className="w-full">
                  <thead className="bg-slate-50 dark:bg-slate-800/60">
                    <tr>
                      <th className={thClass}>Category</th>
                      <th className={`${thClass} text-right`}>Entries</th>
                      <th className={`${thClass} text-right`}>Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.by_category.map((r) => (
                      <tr key={r.category}>
                        <td className={tdClass}>{r.category}</td>
                        <td className={`${tdClass} text-right`}>{r.entries}</td>
                        <td className={`${tdClass} text-right font-bold`}>{formatCurrency(r.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Top customers */}
            <div className={`${cardClass} !p-0 overflow-x-auto`}>
              <h3 className="text-base font-black text-slate-800 dark:text-white p-5 pb-3">Top customers</h3>
              {data.top_customers.length === 0 ? (
                <p className="px-5 pb-5 text-sm text-slate-400">No customer sales in this period.</p>
              ) : (
                <table className="w-full">
                  <thead className="bg-slate-50 dark:bg-slate-800/60">
                    <tr>
                      <th className={thClass}>Customer</th>
                      <th className={`${thClass} text-right`}>Bills</th>
                      <th className={`${thClass} text-right`}>Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.top_customers.map((r) => (
                      <tr key={`${r.name}-${r.phone}`}>
                        <td className={tdClass}>
                          <div className="font-semibold">{r.name}</div>
                          <div className="text-xs text-slate-400">{r.phone}</div>
                        </td>
                        <td className={`${tdClass} text-right`}>{r.bills}</td>
                        <td className={`${tdClass} text-right font-bold`}>{formatCurrency(r.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* By branch (only for all branches) */}
            {data.by_branch.length > 0 && (
              <div className={`${cardClass} !p-0 overflow-x-auto`}>
                <h3 className="text-base font-black text-slate-800 dark:text-white p-5 pb-3">By branch</h3>
                <table className="w-full">
                  <thead className="bg-slate-50 dark:bg-slate-800/60">
                    <tr>
                      <th className={thClass}>Branch</th>
                      <th className={`${thClass} text-right`}>Sales</th>
                      <th className={`${thClass} text-right`}>Purchases</th>
                      <th className={`${thClass} text-right`}>Expenses</th>
                      <th className={`${thClass} text-right`}>Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.by_branch.map((r) => (
                      <tr key={r.branch}>
                        <td className={`${tdClass} font-semibold`}>{r.branch}</td>
                        <td className={`${tdClass} text-right`}>{formatCurrency(r.sales)}</td>
                        <td className={`${tdClass} text-right`}>{formatCurrency(r.purchases)}</td>
                        <td className={`${tdClass} text-right`}>{formatCurrency(r.expenses)}</td>
                        <td className={`${tdClass} text-right font-bold ${r.net < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                          {formatCurrency(r.net)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default Reports;
