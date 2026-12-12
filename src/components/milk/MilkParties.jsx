import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { FaBook, FaEdit, FaPlus, FaSearch, FaTrash, FaUsers, FaWallet } from 'react-icons/fa';
import CardTable from '../common/CardTable';
import ExcelButton from '../common/ExcelButton';
import { Badge, Field, Modal, StatCard, inputCls } from '../common/ui';
import { can } from '../../utils/permissions';
import { formatCurrency } from '../../utils/helpers';
import { downloadExcel, xNum, xText, fileDate } from '../../utils/excel';
import { milkAPI } from '../../features/milk/milkAPI';
import MilkLedger from './MilkLedger';
import { FormButtons } from '../common/FormParts';
import { ListMessage, PageHead } from './MilkParts';
import { deleteBtnClass, editBtnClass, filterClass, outlineBtnClass, tableBoxClass, tdClass, thClass } from './milkHelpers';

const TEXT = {
  customer: { title: 'Milk Customers', text: 'Customers with a monthly milk account', add: 'Add Customer', balance: 'Due', total: 'Total to receive' },
  supplier: { title: 'Milk Suppliers', text: 'Suppliers who bring milk to the shop', add: 'Add Supplier', balance: 'Payable', total: 'Total to pay' },
};

const PartyForm = ({ type, party, branchId, onClose, onSaved }) => {
  const { shops } = useSelector((state) => state.shops);
  const [form, setForm] = useState(() => ({
    branch_id: party?.branch_id || branchId || shops.find((s) => s.status)?.id || '',
    name: party?.name || '',
    phone: party?.phone || '',
    address: party?.address || '',
    opening_balance: party ? Number(party.opening_balance) : '',
    status: party ? Boolean(party.status) : true,
  }));
  const [saving, setSaving] = useState(false);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const data = { ...form, opening_balance: Number(form.opening_balance) || 0, phone: form.phone || null, address: form.address || null };
      const res = party ? await milkAPI.updateParty(type, party.id, data) : await milkAPI.createParty(type, data);
      toast.success(res.message);
      onSaved();
    } catch {
      setSaving(false);
    }
  };

  return (
    <Modal title={party ? `Edit ${party.name}` : TEXT[type].add} onClose={onClose} maxWidth="max-w-lg">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Name" required>
          <input type="text" required autoFocus maxLength={255} value={form.name} onChange={(e) => set('name', e.target.value)} className={inputCls} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Phone">
            <input type="tel" maxLength={20} value={form.phone} onChange={(e) => set('phone', e.target.value)} className={inputCls} />
          </Field>
          <Field label="Branch" required>
            <select required disabled={Boolean(party)} value={form.branch_id} onChange={(e) => set('branch_id', e.target.value)} className={`${inputCls} cursor-pointer disabled:opacity-60`}>
              {shops.filter((s) => s.status || s.id === party?.branch_id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Address">
          <input type="text" maxLength={255} value={form.address} onChange={(e) => set('address', e.target.value)} className={inputCls} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={type === 'customer' ? 'Old due (from register)' : 'Old payable (from register)'}>
            <input type="number" min="0" step="0.01" inputMode="decimal" placeholder="0" value={form.opening_balance}
              onChange={(e) => set('opening_balance', e.target.value)} className={inputCls} />
          </Field>
          {party && (
            <Field label="Status">
              <select value={form.status ? '1' : '0'} onChange={(e) => set('status', e.target.value === '1')} className={`${inputCls} cursor-pointer`}>
                <option value="1">Active</option>
                <option value="0">Inactive</option>
              </select>
            </Field>
          )}
        </div>
        <FormButtons onCancel={onClose} saving={saving} label={party ? 'Save Changes' : TEXT[type].add} />
      </form>
    </Modal>
  );
};

/** Milk Customers page (type="customer") and Milk Suppliers page (type="supplier") */
const MilkParties = ({ type }) => {
  const { shops } = useSelector((state) => state.shops);
  const perm = type === 'customer' ? 'milk-sales' : 'milk-purchases';
  const text = TEXT[type];

  const [branchId, setBranchId] = useState('');
  const [search, setSearch] = useState('');
  const [data, setData] = useState(null);
  const [formFor, setFormFor] = useState(null); // { party }
  const [ledgerId, setLedgerId] = useState(null);

  const load = useCallback(() => {
    let active = true;
    milkAPI.getParties(type, branchId ? { branch_id: branchId } : {})
      .then((res) => active && setData(res.data))
      .catch(() => active && setData((d) => d || { parties: [], total_balance: 0 }));
    return () => {
      active = false;
    };
  }, [type, branchId]);

  useEffect(() => load(), [load]);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data?.parties || []).filter((p) => !term || [p.name, p.phone, p.address].some((v) => (v || '').toLowerCase().includes(term)));
  }, [data, search]);

  const remove = async (party) => {
    if (!window.confirm(`Delete ${party.name}?`)) return;
    try {
      const res = await milkAPI.deleteParty(type, party.id);
      toast.success(res.message);
      load();
    } catch {
      // shown by interceptor
    }
  };

  const exportExcel = () =>
    downloadExcel(`milk-${type}s-${fileDate()}`, [{
      name: text.title,
      columns: [
        xText('Name', (p) => p.name),
        xText('Phone', (p) => p.phone),
        xText('Address', (p) => p.address),
        xText('Branch', (p) => p.branch?.name),
        xNum('Old balance', (p) => Number(p.opening_balance)),
        xNum('Total bills', (p) => Number(p.bills) || 0),
        xNum('Total paid', (p) => Number(p.paid) || 0),
        xNum(text.balance, (p) => p.balance),
        xText('Status', (p) => (p.status ? 'Active' : 'Inactive')),
      ],
      rows,
    }]);

  return (
    <div className="space-y-6 fade-in-up">
      <PageHead title={text.title} text={text.text}>
        <ExcelButton onExport={exportExcel} count={rows.length} />
        {can(`${perm}.create`) && (
          <button onClick={() => setFormFor({})} className="btn-primary flex items-center gap-2 text-sm cursor-pointer whitespace-nowrap">
            <FaPlus size={12} /> {text.add}
          </button>
        )}
      </PageHead>

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <StatCard icon={FaUsers} tone="blue" label={text.title} value={data?.parties.length ?? 0} />
        <StatCard icon={FaWallet} tone="rose" label={text.total} value={formatCurrency(data?.total_balance || 0)} />
      </div>

      <div className="filter-bar flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-auto">
          <FaSearch className="absolute left-3.5 top-3 text-slate-400" size={14} />
          <input type="text" placeholder="Search name or phone..." value={search} onChange={(e) => setSearch(e.target.value)}
            className={`${filterClass} !pl-10 w-full sm:w-64`} />
        </div>
        {shops.length > 1 && (
          <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className={`${filterClass} cursor-pointer`}>
            <option value="">All branches</option>
            {shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
      </div>

      {!data || rows.length === 0 ? (
        <ListMessage loading={!data} title="No Names Found" text={data?.parties.length ? 'Try another search.' : `Click "${text.add}" to add one.`} />
      ) : (
        <div className={tableBoxClass}>
          <CardTable className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className={thClass}>Name</th>
                <th className={thClass}>Phone</th>
                <th className={thClass}>Branch</th>
                <th className={`${thClass} text-right`}>{text.balance}</th>
                <th className={`${thClass} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((p) => (
                <tr key={p.id} onClick={() => setLedgerId(p.id)} title="Open ledger"
                  className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className={tdClass}>
                    <div className="font-semibold">{p.name} {!p.status && <Badge>Inactive</Badge>}</div>
                    {p.address && <div className="text-xs text-slate-400">{p.address}</div>}
                  </td>
                  <td className={tdClass}>{p.phone || '-'}</td>
                  <td className={tdClass}>{p.branch?.name}</td>
                  <td className={`${tdClass} text-right font-bold ${p.balance > 0 ? 'text-rose-600 dark:text-rose-400' : ''}`}>{formatCurrency(p.balance)}</td>
                  <td className={tdClass}>
                    <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button onClick={() => setLedgerId(p.id)} className={`${outlineBtnClass} !py-1.5 !text-xs`}><FaBook size={11} /> Ledger</button>
                      {can(`${perm}.update`) && <button onClick={() => setFormFor({ party: p })} title="Edit" className={editBtnClass}><FaEdit size={12} /></button>}
                      {can(`${perm}.delete`) && <button onClick={() => remove(p)} title="Delete" className={deleteBtnClass}><FaTrash size={12} /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </CardTable>
        </div>
      )}

      {formFor && (
        <PartyForm type={type} party={formFor.party} branchId={branchId}
          onClose={() => setFormFor(null)}
          onSaved={() => {
            setFormFor(null);
            load();
          }} />
      )}
      {ledgerId && <MilkLedger type={type} partyId={ledgerId} onClose={() => setLedgerId(null)} onChanged={load} />}
    </div>
  );
};

export default MilkParties;
