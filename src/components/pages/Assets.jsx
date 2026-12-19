import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaBuilding, FaEdit, FaGasPump, FaPlus, FaTrash, FaTruckPickup, FaWallet } from 'react-icons/fa';
import toast from 'react-hot-toast';
import AssetForm from '../assets/AssetForm';
import CardTable from '../common/CardTable';
import ExcelButton from '../common/ExcelButton';
import { Panel, StatCard, fmt, tdCls, thCls } from '../common/ui';
import { assetAPI } from '../../features/assets/assetAPI';
import { downloadExcel, fileDate, xNum, xText } from '../../utils/excel';
import { can, canOpen } from '../../utils/permissions';

const rowCls = 'border-t border-slate-100 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-200';
const headCls = 'text-left text-xs uppercase text-slate-500 dark:text-slate-400';
const linkCls = 'text-xs font-bold text-[#9B1C1C] dark:text-red-300 underline whitespace-nowrap cursor-pointer';

/** Everything the business owns and its value: cylinders and vehicles come by themselves, the rest is added here. */
const Assets = () => {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [form, setForm] = useState(undefined); // undefined = closed, null = new, asset = edit

  const load = useCallback(() => {
    assetAPI.getAll()
      .then((res) => setData(res.data))
      .catch(() => setFailed(true)); // message shown by interceptor
  }, []);
  useEffect(() => load(), [load]);

  if (!data) {
    return <p className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">{failed ? 'Could not load assets.' : 'Loading assets...'}</p>;
  }

  const { summary, cylinders, vehicles, assets } = data;

  const remove = async (asset) => {
    if (!window.confirm(`Delete asset "${asset.name}"? This cannot be undone.`)) return;
    try {
      await assetAPI.delete(asset.id);
      toast.success('Asset deleted.');
      load();
    } catch {
      // shown by interceptor
    }
  };

  const exportExcel = () => {
    const rows = [
      ...cylinders.map((c) => ({ type: 'Cylinders', name: `${c.name} (${c.weight} kg)`, quantity: c.filled + c.empty, value: c.value })),
      ...vehicles.map((v) => ({ type: 'Vehicle', name: `${v.name} (${v.plate_number})`, quantity: 1, value: v.value })),
      ...assets.map((a) => ({ type: a.category || 'Other', name: a.name, quantity: a.quantity, value: a.value })),
    ];
    downloadExcel(`assets-${fileDate()}`, [{
      name: 'Assets',
      columns: [xText('Type', (r) => r.type), xText('Name', (r) => r.name), xNum('Quantity', (r) => r.quantity), xNum('Value', (r) => r.value)],
      rows,
    }]);
  };

  return (
    <div className="space-y-6 fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">Assets</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">Everything the business owns and what it is worth.</p>
        </div>
        <div className="page-actions flex gap-3">
          <ExcelButton onExport={exportExcel} count={cylinders.length + vehicles.length + assets.length} />
          {can('assets.create') && (
            <button onClick={() => setForm(null)} className="btn-primary flex items-center gap-2 text-sm cursor-pointer whitespace-nowrap">
              <FaPlus size={12} /> Add Asset
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <StatCard icon={FaWallet} tone="emerald" valueClass="sm:!text-xl" label="Total asset value" value={fmt(summary.total)} />
        <StatCard icon={FaGasPump} valueClass="sm:!text-xl" label="Cylinders" value={fmt(summary.cylinders)} hint="From Stock" />
        <StatCard icon={FaTruckPickup} valueClass="sm:!text-xl" label="Vehicles" value={fmt(summary.vehicles)} hint="Buying price" />
        <StatCard icon={FaBuilding} valueClass="sm:!text-xl" label="Other assets" value={fmt(summary.other)} hint="Added here" />
      </div>

      <Panel title="Other assets" bodyClass="overflow-x-auto">
        {assets.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">Nothing added yet. Use "Add Asset" for furniture, machines, shop etc.</p>
        ) : (
          <CardTable className="w-full">
            <thead className={headCls}>
              <tr>
                <th className={thCls}>Asset</th>
                <th className={thCls}>Quantity</th>
                <th className={thCls}>Value of one</th>
                <th className={thCls}>Total value</th>
                <th className={thCls}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {assets.map((a) => (
                <tr key={a.id} className={rowCls}>
                  <td className={tdCls}>
                    <span className="font-bold">{a.name}</span>
                    <p className="text-xs text-slate-400">{[a.category, a.purchase_date, a.note].filter(Boolean).join(' · ')}</p>
                  </td>
                  <td className={tdCls}>{a.quantity}</td>
                  <td className={tdCls}>{fmt(a.unit_value)}</td>
                  <td className={`${tdCls} font-bold`}>{fmt(a.value)}</td>
                  <td className={tdCls}>
                    <div className="flex gap-1">
                      {can('assets.update') && (
                        <button onClick={() => setForm(a)} title="Edit" className="p-2 rounded-lg text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"><FaEdit /></button>
                      )}
                      {can('assets.delete') && (
                        <button onClick={() => remove(a)} title="Delete" className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"><FaTrash /></button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </CardTable>
        )}
      </Panel>

      <Panel title="Cylinders" subtitle="Empty at its Empty value, filled at the last purchase price" bodyClass="overflow-x-auto"
        action={canOpen('/cylinders') && <Link to="/cylinders" className={linkCls}>Open Stock</Link>}>
        {cylinders.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">No cylinders in stock.</p>
        ) : (
          <CardTable className="w-full">
            <thead className={headCls}>
              <tr>
                <th className={thCls}>Cylinder</th>
                <th className={thCls}>Filled</th>
                <th className={thCls}>Empty</th>
                <th className={thCls}>Value</th>
              </tr>
            </thead>
            <tbody>
              {cylinders.map((c) => (
                <tr key={c.id} className={rowCls}>
                  <td className={`${tdCls} font-bold`}>{c.name} ({c.weight} kg)</td>
                  <td className={tdCls}>{c.filled}</td>
                  <td className={tdCls}>{c.empty}</td>
                  <td className={`${tdCls} font-bold`}>{fmt(c.value)}</td>
                </tr>
              ))}
            </tbody>
          </CardTable>
        )}
      </Panel>

      <Panel title="Vehicles" subtitle="Vehicles in use, at their buying price" bodyClass="overflow-x-auto"
        action={canOpen('/vehicles') && <Link to="/vehicles" className={linkCls}>Open Vehicles</Link>}>
        {vehicles.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">No vehicle added.</p>
        ) : (
          <CardTable className="w-full">
            <thead className={headCls}>
              <tr>
                <th className={thCls}>Vehicle</th>
                <th className={thCls}>Value</th>
              </tr>
            </thead>
            <tbody>
              {vehicles.map((v) => (
                <tr key={v.id} className={rowCls}>
                  <td className={tdCls}><span className="font-bold">{v.name}</span> <span className="text-xs text-slate-400">{v.plate_number}</span></td>
                  <td className={`${tdCls} font-bold`}>{fmt(v.value)}</td>
                </tr>
              ))}
            </tbody>
          </CardTable>
        )}
      </Panel>

      {form !== undefined && <AssetForm asset={form} onClose={() => setForm(undefined)} onSaved={() => { setForm(undefined); load(); }} />}
    </div>
  );
};

export default Assets;
