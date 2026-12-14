import React, { useEffect, useMemo, useState } from 'react';
import ExcelButton from '../common/ExcelButton';
import { downloadExcel, xNum, xText, fileDate } from '../../utils/excel';
import { can } from '../../utils/permissions';
import { createPortal } from 'react-dom';
import { useSelector, useDispatch } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { fetchCylinderSales } from '../../features/cylinderSales/cylinderSaleSlice';
import { cylinderSaleAPI } from '../../features/cylinderSales/cylinderSaleAPI';
import { fetchCustomers } from '../../features/customers/customerSlice';
import { fetchSizes } from '../../features/cylinders/cylinderSlice';
import { formatCurrency } from '../../utils/helpers';
import CylinderSaleForm from '../sales/CylinderSaleForm';
import SaleReceipt from '../sales/SaleReceipt';
import SaleMessage from '../sales/SaleMessage';
import SalePricesButton from '../sales/SalePricesButton';
import { FaPlus, FaSearch, FaTimes, FaEdit, FaTrash, FaPrint } from 'react-icons/fa';
import CardTable from '../common/CardTable';

const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';
const selectClass =
  'px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none cursor-pointer';
const dateClass =
  'px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none';
const iconBtnClass = 'p-2 rounded-lg border cursor-pointer transition-colors';

// "home", "shop" or both, from the sale's cylinder rows (for the badges in the list)
const saleForList = (items = []) => ['home', 'shop'].filter((f) => items.some((i) => (i.sale_for || 'home') === f));

const CylinderSale = () => {
  const dispatch = useDispatch();
  const { sales, summary, loading } = useSelector((state) => state.cylinderSales);
  const { shops } = useSelector((state) => state.shops);
  const { customers } = useSelector((state) => state.customers);

  // branch / customer / dates are filtered by the backend, search is done here
  const [filters, setFilters] = useState({ branch_id: '', customer_id: '', from: '', to: '' });
  const [searchTerm, setSearchTerm] = useState('');

  const [formSale, setFormSale] = useState(undefined); // undefined = closed, null = new, object = edit
  const [detailSale, setDetailSale] = useState(null);
  const [receiptId, setReceiptId] = useState(null); // bill shown as a printable slip
  const [messageSaleId, setMessageSaleId] = useState(null); // new sale whose bill can be sent to the customer

  // Only send filters that have a value
  const params = useMemo(
    () => Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== '')),
    [filters]
  );

  useEffect(() => {
    dispatch(fetchCylinderSales(params));
  }, [dispatch, params]);

  // The form needs cylinder sizes; customers and shops are loaded by MainLayout
  useEffect(() => {
    dispatch(fetchSizes());
  }, [dispatch]);

  const visibleSales = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return sales;
    return sales.filter(
      (s) => s.invoice_number.toLowerCase().includes(term)
        || (s.customer?.name || '').toLowerCase().includes(term)
        || (s.customer?.phone || '').includes(term)
    );
  }, [sales, searchTerm]);

  // Cylinders sold of each weight, for the sales shown in the list
  const soldByWeight = useMemo(() => {
    const groups = {};
    visibleSales.forEach((s) => (s.items || []).forEach((i) => {
      const g = groups[i.cylinder_size_id] || (groups[i.cylinder_size_id] = {
        id: i.cylinder_size_id,
        name: i.cylinder_size?.name,
        weight: Number(i.cylinder_size?.weight ?? i.weight),
        quantity: 0,
        kg: 0,
        amount: 0,
      });
      g.quantity += Number(i.quantity);
      g.kg += Number(i.total_kg);
      g.amount += Number(i.total_price);
    }));
    return Object.values(groups).sort((a, b) => a.weight - b.weight);
  }, [visibleSales]);
  const soldCylinders = soldByWeight.reduce((sum, g) => sum + g.quantity, 0);

  const setFilter = (key, value) => setFilters((f) => ({ ...f, [key]: value }));

  // A sale changes stock and the customer ledger: reload sales and customer balances
  const reloadAfterChange = () => {
    dispatch(fetchCylinderSales(params));
    dispatch(fetchCustomers());
  };

  // Saving only closes the form; the bill can be printed later from the list or the customer ledger
  const handleSaved = (newSaleId) => {
    setMessageSaleId(newSaleId);
    setFormSale(undefined);
    setDetailSale(null);
    reloadAfterChange();
  };

  const handleDelete = async (s) => {
    if (!window.confirm(`Delete sale ${s.invoice_number}? Stock and customer ledger will be reversed.`)) return;
    try {
      await cylinderSaleAPI.delete(s.id);
      toast.success('Sale deleted. Stock and ledger reversed.');
      setDetailSale(null);
      reloadAfterChange();
    } catch {
      // shown by interceptor
    }
  };

  const stop = (fn) => (e) => {
    e.stopPropagation();
    fn();
  };

  // Download the sales shown (with filters / search) as Excel
  const exportExcel = () =>
    downloadExcel(`cylinder-sales-${fileDate()}`, [{
      name: 'Cylinder Sales',
      columns: [
        xText('Date', (s) => s.sale_date),
        xText('Invoice', (s) => s.invoice_number),
        xText('Customer', (s) => s.customer?.name),
        xText('Phone', (s) => s.customer?.phone),
        xText('Branch', (s) => s.branch?.name),
        xNum('Cylinders', (s) => s.total_cylinders),
        xNum('Pending empty', (s) => s.pending_empties),
        xNum('Products', (s) => Number(s.products_amount) || ''),
        xNum('Service charges', (s) => Number(s.service_charges) || ''),
        xNum('Discount', (s) => Number(s.discount) || ''),
        xNum('Bill', (s) => Number(s.total_amount)),
        xNum('Paid at sale', (s) => Number(s.paid_amount)),
        xNum('Due', (s) => Number(s.due_amount)),
      ],
      rows: visibleSales,
    }]);

  return (
    <div className="space-y-6 fade-in-up">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">Cylinder Sale</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">Filled cylinders sold to registered customers</p>
        </div>
        <div className="page-actions">
          <ExcelButton onExport={exportExcel} count={visibleSales.length} />
          <SalePricesButton />
          {can('cylinder-sales.create') && (<button onClick={() => setFormSale(null)} className="btn-primary flex items-center space-x-2 text-sm shadow-md shadow-[#A5D6A7]/25 cursor-pointer">
          <FaPlus size={12} />
          <span>New Sale</span>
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
        <select value={filters.customer_id} onChange={(e) => setFilter('customer_id', e.target.value)} className={selectClass}>
          <option value="">All customers</option>
          {[...customers].sort((a, b) => a.name.localeCompare(b.name)).map((c) => (
            <option key={c.id} value={c.id}>{c.name} · {c.phone}</option>
          ))}
        </select>
        <input type="date" value={filters.from} onChange={(e) => setFilter('from', e.target.value)} className={dateClass} title="From date" />
        <input type="date" value={filters.to} onChange={(e) => setFilter('to', e.target.value)} className={dateClass} title="To date" />
        {Object.values(filters).some(Boolean) && (
          <button onClick={() => setFilters({ branch_id: '', customer_id: '', from: '', to: '' })}
            className="text-sm font-bold text-[#9B1C1C] dark:text-red-400 hover:underline cursor-pointer">
            Clear
          </button>
        )}
      </div>

      {/* Summary from the backend (for the selected filters) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="card-premium">
          <p className="text-xs text-slate-400 font-bold uppercase">Bills</p>
          <p className="text-2xl font-black mt-1 text-slate-900 dark:text-white">{summary?.total_sales ?? 0}</p>
        </div>
        <div className="card-premium">
          <p className="text-xs text-slate-400 font-bold uppercase">Total Bills</p>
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

      {/* Cylinders sold of each weight */}
      {!loading && soldByWeight.length > 0 && (
        <div className="card-premium">
          <p className="text-xs text-slate-400 font-bold uppercase">
            Cylinders sold by weight · Total <span className="text-slate-900 dark:text-white">{soldCylinders}</span>
          </p>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {soldByWeight.map((g) => (
              <div key={g.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{g.name} ({g.weight} kg)</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {g.kg.toLocaleString(undefined, { maximumFractionDigits: 2 })} kg gas · {formatCurrency(g.amount)}
                  </p>
                </div>
                <span className="text-2xl font-black text-slate-900 dark:text-white">{g.quantity}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">Loading sales...</div>
      ) : visibleSales.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
          <h3 className="text-lg font-black text-slate-900 dark:text-white">No Sales Found</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {sales.length ? 'Try another search.' : 'Click "New Sale" to sell cylinders.'}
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
                <th className={`${thClass} text-right`}>Cylinders</th>
                <th className={`${thClass} text-right`}>Pending Empty</th>
                <th className={`${thClass} text-right`}>Bill</th>
                <th className={`${thClass} text-right`}>Paid at Sale</th>
                <th className={`${thClass} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleSales.map((s) => (
                <tr key={s.id} onClick={() => setDetailSale(s)} title="View bill"
                  className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className={tdClass}>{s.sale_date}</td>
                  <td className={`${tdClass} font-mono text-xs font-bold`}>{s.invoice_number}</td>
                  <td className={tdClass}>
                    <div className="font-semibold flex flex-wrap lg:flex-nowrap items-center gap-1.5">
                      {s.customer?.name}
                      {/* Home / Shop is chosen on each cylinder row; a sale can have both */}
                      {saleForList(s.items).map((f) => (
                        <span key={f} className={`badge-premium ${f === 'shop' ? 'badge-warning' : 'badge-info'}`}>
                          {f === 'shop' ? 'Shop' : 'Home'}
                        </span>
                      ))}
                    </div>
                    <div className="text-xs text-slate-400">{s.customer?.phone}</div>
                  </td>
                  <td className={tdClass}>{s.branch?.name}</td>
                  <td className={`${tdClass} text-right`}>{s.total_cylinders}</td>
                  <td className={`${tdClass} text-right ${s.pending_empties > 0 ? 'font-bold text-amber-600 dark:text-amber-400' : ''}`}>{s.pending_empties}</td>
                  <td className={`${tdClass} text-right font-bold`}>{formatCurrency(Number(s.total_amount))}</td>
                  <td className={`${tdClass} text-right ${Number(s.due_amount) > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    {formatCurrency(Number(s.paid_amount))}
                  </td>
                  <td className={tdClass}>
                    <div className="flex items-center justify-end gap-1.5">
                      <button onClick={stop(() => setReceiptId(s.id))} title="Print bill"
                        className={`${iconBtnClass} border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800`}>
                        <FaPrint size={12} />
                      </button>
                      {can('cylinder-sales.update') && (<button onClick={stop(() => setFormSale(s))} title="Edit"
                        className={`${iconBtnClass} border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800`}>
                        <FaEdit size={12} />
                      </button>)}
                      {can('cylinder-sales.delete') && (<button onClick={stop(() => handleDelete(s))} title="Delete"
                        className={`${iconBtnClass} border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40`}>
                        <FaTrash size={12} />
                      </button>)}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </CardTable>
        </div>
      )}

      {/* Bill detail */}
      {detailSale && createPortal(
        <AnimatePresence>
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative my-auto w-full max-w-3xl bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
            >
              <div className="flex items-start justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
                <div>
                  <h3 className="text-xl font-bold">Sale {detailSale.invoice_number}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {detailSale.sale_date} · {detailSale.customer?.name} ({detailSale.customer?.phone}) · {detailSale.branch?.name}
                  </p>
                </div>
                <button onClick={() => setDetailSale(null)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer">
                  <FaTimes />
                </button>
              </div>

              <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-x-auto">
                <CardTable className="w-full">
                  <thead className="bg-slate-50 dark:bg-slate-800/60">
                    <tr>
                      <th className={thClass}>Cylinder</th>
                      <th className={thClass}>Reg</th>
                      <th className={thClass}>For</th>
                      <th className={`${thClass} text-right`}>Qty</th>
                      <th className={`${thClass} text-right`}>Rate</th>
                      <th className={`${thClass} text-right`}>Empty Back</th>
                      <th className={`${thClass} text-right`}>Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {detailSale.items.map((i) => (
                      <tr key={i.id}>
                        <td className={tdClass}>{i.cylinder_size?.name} ({Number(i.weight)} kg)</td>
                        <td className={tdClass}>{i.regulator_number}</td>
                        <td className={tdClass}>
                          <span className={`badge-premium ${i.sale_for === 'shop' ? 'badge-warning' : 'badge-info'}`}>
                            {i.sale_for === 'shop' ? 'Shop' : 'Home'}
                          </span>
                        </td>
                        <td className={`${tdClass} text-right`}>{i.quantity}</td>
                        <td className={`${tdClass} text-right`}>
                          {formatCurrency(Number(i.rate))}
                          <span className="text-xs text-slate-400"> / {i.rate_type === 'per_kg' ? 'kg' : 'cyl'}</span>
                        </td>
                        <td className={`${tdClass} text-right ${i.empty_returned < i.quantity ? 'text-amber-600 dark:text-amber-400 font-bold' : ''}`}>
                          {i.empty_returned} / {i.quantity}
                          {/* The customer's cylinder, when it was a different size / regulator */}
                          {i.empty_returned > 0 && i.empty_cylinder_size && (
                            <div className="text-[11px] font-normal text-slate-500">
                              gave {i.empty_cylinder_size.name} ({Number(i.empty_cylinder_size.weight)} kg) reg {i.empty_regulator_number}
                            </div>
                          )}
                        </td>
                        <td className={`${tdClass} text-right font-bold`}>{formatCurrency(Number(i.total_price))}</td>
                      </tr>
                    ))}
                  </tbody>
                </CardTable>
              </div>

              {/* Products sold on the same bill */}
              {detailSale.product_items?.length > 0 && (
                <div className="mt-3 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-slate-50 dark:bg-slate-800/60">
                      <tr>
                        <th className={thClass}>Product</th>
                        <th className={`${thClass} text-right`}>Qty</th>
                        <th className={`${thClass} text-right`}>Rate</th>
                        <th className={`${thClass} text-right`}>Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {detailSale.product_items.map((p) => (
                        <tr key={p.id}>
                          <td className={tdClass}>{p.product?.name}</td>
                          <td className={`${tdClass} text-right`}>{p.quantity}</td>
                          <td className={`${tdClass} text-right`}>{formatCurrency(Number(p.rate))}</td>
                          <td className={`${tdClass} text-right font-bold`}>{formatCurrency(Number(p.total_price))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Service / repair charges on the same bill */}
              {Number(detailSale.service_charges) > 0 && (
                <div className="mt-3 flex items-center justify-between px-4 py-2.5 border border-slate-200 dark:border-slate-800 rounded-2xl text-sm">
                  <div>
                    <span className="font-semibold">Service charges</span>
                    {detailSale.service_note && <span className="text-slate-500"> · {detailSale.service_note}</span>}
                  </div>
                  <strong>{formatCurrency(Number(detailSale.service_charges))}</strong>
                </div>
              )}

              <div className="mt-4 space-y-1 text-sm text-right">
                {Number(detailSale.discount) > 0 && <div>Discount: <strong className="text-amber-600 dark:text-amber-400">− {formatCurrency(Number(detailSale.discount))}</strong></div>}
                <div>Bill: <strong>{formatCurrency(Number(detailSale.total_amount))}</strong></div>
                <div>
                  Paid at sale: <strong className="text-emerald-600 dark:text-emerald-400">{formatCurrency(Number(detailSale.paid_amount))}</strong>
                  {detailSale.payment && (
                    <span className="text-xs text-slate-400"> · {detailSale.payment.payment_method}{detailSale.payment.reference_no ? ` · ${detailSale.payment.reference_no}` : ''}</span>
                  )}
                </div>
                <div>Balance due: <strong className="text-rose-600 dark:text-rose-400">{formatCurrency(Number(detailSale.due_amount))}</strong></div>
                {detailSale.pending_empties > 0 && (
                  <div className="text-amber-600 dark:text-amber-400">Pending empty cylinders: <strong>{detailSale.pending_empties}</strong> (take back from the customer ledger)</div>
                )}
                {detailSale.description && <div className="text-xs text-slate-500">Note: {detailSale.description}</div>}
              </div>

              <div className="mt-5 pt-4 form-actions flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                <button onClick={() => setReceiptId(detailSale.id)}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <FaPrint /> Print
                </button>
                {can('cylinder-sales.delete') && (<button onClick={() => handleDelete(detailSale)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-sm font-semibold hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer">
                  <FaTrash size={12} /> Delete
                </button>)}
                {can('cylinder-sales.update') && (<button onClick={() => setFormSale(detailSale)} className="btn-primary flex items-center gap-2 cursor-pointer">
                  <FaEdit size={12} /> Edit
                </button>)}
              </div>
            </motion.div>
          </div>
        </AnimatePresence>,
        document.body
      )}

      {/* Add / Edit form */}
      {formSale !== undefined && (
        <CylinderSaleForm
          sale={formSale}
          onClose={() => setFormSale(undefined)}
          onSaved={handleSaved}
        />
      )}

      {receiptId && <SaleReceipt type="cylinder" saleId={receiptId} onClose={() => setReceiptId(null)} />}
      {messageSaleId && <SaleMessage type="cylinder" saleId={messageSaleId} onClose={() => setMessageSaleId(null)} />}
    </div>
  );
};

export default CylinderSale;
