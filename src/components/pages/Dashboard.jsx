import React, { useEffect, useState } from 'react';
import { can, canAny } from '../../utils/permissions';
import { useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import {
  FaBoxes,
  FaChartLine,
  FaCheckCircle,
  FaExclamationCircle,
  FaFire,
  FaHandHoldingUsd,
  FaPlus,
  FaReceipt,
  FaShoppingBag,
  FaShoppingCart,
  FaTruck,
  FaUsers,
  FaWallet
} from 'react-icons/fa';
import { CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTheme } from '../../context/ThemeContext';
import { reportsAPI } from '../../features/reports/reportsAPI';
import { EmptyState, Panel, StatCard, fmt } from '../common/ui';
import { PAYMENT_METHODS } from '../../utils/constants';
import DayBookSection from '../dayBook/DayBookSection';

const PERIODS = {
  today: { label: 'Today', chartHint: 'Last 7 days' },
  month: { label: 'This Month', chartHint: 'Each day of this month' },
  year: { label: 'This Year', chartHint: 'Each month of this year' },
};

const SERIES = [
  { key: 'sales', label: 'Sales', color: '#C62828' },
  { key: 'purchases', label: 'Purchases', color: '#3b82f6' },
  { key: 'expenses', label: 'Expenses', color: '#f59e0b' },
];


const compact = (n) => {
  const abs = Math.abs(n);
  if (abs >= 10000000) return `${(n / 10000000).toFixed(1)}Cr`;
  if (abs >= 100000) return `${(n / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${+(n / 1000).toFixed(1)}k`;
  return String(n);
};

/**
 * Dashboard: all numbers come from GET /api/dashboard (period + optional branch).
 */
const Dashboard = () => {
  const navigate = useNavigate();
  const { isDark } = useTheme() || {};
  const { shops = [] } = useSelector((state) => state.shops || {});

  const [period, setPeriod] = useState('today'); // always opens on today
  const [branchId, setBranchId] = useState('');
  const [receivedFilter, setReceivedFilter] = useState('all'); // 'all' | 'cash' | 'online'
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    reportsAPI
      .getDashboard({ period, ...(branchId ? { branch_id: branchId } : {}) })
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
  }, [period, branchId]);

  const cfg = PERIODS[period];
  const totals = data?.totals || {};
  const owed = data?.owed || {};
  const stock = data?.stock || {};
  const chart = data?.chart || [];
  const net = Number(totals.net || 0);
  // Until the first load finishes show "…" instead of a misleading Rs 0
  const money = (value) => (data ? fmt(value) : '…');
  // Gas weight line on the Sales and Purchases cards
  const gasKg = (label, kg) => (
    <p className="text-sm font-bold mt-1.5 text-slate-700 dark:text-slate-200 tabular-nums">
      {label}: {data ? `${Number(kg || 0).toLocaleString('en-PK', { maximumFractionDigits: 3 })} kg` : '…'}
    </p>
  );
  const hasChartData = chart.some((c) => c.sales || c.purchases || c.expenses);

  // Where our cylinders are right now
  const fleet = [
    { key: 'filled', label: 'Filled in stock', color: '#10b981', value: Number(stock.filled || 0) },
    { key: 'empty', label: 'Empty in stock', color: '#f59e0b', value: Number(stock.empty || 0) },
    { key: 'out', label: 'With customers', color: '#6366f1', value: Number(stock.our_cylinders_out || 0) },
  ];
  const fleetTotal = fleet.reduce((sum, s) => sum + s.value, 0);

  // Stock added by branch users that still needs a price (shown only to users who set prices)
  const pendingPrice = [
    { label: 'gas', count: can('gas-purchases.price') ? Number(data?.counts?.pending_price_gas || 0) : 0, to: '/purchase/lpg' },
    { label: 'cylinder', count: can('cylinder-purchases.price') ? Number(data?.counts?.pending_price_cylinder || 0) : 0, to: '/purchase/cylinders' },
  ].filter((p) => p.count > 0);

  // Money received: all, only cash, or only online (everything that is not cash)
  const received = totals.received_by_method || {};
  const cashReceived = Number(received.cash || 0);
  const onlineReceived = Number(totals.received || 0) - cashReceived;
  const receivedView = {
    all: { label: 'All', value: totals.received, hint: `Cash ${fmt(cashReceived)} · Online ${fmt(onlineReceived)}` },
    cash: { label: 'Cash', value: cashReceived, hint: `Cash in ${cfg.label.toLowerCase()}` },
    online: {
      label: 'Online',
      value: onlineReceived,
      hint: PAYMENT_METHODS.filter((m) => m.value !== 'cash' && received[m.value])
        .map((m) => `${m.label} ${fmt(received[m.value])}`)
        .join(' · ') || 'No online payment',
    },
  };

  const gridStroke = isDark ? '#1f2937' : '#e2e8f0';
  const axisColor = isDark ? '#64748b' : '#94a3b8';
  const tooltipStyle = {
    background: isDark ? '#0b0f19' : '#ffffff',
    border: `1px solid ${isDark ? '#1f2937' : '#e2e8f0'}`,
    borderRadius: 12,
    fontSize: 12,
    fontWeight: 600,
    boxShadow: '0 8px 24px rgba(0,0,0,0.12)'
  };

  const todayLabel = new Date().toLocaleDateString('en-PK', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="w-full space-y-5 pb-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{todayLabel}</p>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white mt-0.5">Dashboard</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
            Sales, purchases, expenses, money owed and cylinders at a glance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* A customer with a balance who came only to pay */}
          {can('customers.view') && can('customer-payments.create') && (<button onClick={() => navigate('/customers?receive=1')}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-600 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm whitespace-nowrap cursor-pointer">
            <FaHandHoldingUsd /> Receive Payment
          </button>)}
          {/* {can('expenses.create') && (<button onClick={() => navigate('/expense')}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-bold text-xs shadow-sm whitespace-nowrap cursor-pointer">
            <FaWallet /> Add Expense
          </button>)} */}
          {canAny('gas-purchases.create', 'cylinder-purchases.create') && (<button onClick={() => navigate('/purchase')}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-bold text-xs shadow-sm whitespace-nowrap cursor-pointer">
            <FaShoppingBag /> Purchase Stock
          </button>)}
          {can('gas-sales.view') && (<button onClick={() => navigate('/sales/gas')}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-amber-500 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-sm whitespace-nowrap cursor-pointer">
            <FaFire /> Parchun Sale
          </button>)}
          {canAny('cylinder-sales.create', 'gas-sales.create') && (<button onClick={() => navigate('/sales')} className="btn-primary flex-1 sm:flex-initial gap-2 !px-5 !py-2.5 !text-xs !font-black whitespace-nowrap">
            <FaPlus className="text-[10px]" /> New Sale
          </button>)}
        </div>
      </div>

      {/* Reminder: purchases waiting for a price */}
      {pendingPrice.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-sm text-amber-800 dark:text-amber-300">
          <span className="font-semibold">Stock added without price. Please set the price:</span>
          {pendingPrice.map((p) => (
            <Link key={p.label} to={p.to} className="font-bold underline hover:no-underline">
              {p.count} {p.label} purchase{p.count > 1 ? 's' : ''}
            </Link>
          ))}
        </div>
      )}

      {/* Period + branch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60">
            {Object.entries(PERIODS).map(([id, p]) => (
              <button key={id} onClick={() => setPeriod(id)}
                className={`px-4 py-2 text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer ${period === id ? 'bg-[#9B1C1C] text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>
                {p.label}
              </button>
            ))}
          </div>
          <select value={branchId} onChange={(e) => setBranchId(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none cursor-pointer">
            <option value="">All branches</option>
            {shops.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
          {loading ? 'Loading...' : <>Figures below are for <span className="font-bold text-slate-700 dark:text-slate-200">{cfg.label.toLowerCase()}</span>.</>}
        </p>
      </div>

      {/* Money for the period */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <StatCard to="/sales" icon={FaShoppingCart} tone="emerald" label="Sales" value={money(totals.sales)}
          hint={`${totals.sales_count || 0} bills · parchun ${fmt(totals.gas_sales)}`}>
          {gasKg('Gas sold', totals.sales_kg)}
        </StatCard>
        <StatCard to="/purchase" icon={FaShoppingBag} tone="blue" label="Purchases" value={money(totals.purchases)}
          hint={`${totals.purchases_count || 0} invoices`}>
          {gasKg('Gas bought', totals.purchases_kg)}
        </StatCard>
        <StatCard to="/expense" icon={FaWallet} tone="amber" label="Expenses" value={money(totals.expenses)}
          hint={`${totals.expenses_count || 0} entries`} />
        <StatCard
          icon={net >= 0 ? FaCheckCircle : FaExclamationCircle}
          tone={net >= 0 ? 'emerald' : 'rose'}
          label="Net"
          value={data ? `${net < 0 ? '−' : ''}${fmt(Math.abs(net))}` : '…'}
          valueClass={net < 0 ? 'text-rose-600 dark:text-rose-400' : undefined}
          hint="Sales − purchases − expenses"
        />
      </div>

      {/* What is owed now */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <StatCard to="/customers" icon={FaReceipt} tone="rose" label="Customers owe us" value={money(owed.receivable)}
          hint={`${stock.pending_empties || 0} empty cylinders not returned`} />
        <StatCard to="/suppliers" icon={FaTruck} tone="blue" label="We owe suppliers" value={money(owed.payable)} hint="Supplier ledger" />
        <StatCard icon={FaHandHoldingUsd} tone="emerald" label="Money received" value={money(receivedView[receivedFilter].value)}
          hint={data ? receivedView[receivedFilter].hint : undefined}>
          <div className="inline-flex gap-0.5 mt-2 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
            {Object.entries(receivedView).map(([id, v]) => (
              <button key={id} type="button" onClick={() => setReceivedFilter(id)} aria-pressed={receivedFilter === id}
                className={`px-2 sm:px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                  receivedFilter === id ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}>
                {v.label}
              </button>
            ))}
          </div>
        </StatCard>
        <StatCard to="/customers" icon={FaUsers} tone="indigo" label="Customers" value={data ? data.counts.customers : "…"}
          hint={`${data?.counts?.branches ?? 0} branches`} />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Panel className="xl:col-span-2" title="Money in & out" subtitle={cfg.chartHint}
          action={
            <div className="flex flex-wrap items-center gap-3">
              {SERIES.map((s) => (
                <span key={s.key} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-sm" style={{ background: s.color }} />
                  {s.label}
                </span>
              ))}
            </div>
          }
        >
          {hasChartData ? (
            <div className="h-[280px] -ml-3">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chart} margin={{ top: 8, right: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis dataKey="name" stroke={axisColor} fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis stroke={axisColor} fontSize={11} tickLine={false} axisLine={false} tickFormatter={compact} width={48} />
                  <Tooltip
                    cursor={{ stroke: axisColor, strokeDasharray: '4 4' }}
                    contentStyle={tooltipStyle}
                    labelStyle={{ color: isDark ? '#e2e8f0' : '#0f172a', fontWeight: 800, marginBottom: 4 }}
                    formatter={(val, name) => [fmt(val), SERIES.find((s) => s.key === name)?.label || name]}
                  />
                  {SERIES.map((s) => (
                    <Line key={s.key} type="monotone" dataKey={s.key} stroke={s.color} strokeWidth={2} dot={{ r: 3, strokeWidth: 0, fill: s.color }} activeDot={{ r: 5 }} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={FaChartLine} title="No activity in this period"
              text="Sales, purchases and expenses you record will be charted here." />
          )}
        </Panel>

        <Panel title="Our cylinders" subtitle="Where they are right now"
          action={<Link to="/cylinders" className="text-[11px] font-bold text-[#9B1C1C] dark:text-red-300 hover:underline whitespace-nowrap">Stock</Link>}>
          {fleetTotal === 0 ? (
            <EmptyState icon={FaBoxes} title="No cylinders yet" text="Add opening stock to see your cylinders here." />
          ) : (
            <>
              <div className="relative h-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={fleet} dataKey="value" nameKey="label" innerRadius={58} outerRadius={80} paddingAngle={3} stroke="none">
                      {fleet.map((s) => (
                        <Cell key={s.key} fill={s.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} itemStyle={{ color: isDark ? '#e2e8f0' : '#0f172a' }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">{fleetTotal}</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">cylinders</span>
                </div>
              </div>
              <ul className="mt-3 space-y-2">
                {fleet.map((s) => (
                  <li key={s.key} className="flex items-center gap-2.5 text-xs">
                    <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: s.color }} />
                    <span className="flex-1 font-semibold text-slate-600 dark:text-slate-300">{s.label}</span>
                    <span className="font-black text-slate-900 dark:text-white tabular-nums">{s.value}</span>
                    <span className="w-10 text-right text-[11px] font-semibold text-slate-400 tabular-nums">
                      {Math.round((s.value / fleetTotal) * 100)}%
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[11px] text-slate-500">Stock value: <strong>{fmt(stock.value)}</strong></p>
            </>
          )}
        </Panel>
      </div>

      {/* Day Book: branch closes the day, manager approves (replaces the old recent activity list) */}
      {canAny('day-book.view', 'day-book.close', 'day-book.approve') && <DayBookSection />}
    </div>
  );
};

export default Dashboard;
