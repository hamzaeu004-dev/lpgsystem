import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { FaBalanceScale, FaEdit, FaMoneyBillWave, FaPlus, FaSearch, FaTag, FaTint, FaTrash } from 'react-icons/fa';
import CardTable from '../common/CardTable';
import ExcelButton from '../common/ExcelButton';
import { StatCard } from '../common/ui';
import { can } from '../../utils/permissions';
import { formatCurrency } from '../../utils/helpers';
import { downloadExcel, xNum, xText, fileDate } from '../../utils/excel';
import { milkAPI } from '../../features/milk/milkAPI';
import MilkEntryForm from './MilkEntryForm';
import MilkRatesForm from './MilkRatesForm';
import { ListMessage, PageHead } from './MilkParts';
import {
  MILK_TYPES, dateLabel, deleteBtnClass, editBtnClass, filterClass, kg, methodLabel, outlineBtnClass,
  shiftLabel, tableBoxClass, tdClass, thClass, today, typeLabel,
} from './milkHelpers';

/**
 * Milk Sale page (page="sale", with the spoiled milk list) and Milk Purchase page (page="purchase").
 */
const MilkEntries = ({ page }) => {
  const { shops } = useSelector((state) => state.shops);
  const perm = page === 'sale' ? 'milk-sales' : 'milk-purchases';

  const [kind, setKind] = useState(page); // the sale page can also show 'waste'
  const [filters, setFilters] = useState(() => ({ branch_id: '', milk_type: '', from: today(), to: today() }));
  const [search, setSearch] = useState('');
  const [data, setData] = useState(null);
  const [formFor, setFormFor] = useState(null); // { kind, entry }
  const [ratesOpen, setRatesOpen] = useState(false);

  const load = useCallback(() => {
    let active = true;
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''));
    milkAPI.getEntries(kind, params)
      .then((res) => active && setData(res.data))
      .catch(() => active && setData((d) => d || { entries: [], summary: {}, stock: {} }));
    return () => {
      active = false;
    };
  }, [kind, filters]);

  useEffect(() => load(), [load]);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const list = data?.entries || [];
    if (!term) return list;
    return list.filter((e) => [e.ref, e.party?.name || 'walk-in', e.party?.phone, e.note].some((v) => (v || '').toLowerCase().includes(term)));
  }, [data, search]);

  const setFilter = (key, value) => setFilters((f) => ({ ...f, [key]: value }));
  const switchKind = (next) => {
    if (next === kind) return;
    setData(null);
    setKind(next);
  };

  const remove = async (entry) => {
    if (!window.confirm(`Delete ${entry.ref} (${kg(entry.quantity_kg)})?`)) return;
    try {
      const res = await milkAPI.deleteEntry(kind, entry.id);
      toast.success(res.message);
      load();
    } catch {
      // shown by interceptor
    }
  };

  const isMoney = kind !== 'waste';
  const paidOf = (e) => Number(e.payment?.amount) || 0;
  const dueOf = (e) => Math.round((Number(e.total_amount) - paidOf(e)) * 100) / 100;
  const partyOf = (e) => e.party?.name || 'Walk-in';

  const exportExcel = () =>
    downloadExcel(`milk-${kind}-${fileDate()}`, [{
      name: `Milk ${kind}`,
      columns: [
        xText('No', (e) => e.ref),
        xText('Date', (e) => e.entry_date),
        xText('Time', (e) => shiftLabel(e.shift)),
        xText('Branch', (e) => e.branch?.name),
        ...(isMoney ? [xText(kind === 'purchase' ? 'Supplier' : 'Customer', partyOf)] : []),
        xText('Milk', (e) => typeLabel(e.milk_type)),
        xNum('Kg', (e) => Number(e.quantity_kg)),
        ...(isMoney
          ? [xNum('Rate', (e) => Number(e.rate)), xNum('Bill', (e) => Number(e.total_amount)), xNum('Paid', paidOf), xNum('Unpaid', dueOf)]
          : []),
        xText('Note', (e) => e.note),
      ],
      rows,
    }]);

  const canEdit = can(`${perm}.update`);
  const canDelete = can(`${perm}.delete`);
  const summary = data?.summary || {};

  return (
    <div className="space-y-6 fade-in-up">
      <PageHead
        title={page === 'sale' ? 'Milk Sale' : 'Milk Purchase'}
        text={page === 'sale' ? 'Milk sold by kg, cash or monthly account' : 'Milk bought from suppliers by kg'}
      >
        <ExcelButton onExport={exportExcel} count={rows.length} />
        {page === 'sale' && canEdit && (
          <button onClick={() => setRatesOpen(true)} className={outlineBtnClass}><FaTag size={12} /> Rates</button>
        )}
        {page === 'sale' && can('milk-sales.create') && (
          <button onClick={() => setFormFor({ kind: 'waste' })} className={outlineBtnClass}><FaTint size={12} /> Add Spoiled</button>
        )}
        {can(`${perm}.create`) && (
          <button onClick={() => setFormFor({ kind: page })} className="btn-primary flex items-center gap-2 text-sm cursor-pointer whitespace-nowrap">
            <FaPlus size={12} /> {page === 'sale' ? 'New Sale' : 'New Purchase'}
          </button>
        )}
      </PageHead>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <StatCard icon={FaTint} tone="blue" label="Cow milk left" value={kg(data?.stock?.cow)} hint="In stock now" />
        <StatCard icon={FaTint} tone="indigo" label="Buffalo milk left" value={kg(data?.stock?.buffalo)} hint="In stock now" />
        <StatCard icon={FaBalanceScale} tone="slate" label={{ sale: 'Milk sold', purchase: 'Milk bought', waste: 'Milk spoiled' }[kind]}
          value={kg(summary.total_kg)} hint="Selected dates" />
        {isMoney && (
          <StatCard icon={FaMoneyBillWave} tone="emerald" label={kind === 'sale' ? 'Sale amount' : 'Purchase amount'}
            value={formatCurrency(summary.total_amount || 0)} hint={`Unpaid ${formatCurrency(summary.total_due || 0)}`} />
        )}
      </div>

      {page === 'sale' && (
        <div className="flex gap-2">
          {[['sale', 'Sales'], ['waste', 'Spoiled milk']].map(([value, label]) => (
            <button key={value} onClick={() => switchKind(value)}
              className={`px-4 py-2 rounded-xl text-sm font-bold border cursor-pointer ${
                kind === value
                  ? 'bg-[#9B1C1C] border-[#9B1C1C] text-white'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}>
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="filter-bar flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-auto">
          <FaSearch className="absolute left-3.5 top-3 text-slate-400" size={14} />
          <input type="text" placeholder="Search name or number..." value={search} onChange={(e) => setSearch(e.target.value)}
            className={`${filterClass} !pl-10 w-full sm:w-64`} />
        </div>
        {shops.length > 1 && (
          <select value={filters.branch_id} onChange={(e) => setFilter('branch_id', e.target.value)} className={`${filterClass} cursor-pointer`}>
            <option value="">All branches</option>
            {shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
        <select value={filters.milk_type} onChange={(e) => setFilter('milk_type', e.target.value)} className={`${filterClass} cursor-pointer`}>
          <option value="">Cow and buffalo</option>
          {MILK_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <input type="date" title="From date" value={filters.from} max={filters.to || undefined} onChange={(e) => setFilter('from', e.target.value)} className={filterClass} />
        <input type="date" title="To date" value={filters.to} min={filters.from || undefined} onChange={(e) => setFilter('to', e.target.value)} className={filterClass} />
      </div>

      {!data || rows.length === 0 ? (
        <ListMessage loading={!data} title="No Entries Found" text="Nothing on the selected dates. Change the dates to see older entries." />
      ) : (
        <div className={tableBoxClass}>
          <CardTable className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className={thClass}>No</th>
                <th className={thClass}>Date</th>
                {isMoney && <th className={thClass}>{kind === 'purchase' ? 'Supplier' : 'Customer'}</th>}
                <th className={thClass}>Milk</th>
                <th className={`${thClass} text-right`}>Kg</th>
                {isMoney && <th className={`${thClass} text-right`}>Rate</th>}
                {isMoney && <th className={`${thClass} text-right`}>Bill</th>}
                {isMoney && <th className={`${thClass} text-right`}>Paid</th>}
                {isMoney && <th className={`${thClass} text-right`}>Unpaid</th>}
                {!isMoney && <th className={thClass}>Reason</th>}
                {(canEdit || canDelete) && <th className={`${thClass} text-right`}>Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((e) => (
                <tr key={e.id}>
                  <td className={`${tdClass} font-bold whitespace-nowrap`}>{e.ref}</td>
                  <td className={tdClass}>
                    <div className="whitespace-nowrap">{dateLabel(e.entry_date)}</div>
                    <div className="text-xs text-slate-400">{[shiftLabel(e.shift), shops.length > 1 && e.branch?.name].filter(Boolean).join(' · ')}</div>
                  </td>
                  {isMoney && (
                    <td className={tdClass}>
                      <div className="font-semibold">{partyOf(e)}</div>
                      {e.note && <div className="text-xs text-slate-400">{e.note}</div>}
                    </td>
                  )}
                  <td className={tdClass}>{typeLabel(e.milk_type)}</td>
                  <td className={`${tdClass} text-right whitespace-nowrap font-semibold`}>{kg(e.quantity_kg)}</td>
                  {isMoney && <td className={`${tdClass} text-right`}>{formatCurrency(Number(e.rate))}</td>}
                  {isMoney && <td className={`${tdClass} text-right font-bold`}>{formatCurrency(Number(e.total_amount))}</td>}
                  {isMoney && (
                    <td className={`${tdClass} text-right text-emerald-600 dark:text-emerald-400`}>
                      {formatCurrency(paidOf(e))}
                      {e.payment && e.payment.payment_method !== 'cash' && <div className="text-xs text-slate-400">{methodLabel(e.payment.payment_method)}</div>}
                    </td>
                  )}
                  {isMoney && <td className={`${tdClass} text-right ${dueOf(e) > 0 ? 'font-bold text-rose-600 dark:text-rose-400' : ''}`}>{formatCurrency(dueOf(e))}</td>}
                  {!isMoney && <td className={tdClass}>{e.note || '-'}</td>}
                  {(canEdit || canDelete) && (
                    <td className={tdClass}>
                      <div className="flex items-center justify-end gap-1.5">
                        {canEdit && <button onClick={() => setFormFor({ kind, entry: e })} title="Edit" className={editBtnClass}><FaEdit size={12} /></button>}
                        {canDelete && <button onClick={() => remove(e)} title="Delete" className={deleteBtnClass}><FaTrash size={12} /></button>}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </CardTable>
        </div>
      )}

      {formFor && (
        <MilkEntryForm kind={formFor.kind} entry={formFor.entry} branchId={filters.branch_id}
          onClose={() => setFormFor(null)}
          onSaved={() => {
            setFormFor(null);
            load();
          }} />
      )}
      {ratesOpen && <MilkRatesForm onClose={() => setRatesOpen(false)} />}
    </div>
  );
};

export default MilkEntries;
