import React, { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { format, startOfMonth } from 'date-fns';
import { FaChartLine, FaShoppingBag, FaShoppingCart, FaTint } from 'react-icons/fa';
import CardTable from '../common/CardTable';
import ExcelButton from '../common/ExcelButton';
import { StatCard } from '../common/ui';
import { formatCurrency } from '../../utils/helpers';
import { downloadExcel, xNum, xText } from '../../utils/excel';
import { milkAPI } from '../../features/milk/milkAPI';
import { ListMessage, PageHead } from './MilkParts';
import { dateLabel, filterClass, kg, tableBoxClass, tdClass, thClass, today, typeLabel } from './milkHelpers';

const profitClass = (n) => (n < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400');

// Same columns for "by milk" and "day by day"
const ReportTable = ({ firstHead, rows, first }) => (
  <div className={tableBoxClass}>
    <CardTable className="w-full">
      <thead className="bg-slate-50 dark:bg-slate-800/60">
        <tr>
          <th className={thClass}>{firstHead}</th>
          <th className={`${thClass} text-right`}>Bought</th>
          <th className={`${thClass} text-right`}>Purchase Rs</th>
          <th className={`${thClass} text-right`}>Sold</th>
          <th className={`${thClass} text-right`}>Sale Rs</th>
          <th className={`${thClass} text-right`}>Spoiled</th>
          <th className={`${thClass} text-right`}>Profit</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
        {rows.map((r) => (
          <tr key={first(r)}>
            <td className={`${tdClass} font-semibold whitespace-nowrap`}>{first(r)}</td>
            <td className={`${tdClass} text-right`}>{kg(r.purchase_kg)}</td>
            <td className={`${tdClass} text-right`}>{formatCurrency(r.purchase_amount)}</td>
            <td className={`${tdClass} text-right`}>{kg(r.sale_kg)}</td>
            <td className={`${tdClass} text-right`}>{formatCurrency(r.sale_amount)}</td>
            <td className={`${tdClass} text-right`}>{kg(r.waste_kg)}</td>
            <td className={`${tdClass} text-right font-bold ${profitClass(r.profit)}`}>{formatCurrency(r.profit)}</td>
          </tr>
        ))}
      </tbody>
    </CardTable>
  </div>
);

const MilkReport = () => {
  const { shops } = useSelector((state) => state.shops);
  const [filters, setFilters] = useState(() => ({ branch_id: '', from: format(startOfMonth(new Date()), 'yyyy-MM-dd'), to: today() }));
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!filters.from || !filters.to) return undefined;
    let active = true;
    milkAPI.getReport({ from: filters.from, to: filters.to, ...(filters.branch_id ? { branch_id: filters.branch_id } : {}) })
      .then((res) => active && setData(res.data))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [filters]);

  const setFilter = (key, value) => setFilters((f) => ({ ...f, [key]: value }));
  const s = data?.summary;

  const numbers = [
    xNum('Bought kg', (r) => r.purchase_kg),
    xNum('Purchase Rs', (r) => r.purchase_amount),
    xNum('Sold kg', (r) => r.sale_kg),
    xNum('Sale Rs', (r) => r.sale_amount),
    xNum('Spoiled kg', (r) => r.waste_kg),
    xNum('Profit', (r) => r.profit),
  ];
  const exportExcel = () =>
    downloadExcel(`milk-report-${filters.from}-to-${filters.to}`, [
      { name: 'Day by day', columns: [xText('Date', (r) => r.date), ...numbers], rows: [...data.days, { __bold: true, date: 'Total', ...s }] },
      { name: 'Cow and buffalo', columns: [xText('Milk', (r) => typeLabel(r.milk_type)), ...numbers], rows: data.by_type },
    ]);

  return (
    <div className="space-y-6 fade-in-up">
      <PageHead title="Milk Report" text="Milk bought, sold, spoiled and profit">
        <ExcelButton onExport={exportExcel} count={data?.days.length ?? 0} />
      </PageHead>

      <div className="filter-bar flex flex-wrap items-center gap-3">
        {shops.length > 1 && (
          <select value={filters.branch_id} onChange={(e) => setFilter('branch_id', e.target.value)} className={`${filterClass} cursor-pointer`}>
            <option value="">All branches</option>
            {shops.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}
        <button onClick={() => setFilters((f) => ({ ...f, from: today(), to: today() }))} className={`${filterClass} cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800`}>
          Today
        </button>
        <input type="date" title="From date" value={filters.from} max={filters.to || undefined} onChange={(e) => setFilter('from', e.target.value)} className={filterClass} />
        <input type="date" title="To date" value={filters.to} min={filters.from || undefined} onChange={(e) => setFilter('to', e.target.value)} className={filterClass} />
      </div>

      {!data ? (
        <ListMessage loading />
      ) : (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
            <StatCard icon={FaShoppingBag} tone="amber" label="Milk bought" value={formatCurrency(s.purchase_amount)} hint={kg(s.purchase_kg)} />
            <StatCard icon={FaShoppingCart} tone="blue" label="Milk sold" value={formatCurrency(s.sale_amount)} hint={kg(s.sale_kg)} />
            <StatCard icon={FaTint} tone="rose" label="Spoiled" value={kg(s.waste_kg)} hint={`Left now: ${kg(data.stock.cow + data.stock.buffalo)}`} />
            <StatCard icon={FaChartLine} tone="slate" label="Profit" value={formatCurrency(s.profit)} valueClass={profitClass(s.profit)} hint="Sale minus purchase" />
          </div>

          {data.days.length === 0 ? (
            <ListMessage title="No Milk Entries" text="Nothing on the selected dates." />
          ) : (
            <>
              <ReportTable firstHead="Milk" rows={data.by_type} first={(r) => typeLabel(r.milk_type)} />
              <ReportTable firstHead="Date" rows={data.days} first={(r) => dateLabel(r.date)} />
            </>
          )}
        </>
      )}
    </div>
  );
};

export default MilkReport;
