import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { FaEdit, FaTimes, FaTrash, FaTruck } from 'react-icons/fa';
import CardTable from '../common/CardTable';
import { Badge, EmptyState, fmt } from '../common/ui';
import { can } from '../../utils/permissions';
import { dayLabel, kindInfo, vehicleAPI } from '../../features/vehicles/vehicleAPI';
import VehicleIncomeForm from './VehicleIncomeForm';
import VehicleReceiveForm from './VehicleReceiveForm';

const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';
const iconBtn = 'p-2 rounded-lg border cursor-pointer';

/**
 * Km per litre of every fuel entry with a meter reading: km since the fill before it, divided by its litres.
 * The first fill has no average, it only sets the starting point.
 */
const fillAverages = (expenses) => {
  const fills = expenses.filter((x) => x.kind === 'fuel' && x.meter_reading !== null)
    .sort((a, b) => a.meter_reading - b.meter_reading || a.id - b.id);
  return Object.fromEntries(fills.slice(1).map((x, n) => {
    const km = x.meter_reading - fills[n].meter_reading;
    return [x.id, km > 0 && Number(x.litres) > 0 ? { km, average: Math.round((km / Number(x.litres)) * 100) / 100 } : null];
  }));
};

const dueOf = (i) => Number(i.total_amount) - i.receipts.reduce((sum, r) => sum + Number(r.amount), 0);

/** The trips of a vehicle: earning, expenses, profit, money received and udhaar of each */
const VehicleEarnings = ({ vehicle, filtered = false, onChanged }) => {
  const [editing, setEditing] = useState(null);
  const [receiving, setReceiving] = useState(null);

  const averages = fillAverages(vehicle.expenses);

  const run = async (question, action) => {
    if (!window.confirm(question)) return;
    try {
      toast.success((await action()).message);
      onChanged();
    } catch {
      // shown by interceptor
    }
  };

  if (vehicle.incomes.length === 0) {
    return (
      <EmptyState icon={FaTruck} title={filtered ? 'No trip in these dates' : 'No trip yet'}
        text={filtered ? 'Choose other dates or All time.' : 'Press Add Trip to write its earning and expenses together.'} />
    );
  }

  return (
    <>
      <CardTable className="w-full">
        <thead className="bg-slate-50 dark:bg-slate-800/60">
          <tr>
            <th className={thClass}>Date</th>
            <th className={thClass}>Party / trip</th>
            <th className={`${thClass} text-right`}>Earning</th>
            <th className={thClass}>Expense</th>
            <th className={`${thClass} text-right`}>Profit</th>
            <th className={thClass}>Received</th>
            <th className={`${thClass} text-right`}>Udhaar</th>
            <th className={`${thClass} text-right`}>Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {vehicle.incomes.map((i) => {
            const due = dueOf(i);
            const costs = vehicle.expenses.filter((x) => x.vehicle_income_id === i.id);
            const spent = costs.reduce((sum, x) => sum + Number(x.amount), 0);
            const profit = Number(i.total_amount) - spent;
            return (
              <tr key={i.id}>
                <td className={`${tdClass} whitespace-nowrap`}>{dayLabel(i.income_date)}</td>
                <td className={`${tdClass} !whitespace-normal`}>
                  <span className="font-bold">{i.party_name}</span>
                  {i.party_phone && <span className="text-xs text-slate-400"> · {i.party_phone}</span>}
                  {(i.title || i.note) && <p className="text-xs text-slate-400">{[i.title, i.note].filter(Boolean).join(' · ')}</p>}
                </td>
                <td className={`${tdClass} text-right whitespace-nowrap font-bold`}>{fmt(i.total_amount)}</td>
                <td className={tdClass}>
                  {costs.length === 0 && <span className="text-xs text-slate-400">None</span>}
                  {costs.map((x) => (
                    <p key={x.id} className="text-xs whitespace-nowrap text-slate-500 dark:text-slate-400">
                      {x.title || kindInfo(x.kind).label} <span className="font-bold text-rose-600 dark:text-rose-400">{fmt(x.amount)}</span>
                      {averages[x.id] && <span className="block text-[11px] font-bold text-indigo-600 dark:text-indigo-400">{averages[x.id].km} km · {averages[x.id].average} km/litre</span>}
                    </p>
                  ))}
                  {costs.length > 1 && <p className="text-xs font-bold whitespace-nowrap">Total {fmt(spent)}</p>}
                </td>
                <td className={`${tdClass} text-right whitespace-nowrap font-bold ${profit < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>{fmt(profit)}</td>
                <td className={tdClass}>
                  {i.receipts.length === 0 && <span className="text-xs text-slate-400">Nothing yet</span>}
                  {i.receipts.map((r) => (
                    <p key={r.id} className="flex items-center gap-2 text-xs whitespace-nowrap">
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">{fmt(r.amount)}</span>
                      <span className="text-slate-400">{dayLabel(r.payment_date)}</span>
                      {can('vehicles.delete') && (
                        <button type="button" onClick={() => run(`Delete the received ${fmt(r.amount)} of ${i.party_name}?`, () => vehicleAPI.deleteReceipt(r.id))}
                          title="Delete this money" aria-label="Delete this money" className="p-1 text-rose-500 cursor-pointer">
                          <FaTimes size={10} />
                        </button>
                      )}
                    </p>
                  ))}
                </td>
                <td className={`${tdClass} text-right whitespace-nowrap`}>
                  {due > 0 ? <strong className="text-rose-600 dark:text-rose-400">{fmt(due)}</strong> : <Badge tone="emerald">Paid</Badge>}
                </td>
                <td className={tdClass}>
                  <div className="flex items-center justify-end gap-1.5">
                    {due > 0 && can('vehicles.create') && (
                      <button type="button" onClick={() => setReceiving(i)}
                        className="px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer whitespace-nowrap">
                        Receive
                      </button>
                    )}
                    {can('vehicles.update') && (
                      <button type="button" onClick={() => setEditing(i)} title="Edit" aria-label="Edit trip"
                        className={`${iconBtn} border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800`}>
                        <FaEdit size={12} />
                      </button>
                    )}
                    {can('vehicles.delete') && (
                      <button type="button" onClick={() => run(`Delete this trip of ${i.party_name} with its expenses and received money?`, () => vehicleAPI.deleteIncome(i.id))}
                        title="Delete" aria-label="Delete trip"
                        className={`${iconBtn} border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40`}>
                        <FaTrash size={12} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </CardTable>

      {editing && <VehicleIncomeForm vehicle={vehicle} income={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); onChanged(); }} />}
      {receiving && <VehicleReceiveForm income={receiving} due={dueOf(receiving)} onClose={() => setReceiving(null)} onSaved={() => { setReceiving(null); onChanged(); }} />}
    </>
  );
};

export default VehicleEarnings;
