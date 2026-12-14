import React, { useEffect, useMemo, useState } from 'react';
import ExcelButton from '../common/ExcelButton';
import { downloadExcel, xNum, xText, fileDate } from '../../utils/excel';
import { can } from '../../utils/permissions';
import { useSelector, useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import { fetchGasSales } from '../../features/gasSales/gasSaleSlice';
import { gasSaleAPI } from '../../features/gasSales/gasSaleAPI';
import { fetchCustomers } from '../../features/customers/customerSlice';
import { formatCurrency } from '../../utils/helpers';
import GasSaleForm from '../sales/GasSaleForm';
import SaleReceipt from '../sales/SaleReceipt';
import SaleMessage from '../sales/SaleMessage';
import SalePricesButton from '../sales/SalePricesButton';
import OpenCylindersPanel from '../sales/OpenCylindersPanel';
import { fetchSizes } from '../../features/cylinders/cylinderSlice';
import { FaPlus, FaSearch, FaEdit, FaTrash, FaPrint } from 'react-icons/fa';
import CardTable from '../common/CardTable';

const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';
const selectClass =
  'px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none cursor-pointer';
const dateClass =
  'px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none';
const iconBtnClass = 'p-2 rounded-lg border cursor-pointer transition-colors';

const emptyFilters = { branch_id: '', walk_in: '', from: '', to: '' };

const GasSale = () => {
  const dispatch = useDispatch();
  const { gasSales, summary, loading } = useSelector((state) => state.gasSales);
  const { shops } = useSelector((state) => state.shops);

  // branch / walk-in / dates are filtered by the backend, search is done here
  const [filters, setFilters] = useState(emptyFilters);
  const [searchTerm, setSearchTerm] = useState('');
  const [formSale, setFormSale] = useState(undefined); // undefined = closed, null = new, object = edit
  const [cylinderReload, setCylinderReload] = useState(0); // bump to reload the open cylinders panel
  const [receiptId, setReceiptId] = useState(null); // bill shown as a printable slip
  const [messageSaleId, setMessageSaleId] = useState(null); // new sale whose bill can be sent to the customer

  const params = useMemo(
    () => Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== '')),
    [filters]
  );

  useEffect(() => {
    dispatch(fetchGasSales(params));
  }, [dispatch, params]);

  // The "Open cylinder" form needs cylinder sizes
  useEffect(() => {
    dispatch(fetchSizes());
  }, [dispatch]);

  const visibleSales = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return gasSales;
    return gasSales.filter(
      (s) => s.invoice_number.toLowerCase().includes(term)
        || (s.customer?.name || '').toLowerCase().includes(term)
        || (s.customer?.phone || '').includes(term)
    );
  }, [gasSales, searchTerm]);

  const setFilter = (key, value) => setFilters((f) => ({ ...f, [key]: value }));

  // Reload sales and customer balances (balance, or a customer created from the form)
  // A parchun sale changes the gas left in the open cylinders too
  // Saving only closes the form; the bill can be printed later from the list or the customer ledger
  const handleSaved = (newSaleId) => {
    setMessageSaleId(newSaleId);
    setFormSale(undefined);
    dispatch(fetchGasSales(params));
    dispatch(fetchCustomers());
    setCylinderReload((n) => n + 1);
  };

  const handleDelete = async (s) => {
    if (!window.confirm(`Delete parchun sale ${s.invoice_number}? Its gas goes back into the cylinder.`)) return;
    try {
      await gasSaleAPI.delete(s.id);
      toast.success('Parchun sale deleted.');
      dispatch(fetchGasSales(params));
      dispatch(fetchCustomers());
      setCylinderReload((n) => n + 1);
    } catch {
      // shown by interceptor
    }
  };

  // Download the sales shown (with filters / search) as Excel
  const exportExcel = () =>
    downloadExcel(`gas-sales-${fileDate()}`, [{
      name: 'Parchun Sales',
      columns: [
        xText('Date', (s) => s.sale_date),
        xText('Invoice', (s) => s.invoice_number),
        xText('Customer', (s) => s.customer?.name || 'Walk-in'),
        xText('Phone', (s) => s.customer?.phone),
        xText('Branch', (s) => s.branch?.name),
        xNum('Gas (kg)', (s) => Number(s.quantity_kg)),
        xNum('Rate', (s) => Number(s.rate)),
        xNum('Products', (s) => Number(s.products_amount) || ''),
        xNum('Service charges', (s) => Number(s.service_charges) || ''),
        xNum('Discount', (s) => Number(s.discount) || ''),
        xText('Service note', (s) => s.service_note),
        xNum('Total', (s) => Number(s.total_amount)),
        xNum('Paid at sale', (s) => Number(s.paid_amount)),
        xNum('Due', (s) => Number(s.total_amount) - Number(s.paid_amount)),
        xText('Payment method', (s) => s.payment_method),
      ],
      rows: visibleSales,
    }]);

  return (
    <div className="space-y-6 fade-in-up">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">Parchun Sale</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">Loose gas filled by kg in the customer's own cylinder</p>
        </div>
        <div className="page-actions">
          <ExcelButton onExport={exportExcel} count={visibleSales.length} />
          <SalePricesButton />
          {can('gas-sales.create') && (<button onClick={() => setFormSale(null)} className="btn-primary flex items-center space-x-2 text-sm shadow-md shadow-[#A5D6A7]/25 cursor-pointer">
          <FaPlus size={12} />
          <span>New Parchun Sale</span>
        </button>)}
        </div>
      </div>

      {/* Filters */}
      <div className="filter-bar flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-auto">
          <FaSearch className="absolute left-3.5 top-3 text-slate-400 dark:text-slate-500" size={14} />
          <input
            type="text"
            placeholder="Invoice, customer or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7] w-full sm:w-64"
          />
        </div>
        <select value={filters.branch_id} onChange={(e) => setFilter('branch_id', e.target.value)} className={selectClass}>
          <option value="">All branches</option>
          {shops.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <select value={filters.walk_in} onChange={(e) => setFilter('walk_in', e.target.value)} className={selectClass}>
          <option value="">Walk-in + customers</option>
          <option value="1">Only walk-in</option>
        </select>
        <input type="date" value={filters.from} onChange={(e) => setFilter('from', e.target.value)} className={dateClass} title="From date" />
        <input type="date" value={filters.to} onChange={(e) => setFilter('to', e.target.value)} className={dateClass} title="To date" />
        {Object.values(filters).some(Boolean) && (
          <button onClick={() => setFilters(emptyFilters)} className="text-sm font-bold text-[#9B1C1C] dark:text-red-400 hover:underline cursor-pointer">
            Clear
          </button>
        )}
      </div>

      {/* Open cylinders: the gas these sales come from */}
      <OpenCylindersPanel branchId={filters.branch_id} reloadKey={cylinderReload} />

      {/* Summary from the backend */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="card-premium">
          <p className="text-xs text-slate-400 font-bold uppercase">Gas Sold</p>
          <p className="text-2xl font-black mt-1 text-slate-900 dark:text-white">{Number(summary?.total_kg || 0).toFixed(2)} kg</p>
          <p className="text-xs text-slate-400">{summary?.total_sales ?? 0} sales</p>
        </div>
        <div className="card-premium">
          <p className="text-xs text-slate-400 font-bold uppercase">Total</p>
          <p className="text-2xl font-black mt-1 text-slate-900 dark:text-white">{formatCurrency(summary?.total_amount || 0)}</p>
        </div>
        <div className="card-premium">
          <p className="text-xs text-slate-400 font-bold uppercase">Received</p>
          <p className="text-2xl font-black mt-1 text-emerald-600 dark:text-emerald-400">{formatCurrency(summary?.total_paid || 0)}</p>
        </div>
        <div className="card-premium">
          <p className="text-xs text-slate-400 font-bold uppercase">Unpaid</p>
          <p className="text-2xl font-black mt-1 text-rose-600 dark:text-rose-400">{formatCurrency(summary?.total_due || 0)}</p>
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">Loading parchun sales...</div>
      ) : visibleSales.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
          <h3 className="text-lg font-black text-slate-900 dark:text-white">No Parchun Sales Found</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {gasSales.length ? 'Try another search.' : 'Click "New Parchun Sale" to record one.'}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <CardTable className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className={thClass}>Date</th>
                <th className={thClass}>Invoice</th>
                <th className={thClass}>Customer</th>
                <th className={thClass}>Branch</th>
                <th className={`${thClass} text-right`}>Gas (kg)</th>
                <th className={`${thClass} text-right`}>Rate</th>
                <th className={`${thClass} text-right`}>Total</th>
                <th className={`${thClass} text-right`}>Paid at Sale</th>
                <th className={`${thClass} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleSales.map((s) => {
                const due = Number(s.total_amount) - Number(s.paid_amount);
                return (
                  <tr key={s.id} onClick={can('gas-sales.update') ? () => setFormSale(s) : undefined} title={can('gas-sales.update') ? 'Open to edit' : undefined}
                    className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className={tdClass}>{s.sale_date}</td>
                    <td className={`${tdClass} font-mono text-xs font-bold`}>{s.invoice_number}</td>
                    <td className={tdClass}>
                      {s.customer ? (
                        <>
                          <div className="font-semibold">{s.customer.name}</div>
                          <div className="text-xs text-slate-400">{s.customer.phone}</div>
                        </>
                      ) : (
                        <span className="badge-premium badge-info">Walk-in</span>
                      )}
                    </td>
                    <td className={tdClass}>{s.branch?.name}</td>
                    <td className={`${tdClass} text-right`}>
                      {Number(s.quantity_kg) > 0 ? Number(s.quantity_kg) : '-'}
                      {/* Products sold on the same bill */}
                      {s.product_items?.length > 0 && (
                        <div className="text-[11px] text-slate-400" title={s.product_items.map((p) => `${p.quantity} x ${p.product?.name}`).join(', ')}>
                          + {s.product_items.reduce((n, p) => n + p.quantity, 0)} product(s) · {formatCurrency(Number(s.products_amount))}
                        </div>
                      )}
                      {/* Service / repair charges on the same bill */}
                      {Number(s.service_charges) > 0 && (
                        <div className="text-[11px] text-slate-400" title={s.service_note || undefined}>
                          + service · {formatCurrency(Number(s.service_charges))}
                        </div>
                      )}
                    </td>
                    <td className={`${tdClass} text-right`}>{formatCurrency(Number(s.rate))}</td>
                    <td className={`${tdClass} text-right font-bold`}>
                      {formatCurrency(Number(s.total_amount))}
                      {Number(s.discount) > 0 && <div className="text-[11px] font-normal text-amber-600 dark:text-amber-400">discount {formatCurrency(Number(s.discount))}</div>}
                    </td>
                    <td className={`${tdClass} text-right ${due > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                      {formatCurrency(Number(s.paid_amount))}
                      {s.payment_method && <div className="text-[11px] text-slate-400">{s.payment_method}</div>}
                    </td>
                    <td className={tdClass}>
                      <div className="flex items-center justify-end gap-1.5">
                        <button onClick={(e) => { e.stopPropagation(); setReceiptId(s.id); }} title="Print bill"
                          className={`${iconBtnClass} border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800`}>
                          <FaPrint size={12} />
                        </button>
                        {can('gas-sales.update') && (<button onClick={(e) => { e.stopPropagation(); setFormSale(s); }} title="Edit"
                          className={`${iconBtnClass} border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800`}>
                          <FaEdit size={12} />
                        </button>)}
                        {can('gas-sales.delete') && (<button onClick={(e) => { e.stopPropagation(); handleDelete(s); }} title="Delete"
                          className={`${iconBtnClass} border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40`}>
                          <FaTrash size={12} />
                        </button>)}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </CardTable>
        </div>
      )}

      {formSale !== undefined && (
        <GasSaleForm gasSale={formSale} onClose={() => setFormSale(undefined)} onSaved={handleSaved} />
      )}

      {receiptId && <SaleReceipt type="gas" saleId={receiptId} onClose={() => setReceiptId(null)} />}
      {messageSaleId && <SaleMessage type="gas" saleId={messageSaleId} onClose={() => setMessageSaleId(null)} />}
    </div>
  );
};

export default GasSale;
