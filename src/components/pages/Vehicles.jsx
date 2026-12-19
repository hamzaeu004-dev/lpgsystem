import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaChevronRight, FaExclamationTriangle, FaHandHoldingUsd, FaPlus, FaTruck, FaUserClock, FaWallet } from 'react-icons/fa';
import CardTable from '../common/CardTable';
import { Badge, EmptyState, StatCard, fmt } from '../common/ui';
import VehicleDetail from '../vehicles/VehicleDetail';
import VehicleForm from '../vehicles/VehicleForm';
import { can } from '../../utils/permissions';
import { typeLabel, vehicleAPI } from '../../features/vehicles/vehicleAPI';

const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3.5 text-sm text-slate-700 dark:text-slate-200';

/** The vehicles and what is spent on them (?id= opens one). Not part of the shop cash. */
const Vehicles = () => {
  const [params, setParams] = useSearchParams();
  const openId = params.get('id');
  const [vehicles, setVehicles] = useState(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(() => {
    vehicleAPI.getAll()
      .then((res) => setVehicles(res.data))
      .catch(() => setVehicles((v) => v || [])); // message shown by interceptor
  }, []);
  useEffect(() => {
    if (!openId) load(); // also after coming back from a vehicle
  }, [openId, load]);

  if (openId) return <VehicleDetail key={openId} id={openId} onBack={() => setParams({})} />;

  const active = (vehicles || []).filter((v) => v.status);
  const total = (key) => (vehicles || []).reduce((sum, v) => sum + v[key], 0);
  const udhaar = total('udhaar');
  const alerts = active.reduce((sum, v) => sum + v.alerts, 0);

  return (
    <div className="space-y-6 fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">Vehicles</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">
            Earnings, expenses, udhaar and ledger of every vehicle. The money is counted in the Day Book of its branch.
          </p>
        </div>
        {can('vehicles.create') && (
          <div className="page-actions">
            <button onClick={() => setAdding(true)} className="btn-primary flex items-center gap-2 text-sm cursor-pointer whitespace-nowrap">
              <FaPlus size={12} /> New Vehicle
            </button>
          </div>
        )}
      </div>

      {vehicles === null ? (
        <p className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">Loading vehicles...</p>
      ) : vehicles.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          <EmptyState icon={FaTruck} title="No vehicle yet" text="Add the vehicle, then write its fuel, repair, documents and driver salary."
            action={can('vehicles.create') && (
              <button onClick={() => setAdding(true)} className="btn-primary flex items-center gap-2 text-sm cursor-pointer"><FaPlus size={12} /> New Vehicle</button>
            )} />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
            <StatCard icon={FaHandHoldingUsd} tone="emerald" valueClass="sm:!text-xl" label="Total earned" value={fmt(total('earned'))} hint={`${active.length} of ${vehicles.length} vehicles in use`} />
            <StatCard icon={FaWallet} tone="amber" valueClass="sm:!text-xl" label="Total spent" value={fmt(total('total_spent'))} hint="Without the buying prices" />
            <StatCard icon={FaUserClock} tone={udhaar > 0 ? 'rose' : 'emerald'} valueClass="sm:!text-xl" label="Udhaar to receive" value={fmt(udhaar)} hint="From all vehicles" />
            <StatCard icon={FaExclamationTriangle} tone={alerts > 0 ? 'rose' : 'emerald'} label="Documents to renew" value={alerts} hint={alerts > 0 ? 'Expired or ending in 30 days' : 'Nothing ending soon'} />
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
            <CardTable className="w-full">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className={thClass}>Vehicle</th>
                  <th className={thClass}>Driver</th>
                  <th className={`${thClass} text-right`}>Earned</th>
                  <th className={`${thClass} text-right`}>Spent</th>
                  <th className={`${thClass} text-right`}>Profit</th>
                  <th className={`${thClass} text-right`}>Udhaar</th>
                  <th className={thClass}>Documents</th>
                  <th className={`${thClass} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {vehicles.map((v) => (
                  <tr key={v.id} onClick={() => setParams({ id: v.id })} className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 ${v.status ? '' : 'opacity-60'}`}>
                    <td className={tdClass}>
                      <span className="font-bold text-slate-900 dark:text-white underline decoration-dotted">{v.name}</span>
                      <p className="text-xs text-slate-400">{v.plate_number} · {typeLabel(v.type)}</p>
                      {!v.status && <Badge>Not in use</Badge>}
                    </td>
                    <td className={tdClass}>{v.driver_name || <span className="text-xs text-slate-400">-</span>}</td>
                    <td className={`${tdClass} text-right`}>{fmt(v.earned)}</td>
                    <td className={`${tdClass} text-right`}>{fmt(v.total_spent)}</td>
                    <td className={`${tdClass} text-right`}><strong className={v.profit < 0 ? 'text-rose-600 dark:text-rose-400' : ''}>{fmt(v.profit)}</strong></td>
                    <td className={`${tdClass} text-right`}>{v.udhaar > 0 ? <strong className="text-rose-600 dark:text-rose-400">{fmt(v.udhaar)}</strong> : fmt(0)}</td>
                    <td className={tdClass}>
                      {v.alerts > 0 ? <Badge tone="rose">{v.alerts} to renew</Badge> : v.documents.length ? <Badge tone="emerald">Fine</Badge> : <span className="text-xs text-slate-400">-</span>}
                    </td>
                    <td className={tdClass}>
                      <div className="flex justify-end text-slate-400"><FaChevronRight size={12} /></div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </CardTable>
          </div>
        </>
      )}

      {adding && <VehicleForm onClose={() => setAdding(false)} onSaved={(id) => { setAdding(false); if (id) setParams({ id }); else load(); }} />}
    </div>
  );
};

export default Vehicles;
