import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { FaArrowRight, FaEdit, FaPlus, FaSearch, FaTrash } from 'react-icons/fa';
import ExcelButton from '../common/ExcelButton';
import CardTable from '../common/CardTable';
import { Badge, fmt } from '../common/ui';
import CashEntryForm from '../cashEntries/CashEntryForm';
import { cashEntryAPI, partyName } from '../../features/cashEntries/cashEntryAPI';
import { downloadExcel, fileDate, xNum, xText } from '../../utils/excel';
import { can } from '../../utils/permissions';

const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';
const filterClass =
  'px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none';
const iconBtnClass = 'p-2 rounded-lg border cursor-pointer transition-colors';

const KIND = {
  in: { label: 'In', tone: 'emerald', amount: 'text-emerald-600 dark:text-emerald-400' },
  out: { label: 'Out', tone: 'rose', amount: 'text-rose-600 dark:text-rose-400' },
  transfer: { label: 'Branch to Branch', tone: 'blue', amount: 'text-blue-600 dark:text-blue-400' },
};
const emptyFilters = { branch_id: '', from: '', to: '' };
const emptyData = { entries: [], summary: {}, people: [], branches: [] };
const fromTo = (e) => (e.kind === 'transfer' ? `${e.branch?.name} to ${e.to_branch?.name}` : partyName(e));

/** Cash that is not a sale, payment or expense: people, home, bank and branch to branch. It shows in the Day Book. */
const CashEntries = () => {
  const { shops } = useSelector((state) => state.shops);
  const [filters, setFilters] = useState(emptyFilters);
  const [searchTerm, setSearchTerm] = useState('');
  const [data, setData] = useState(emptyData);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null); // null = closed, { entry, preset } = open

  const load = useCallback(() => {
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ''));
    setLoading(true);
    cashEntryAPI.getAll(params)
      .then((res) => setData(res.data))
      .catch(() => setData(emptyData)) // message shown by interceptor
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return data.entries;
    return data.entries.filter((e) => fromTo(e).toLowerCase().includes(term) || (e.note || '').toLowerCase().includes(term));
  }, [data.entries, searchTerm]);

  const setFilter = (key, value) => setFilters((f) => ({ ...f, [key]: value }));
  const owing = data.people.filter((p) => Math.abs(p.balance) >= 0.01);

  // Open the form ready to settle a person's balance
  const settle = (p) =>
    setForm({
      entry: null,
      preset: {
        kind: p.balance > 0 ? 'out' : 'in',
        party: 'person',
        person_name: p.name,
        amount: Math.abs(p.balance),
        ...(filters.branch_id ? { branch_id: Number(filters.branch_id) } : {}),
      },
    });

  const handleDelete = async (entry) => {
    if (!window.confirm(`Delete this entry?\n${KIND[entry.kind].label} · ${fromTo(entry)} · ${fmt(entry.amount)}`)) return;
    try {
      await cashEntryAPI.delete(entry.id);
      toast.success('Cash entry deleted.');
      load();
    } catch {
      // shown by interceptor
    }
  };

  const exportExcel = () =>
    downloadExcel(`cash-in-out-${fileDate()}`, [
      {
        name: 'Cash In Out',
        columns: [
          xText('Date', (e) => e.entry_date),
          xText('Type', (e) => KIND[e.kind].label),
          xText('Branch', (e) => e.branch?.name),
          xText('From / To', fromTo),
          xText('Note', (e) => e.note),
          xNum('Amount', (e) => Number(e.amount)),
        ],
        rows: visible,
      },
      {
        name: 'People',
        columns: [
          xText('Name', (p) => p.name),
          xNum('Received', (p) => p.received),
          xNum('Given', (p) => p.given),
          xNum('Balance', (p) => p.balance),
        ],
        rows: data.people,
      },
    ]);

  const cards = [
    { label: 'Cash In', value: data.summary.total_in, tone: KIND.in.amount },
    { label: 'Cash Out', value: data.summary.total_out, tone: KIND.out.amount },
    { label: 'Branch to Branch', value: data.summary.total_transfer, tone: KIND.transfer.amount },
  ];

  return (
    <div className="space-y-6 fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">Cash In / Out</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">
            Cash from or to a person, home, bank or another branch. It goes into the Day Book, not into sales or expenses.
          </p>
        </div>
        <div className="page-actions">
          <ExcelButton onExport={exportExcel} count={visible.length} />
          {can('cash-entries.create') && (
            <button onClick={() => setForm({ entry: null, preset: filters.branch_id ? { branch_id: Number(filters.branch_id) } : {} })}
              className="btn-primary flex items-center space-x-2 text-sm cursor-pointer">
              <FaPlus size={12} />
              <span>New Entry</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="filter-bar flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-auto">
          <FaSearch className="absolute left-3.5 top-3 text-slate-400 dark:text-slate-500" size={14} />
          <input type="text" placeholder="Search name or note..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
            className={`${filterClass} !pl-10 w-full sm:w-64`} />
        </div>
        {shops.length > 1 && (
          <select value={filters.branch_id} onChange={(e) => setFilter('branch_id', e.target.value)} className={`${filterClass} cursor-pointer`}>
            <option value="">All branches</option>
            {shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
        <input type="date" value={filters.from} onChange={(e) => setFilter('from', e.target.value)} className={filterClass} title="From date" />
        <input type="date" value={filters.to} onChange={(e) => setFilter('to', e.target.value)} className={filterClass} title="To date" />
        {(searchTerm || Object.values(filters).some(Boolean)) && (
          <button onClick={() => { setFilters(emptyFilters); setSearchTerm(''); }}
            className="text-sm font-bold text-[#9B1C1C] dark:text-red-400 hover:underline cursor-pointer">
            Clear
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {cards.map((c) => (
          <div key={c.label} className="card-premium">
            <p className="text-xs text-slate-400 font-bold uppercase">{c.label}</p>
            <p className={`text-2xl font-black mt-1 ${c.tone}`}>{fmt(c.value || 0)}</p>
          </div>
        ))}
      </div>

      {/* Who still has to be paid back, or has to pay back (all dates) */}
      {owing.length > 0 && (
        <div className="card-premium">
          <p className="text-xs text-slate-400 font-bold uppercase">Balance with people · all dates</p>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {owing.map((p) => (
              <div key={p.name} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-3">
                <div className="min-w-0">
                  <button type="button" onClick={() => setSearchTerm(p.name)} title="Show the entries of this person"
                    className="block max-w-full truncate text-sm font-bold text-slate-900 dark:text-white underline decoration-dotted cursor-pointer">
                    {p.name}
                  </button>
                  <p className={`text-xs font-bold ${p.balance > 0 ? KIND.out.amount : KIND.in.amount}`}>
                    {fmt(Math.abs(p.balance))} {p.balance > 0 ? 'to give back' : 'to get back'}
                  </p>
                </div>
                {can('cash-entries.create') && (
                  <button type="button" onClick={() => settle(p)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap">
                    {p.balance > 0 ? 'Give back' : 'Received'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* List */}
      {loading && data.entries.length === 0 ? (
        <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">Loading cash entries...</div>
      ) : visible.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
          <h3 className="text-lg font-black text-slate-900 dark:text-white">No Cash Entries</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {data.entries.length ? 'Try another search.' : 'Click "New Entry" to record cash that came in or went out.'}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <CardTable className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className={thClass}>Date</th>
                <th className={thClass}>Type</th>
                <th className={thClass}>Branch</th>
                <th className={thClass}>From / To</th>
                <th className={thClass}>Note</th>
                <th className={`${thClass} text-right`}>Amount</th>
                <th className={`${thClass} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visible.map((e) => (
                <tr key={e.id}>
                  <td className={tdClass}>{e.entry_date}</td>
                  <td className={tdClass}><Badge tone={KIND[e.kind].tone}>{KIND[e.kind].label}</Badge></td>
                  <td className={tdClass}>{e.branch?.name}</td>
                  <td className={`${tdClass} font-semibold`}>
                    {e.kind === 'transfer'
                      ? <span className="inline-flex items-center gap-1.5"><FaArrowRight size={10} /> {e.to_branch?.name}</span>
                      : partyName(e)}
                  </td>
                  <td className={tdClass}>{e.note || '-'}</td>
                  <td className={`${tdClass} text-right font-bold ${KIND[e.kind].amount}`}>{fmt(e.amount)}</td>
                  <td className={tdClass}>
                    {e.can_change ? (
                      <div className="flex items-center justify-end gap-1.5">
                        {can('cash-entries.update') && (
                          <button onClick={() => setForm({ entry: e })} title="Edit"
                            className={`${iconBtnClass} border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800`}>
                            <FaEdit size={12} />
                          </button>
                        )}
                        {can('cash-entries.delete') && (
                          <button onClick={() => handleDelete(e)} title="Delete"
                            className={`${iconBtnClass} border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40`}>
                            <FaTrash size={12} />
                          </button>
                        )}
                      </div>
                    ) : (
                      <p className="text-right text-[11px] text-slate-400">Entered by the other branch</p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </CardTable>
        </div>
      )}

      {form && (
        <CashEntryForm entry={form.entry} preset={form.preset} branches={data.branches} people={data.people}
          onClose={() => setForm(null)} onSaved={() => { setForm(null); load(); }} />
      )}
    </div>
  );
};

export default CashEntries;
