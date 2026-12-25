import React, { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { FaArrowLeft, FaChartLine, FaEdit, FaGasPump, FaHandHoldingUsd, FaPlus, FaTrash, FaTruck, FaUserClock, FaWallet } from 'react-icons/fa';
import CardTable from '../common/CardTable';
import { Badge, EmptyState, Panel, StatCard, TONE, fmt, toolbarInputCls } from '../common/ui';
import { can } from '../../utils/permissions';
import { EXPENSE_KINDS, dayLabel, documentText, documentTone, kindInfo, monthLabel, typeLabel, vehicleAPI } from '../../features/vehicles/vehicleAPI';
import VehicleEarnings from './VehicleEarnings';
import VehicleExpenseForm from './VehicleExpenseForm';
import VehicleIncomeForm from './VehicleIncomeForm';
import VehicleLedger from './VehicleLedger';
import VehicleForm from './VehicleForm';
import { PERIODS, inRange, rangeOf, totalsOf } from './period';

const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';
const outlineBtn = 'flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-bold cursor-pointer whitespace-nowrap';

/** What the expense is about, in one short line */
const details = (e) => {
  const parts = [];
  if (e.kind === 'fuel') {
    if (e.litres !== null) parts.push(`${Number(e.litres)} litres`);
    if (e.meter_reading !== null) parts.push(`meter ${Number(e.meter_reading).toLocaleString('en-US')} km`);
  }
  if (e.title) parts.push(e.title);
  if (e.kind === 'salary' && e.salary_month) parts.push(`Salary of ${monthLabel(e.salary_month)}`);
  if (e.kind === 'document' && e.expires_on) parts.push(`valid until ${dayLabel(e.expires_on)}`);
  if (e.vendor) parts.push(e.vendor);
  return parts.join(' · ') || '-';
};

const TABS = [
  { id: 'trips', label: 'Trips' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'ledger', label: 'Ledger' },
];

/** One vehicle: what it earned and cost, its ledger, earnings, expenses and documents */
const VehicleDetail = ({ id, onBack }) => {
  const [vehicle, setVehicle] = useState(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState('trips');
  const [adding, setAdding] = useState(false);          // new earning
  const [expenseForm, setExpenseForm] = useState(null); // { expense } ('expense' null = new)
  const [kindFilter, setKindFilter] = useState('');
  const [period, setPeriod] = useState('all'); // one date filter for the whole page
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const range = useMemo(() => rangeOf(period, from, to), [period, from, to]);
  const filtered = Boolean(range.from || range.to);

  const load = useCallback(() => vehicleAPI.getById(id)
    .then((res) => setVehicle(res.data))
    .catch(() => setFailed(true)), [id]); // message shown by interceptor
  useEffect(() => {
    load();
  }, [load]);

  const periodExpenses = useMemo(() => (vehicle?.expenses || []).filter((e) => inRange(e.expense_date, range)), [vehicle, range]);
  const periodTrips = useMemo(() => (vehicle?.incomes || []).filter((i) => inRange(i.income_date, range)), [vehicle, range]);
  const shown = useMemo(() => periodExpenses.filter((e) => !kindFilter || e.kind === kindFilter), [periodExpenses, kindFilter]);
  const shownTotal = shown.reduce((sum, e) => sum + Number(e.amount), 0);

  const back = (
    <button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-sm font-bold text-[#9B1C1C] dark:text-red-400 hover:underline cursor-pointer">
      <FaArrowLeft size={11} /> All vehicles
    </button>
  );
  if (!vehicle) {
    return (
      <div className="space-y-6">
        {back}
        <p className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">{failed ? 'Could not open this vehicle.' : 'Loading vehicle...'}</p>
      </div>
    );
  }

  const { documents } = vehicle;
  // All time comes from the server, a period is worked out from its trips and expenses
  const totals = filtered ? totalsOf(vehicle, periodTrips, periodExpenses, range) : vehicle;
  const { fuel, by_kind: byKind } = totals;
  const canAdd = can('vehicles.create');

  const deleteVehicle = async () => {
    if (!window.confirm(`Delete ${vehicle.name}?`)) return;
    try {
      toast.success((await vehicleAPI.delete(id)).message);
      onBack();
    } catch {
      // shown by interceptor
    }
  };

  const deleteExpense = async (e) => {
    if (!window.confirm(`Delete this ${kindInfo(e.kind).label} expense of ${fmt(e.amount)}?`)) return;
    try {
      toast.success((await vehicleAPI.deleteExpense(e.id)).message);
      load();
    } catch {
      // shown by interceptor
    }
  };

  return (
    <div className="space-y-6 fade-in-up">
      {back}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 !mt-2">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight break-words">
            {vehicle.name} <span className="text-slate-400 font-bold">· {vehicle.plate_number}</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">
            {typeLabel(vehicle.type)}
            {vehicle.driver_name ? ` · Driver ${vehicle.driver_name}${vehicle.driver_phone ? ` (${vehicle.driver_phone})` : ''}` : ''}
            {vehicle.purchase_date ? ` · Bought ${dayLabel(vehicle.purchase_date)}` : ''}
            {vehicle.note ? ` · ${vehicle.note}` : ''}
            {!vehicle.status && ' · Not in use'}
          </p>
        </div>
        <div className="page-actions">
          {canAdd && (
            <button onClick={() => setAdding(true)} className="btn-primary flex items-center gap-2 text-sm cursor-pointer whitespace-nowrap">
              <FaPlus size={12} /> Add Trip
            </button>
          )}
          {canAdd && (
            <button onClick={() => setExpenseForm({ expense: null })} className={`${outlineBtn} border-[#9B1C1C] text-[#9B1C1C] dark:border-red-800 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40`}>
              <FaPlus size={12} /> Add Expense
            </button>
          )}
          {can('vehicles.update') && (
            <button onClick={() => setEditing(true)} className={`${outlineBtn} border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800`}>
              <FaEdit size={12} /> Edit
            </button>
          )}
          {can('vehicles.delete') && vehicle.expense_count === 0 && vehicle.income_count === 0 && (
            <button onClick={deleteVehicle} className={`${outlineBtn} border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40`}>
              <FaTrash size={12} /> Delete
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60">
          {PERIODS.map((p) => (
            <button key={p.id} type="button" onClick={() => setPeriod(p.id)} aria-pressed={period === p.id}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer ${
                period === p.id ? 'bg-[#9B1C1C] text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}>
              {p.label}
            </button>
          ))}
        </div>
        {period === 'custom' && (
          <>
            <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} title="From" className={toolbarInputCls} />
            <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} title="To" className={toolbarInputCls} />
          </>
        )}
        {filtered && <span className="text-xs font-bold text-slate-500 dark:text-slate-400">{range.from ? dayLabel(range.from) : 'Start'} - {range.to ? dayLabel(range.to) : 'today'}</span>}
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
        <StatCard icon={FaHandHoldingUsd} tone="emerald" valueClass="sm:!text-xl" label="Earned" value={fmt(totals.earned)} hint={`Received ${fmt(totals.received)}`} />
        <StatCard icon={FaWallet} tone="amber" valueClass="sm:!text-xl" label="Spent" value={fmt(totals.total_spent)} hint={filtered ? 'In these dates' : `This month ${fmt(vehicle.this_month)}`} />
        <StatCard icon={FaChartLine} tone={totals.profit < 0 ? 'rose' : 'emerald'} valueClass="sm:!text-xl" label={totals.profit < 0 ? 'Loss' : 'Profit'} value={fmt(Math.abs(totals.profit))} hint="Earned minus spent" />
        <StatCard icon={FaUserClock} tone={totals.udhaar > 0 ? 'rose' : 'emerald'} valueClass="sm:!text-xl" label="Udhaar to receive" value={fmt(totals.udhaar)} hint={`Cash balance ${fmt(totals.cash_balance)}`} />
        <StatCard icon={FaTruck} tone="indigo" valueClass="sm:!text-xl" label="Total cost" value={fmt(vehicle.total_cost)} hint={`Price ${fmt(vehicle.purchase_price)} + spent (all time)`} />
        <StatCard icon={FaGasPump} tone="slate" valueClass="sm:!text-xl" label="Average" value={fuel.average ? `${fuel.average} km/litre` : '-'}
          hint={fuel.average ? `Fuel ${fmt(fuel.cost_per_km)} per km` : 'Needs two fuel entries with the meter'} />
      </div>

      {/* What the money was spent on */}
      <div className="flex flex-wrap gap-2">
        {EXPENSE_KINDS.map((k) => (
          <button key={k.value} type="button" onClick={() => { setKindFilter(kindFilter === k.value ? '' : k.value); setTab('expenses'); }} title="Show only this kind"
            className={`px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${TONE[k.tone].badge} ${kindFilter === k.value ? 'ring-2 ring-[#9B1C1C]/40' : ''}`}>
            {k.label}: {fmt(byKind[k.value])}
          </button>
        ))}
      </div>

      {documents.length > 0 && (
        <Panel title="Documents" subtitle="The newest entry of each document">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {documents.map((d) => (
              <div key={d.title} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{d.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Until {dayLabel(d.expires_on)}</p>
                </div>
                <Badge tone={documentTone(d)}>{documentText(d)}</Badge>
              </div>
            ))}
          </div>
        </Panel>
      )}

      <div className="inline-flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60">
        {TABS.map((t) => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)} aria-pressed={tab === t.id}
            className={`px-4 py-2 text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer ${
              tab === t.id ? 'bg-[#9B1C1C] text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto !mt-3">
        {tab === 'ledger' && <VehicleLedger vehicle={vehicle} range={range} onChanged={load} />}
        {tab === 'trips' && <VehicleEarnings vehicle={{ ...vehicle, incomes: periodTrips }} filtered={filtered} onChanged={load} />}
        {tab === 'expenses' && (
        <>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-sm font-black">Expenses <span className="text-slate-400 font-bold">· {fmt(shownTotal)}</span></h2>
          <div className="flex flex-col sm:flex-row gap-2">
            <select value={kindFilter} onChange={(e) => setKindFilter(e.target.value)} title="Kind" className={`${toolbarInputCls} cursor-pointer`}>
              <option value="">All kinds</option>
              {EXPENSE_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </select>
            {kindFilter && (
              <button type="button" onClick={() => setKindFilter('')} className="text-xs font-bold text-rose-600 dark:text-rose-400 cursor-pointer">Clear</button>
            )}
          </div>
        </div>
        {shown.length === 0 ? (
          <EmptyState icon={FaWallet} title={vehicle.expense_count ? 'No expense found' : 'No expense yet'}
            text={vehicle.expense_count ? 'Try another kind or date.' : 'Press Add Expense for fuel, repair, documents or the driver salary.'} />
        ) : (
          <CardTable className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className={thClass}>Date</th>
                <th className={thClass}>Kind</th>
                <th className={thClass}>Details</th>
                <th className={`${thClass} text-right`}>Amount</th>
                <th className={`${thClass} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {shown.map((e) => (
                <tr key={e.id}>
                  <td className={`${tdClass} whitespace-nowrap`}>{dayLabel(e.expense_date)}</td>
                  <td className={tdClass}><Badge tone={kindInfo(e.kind).tone}>{kindInfo(e.kind).label}</Badge></td>
                  <td className={`${tdClass} !whitespace-normal`}>
                    {details(e)}
                    {e.vehicle_income_id && <span className="ml-2"><Badge tone="slate">Trip</Badge></span>}
                    {e.note && <p className="text-xs text-slate-400">{e.note}</p>}
                  </td>
                  <td className={`${tdClass} text-right font-bold whitespace-nowrap`}>{fmt(e.amount)}</td>
                  <td className={tdClass}>
                    <div className="flex items-center justify-end gap-1.5">
                      {can('vehicles.update') && (
                        <button onClick={() => setExpenseForm({ expense: e })} title="Edit" aria-label="Edit expense"
                          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                          <FaEdit size={12} />
                        </button>
                      )}
                      {can('vehicles.delete') && (
                        <button onClick={() => deleteExpense(e)} title="Delete" aria-label="Delete expense"
                          className="p-2 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer">
                          <FaTrash size={12} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </CardTable>
        )}
        </>
        )}
      </div>

      {adding && <VehicleIncomeForm vehicle={vehicle} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); load(); }} />}

      {editing && <VehicleForm vehicle={vehicle} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); load(); }} />}
      {expenseForm && (
        <VehicleExpenseForm vehicle={vehicle} expense={expenseForm.expense} onClose={() => setExpenseForm(null)} onSaved={() => { setExpenseForm(null); load(); }} />
      )}
    </div>
  );
};

export default VehicleDetail;
