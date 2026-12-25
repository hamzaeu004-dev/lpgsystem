import React, { useEffect, useMemo, useState } from 'react';
import ExcelButton from '../common/ExcelButton';
import { downloadExcel, xNum, xText, fileDate } from '../../utils/excel';
import { can } from '../../utils/permissions';
import { createPortal } from 'react-dom';
import { useSelector, useDispatch } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { fetchCylinderPurchases } from '../../features/purchases/purchaseSlice';
import { purchaseAPI } from '../../features/purchases/purchaseAPI';
import { fetchSuppliers } from '../../features/suppliers/supplierSlice';
import { fetchSizes } from '../../features/cylinders/cylinderSlice';
import { formatCurrency } from '../../utils/helpers';
import CylinderPurchaseForm from '../purchase/CylinderPurchaseForm';
import SetPriceForm from '../purchase/SetPriceForm';
import { FaPlus, FaSearch, FaTimes, FaEdit, FaTrash, FaTag, FaReceipt } from 'react-icons/fa';
import CardTable from '../common/CardTable';
import ReceiptWindow from '../common/ReceiptWindow';
import { purchaseMessage } from '../../utils/messages';
import PurchaseSlip from '../purchase/PurchaseSlip';
import SizeBoughtCards from '../purchase/SizeBoughtCards';

const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';
const selectClass =
  'px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none cursor-pointer';
const iconBtnClass = 'p-2 rounded-lg border cursor-pointer transition-colors';

const isPending = (p) => p.status === 'pending_price';

// Stock added by a branch user; the admin still has to set the price
const PendingBadge = () => (
  <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
    Price pending
  </span>
);

const countBy = (p, condition) =>
  p.items.filter((i) => i.condition === condition).reduce((sum, i) => sum + Number(i.quantity), 0);

const CylinderPurchase = () => {
  const dispatch = useDispatch();
  const { cylinderPurchases: purchases, loadingCylinder: loading } = useSelector((state) => state.purchases);
  const { shops } = useSelector((state) => state.shops);
  const { suppliers } = useSelector((state) => state.suppliers);
  const { sizes } = useSelector((state) => state.cylinders);

  const [branchFilter, setBranchFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [formPurchase, setFormPurchase] = useState(undefined); // undefined = closed, null = new, object = edit
  const [detailPurchase, setDetailPurchase] = useState(null);
  const [pricePurchase, setPricePurchase] = useState(null); // purchase whose prices the admin is setting

  const [slipId, setSlipId] = useState(null); // purchase whose slip is open
  const slipPurchase = purchases.find((p) => p.id === slipId);
  const canPrice = can('cylinder-purchases.price');
  // A purchase that already has its price can only be edited by someone who sets prices
  const canEdit = (p) => can('cylinder-purchases.update') && (isPending(p) || canPrice);

  useEffect(() => {
    dispatch(fetchCylinderPurchases());
    dispatch(fetchSuppliers());
    dispatch(fetchSizes());
  }, [dispatch]);

  const visiblePurchases = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return purchases.filter((p) => {
      if (branchFilter && p.branch_id !== Number(branchFilter)) return false;
      if (supplierFilter && p.supplier_id !== Number(supplierFilter)) return false;
      if (statusFilter && p.status !== statusFilter) return false;
      if (!term) return true;
      return p.invoice_number.toLowerCase().includes(term) || (p.supplier?.name || '').toLowerCase().includes(term);
    });
  }, [purchases, branchFilter, supplierFilter, statusFilter, searchTerm]);

  const pendingCount = purchases.filter(isPending).length;

  const totals = visiblePurchases.reduce(
    (t, p) => ({
      filled: t.filled + countBy(p, 'filled'),
      empty: t.empty + countBy(p, 'empty'),
      amount: t.amount + Number(p.total_amount),
      paid: t.paid + Number(p.paid_amount),
    }),
    { filled: 0, empty: 0, amount: 0, paid: 0 }
  );

  // Reload this list and supplier balances after any change
  const reloadAfterChange = () => {
    dispatch(fetchCylinderPurchases());
    dispatch(fetchSuppliers());
  };

  const handleSaved = (created) => {
    if (created?.id) setSlipId(created.id);
    setFormPurchase(undefined);
    setPricePurchase(null);
    setDetailPurchase(null);
    reloadAfterChange();
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete purchase ${p.invoice_number}? These cylinders will be removed from stock and the ledger entry reversed.`)) return;
    try {
      await purchaseAPI.deleteCylinder(p.id);
      toast.success('Purchase deleted. Stock and ledger reversed.');
      setDetailPurchase(null);
      reloadAfterChange();
    } catch {
      // e.g. cylinders already sold — shown by interceptor
    }
  };

  const stop = (fn) => (e) => {
    e.stopPropagation();
    fn();
  };

  // Download the purchases shown as Excel (prices only for users who may see them)
  const exportExcel = () =>
    downloadExcel(`cylinder-purchases-${fileDate()}`, [{
      name: 'Cylinder Purchases',
      columns: [
        xText('Date', (p) => p.purchase_date),
        xText('Invoice', (p) => p.invoice_number),
        xText('Supplier', (p) => p.supplier?.name),
        xText('Branch', (p) => p.branch?.name),
        xNum('Filled', (p) => countBy(p, 'filled')),
        xNum('Empty', (p) => countBy(p, 'empty')),
        ...(canPrice ? [
          xNum('Bill', (p) => (isPending(p) ? '' : Number(p.total_amount))),
          xNum('Paid', (p) => Number(p.paid_amount)),
        ] : []),
        xText('Status', (p) => (isPending(p) ? 'Price pending' : '')),
      ],
      rows: visiblePurchases,
    }]);

  return (
    <div className="space-y-6 fade-in-up">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">New Cylinder Purchase</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">New cylinders bought filled or empty, priced per cylinder</p>
        </div>
        <div className="page-actions">
          <ExcelButton onExport={exportExcel} count={visiblePurchases.length} />
          {can('cylinder-purchases.create') && (<button onClick={() => setFormPurchase(null)} className="btn-primary flex items-center space-x-2 text-sm shadow-md shadow-[#A5D6A7]/25 cursor-pointer">
          <FaPlus size={12} />
          <span>New Purchase</span>
        </button>)}
        </div>
      </div>

      {/* Filters */}
      <div className="filter-bar flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-auto">
          <FaSearch className="absolute left-3.5 top-3 text-slate-400 dark:text-slate-500" size={14} />
          <input
            type="text"
            placeholder="Invoice no or supplier..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7] w-full sm:w-64"
          />
        </div>
        <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className={selectClass}>
          <option value="">All branches</option>
          {shops.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <select value={supplierFilter} onChange={(e) => setSupplierFilter(e.target.value)} className={selectClass}>
          <option value="">All suppliers</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={selectClass}>
          <option value="">All status</option>
          <option value="pending_price">Price pending{pendingCount ? ` (${pendingCount})` : ''}</option>
          <option value="completed">Price set</option>
        </select>
      </div>

      {/* Reminder for the admin: stock added by branches without price */}
      {canPrice && pendingCount > 0 && statusFilter !== 'pending_price' && (
        <button onClick={() => setStatusFilter('pending_price')}
          className="w-full text-left px-4 py-3 rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-sm text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/50 cursor-pointer">
          <strong>{pendingCount}</strong> purchase{pendingCount > 1 ? 's are' : ' is'} waiting for a price. Click to show {pendingCount > 1 ? 'them' : 'it'}.
        </button>
      )}

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="card-premium">
          <p className="text-xs text-slate-400 font-bold uppercase">Filled Bought</p>
          <p className="text-2xl font-black mt-1 text-slate-900 dark:text-white">{totals.filled}</p>
        </div>
        <div className="card-premium">
          <p className="text-xs text-slate-400 font-bold uppercase">Empty Bought</p>
          <p className="text-2xl font-black mt-1 text-slate-900 dark:text-white">{totals.empty}</p>
        </div>
        {/* Money is shown only to users who set prices */}
        {canPrice && (
          <>
        <div className="card-premium">
          <p className="text-xs text-slate-400 font-bold uppercase">Total Bills</p>
          <p className="text-2xl font-black mt-1 text-rose-600 dark:text-rose-400">{formatCurrency(totals.amount)}</p>
        </div>
        <div className="card-premium">
          <p className="text-xs text-slate-400 font-bold uppercase">Paid at Purchase</p>
          <p className="text-2xl font-black mt-1 text-emerald-600 dark:text-emerald-400">{formatCurrency(totals.paid)}</p>
        </div>
          </>
        )}
      </div>

      <SizeBoughtCards sizes={sizes} purchases={visiblePurchases} caption="Bought" showMoney={canPrice}
        detail={(rows) => {
          const count = (condition) => rows.filter((i) => i.condition === condition).reduce((n, i) => n + Number(i.quantity), 0);
          return (
            <>
              <span className="text-emerald-600 dark:text-emerald-400">{count('filled')} filled</span>
              <span className="text-slate-400"> · </span>
              <span className="text-rose-600 dark:text-rose-400">{count('empty')} empty</span>
            </>
          );
        }} />

      {/* List */}
      {loading ? (
        <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">Loading purchases...</div>
      ) : visiblePurchases.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
          <h3 className="text-lg font-black text-slate-900 dark:text-white">No Purchases Found</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {purchases.length ? 'Try another search or filter.' : 'Click "New Purchase" to record new cylinders.'}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <CardTable className="w-full">
            <thead className="bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className={thClass}>Date</th>
                <th className={thClass}>Invoice</th>
                <th className={thClass}>Supplier</th>
                <th className={thClass}>Branch</th>
                <th className={`${thClass} text-right`}>Filled</th>
                <th className={`${thClass} text-right`}>Empty</th>
                {canPrice && <th className={`${thClass} text-right`}>Bill</th>}
                {canPrice && <th className={`${thClass} text-right`}>Paid</th>}
                <th className={`${thClass} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visiblePurchases.map((p) => (
                <tr key={p.id} onClick={() => setDetailPurchase(p)} title="View bill"
                  className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className={tdClass}>{p.purchase_date}</td>
                  <td className={`${tdClass} font-mono text-xs font-bold whitespace-nowrap`}>{p.invoice_number}{isPending(p) && <PendingBadge />}</td>
                  <td className={tdClass}>{p.supplier?.name}</td>
                  <td className={tdClass}>{p.branch?.name}</td>
                  <td className={`${tdClass} text-right`}>{countBy(p, 'filled')}</td>
                  <td className={`${tdClass} text-right`}>{countBy(p, 'empty')}</td>
                  {canPrice && <td className={`${tdClass} text-right font-bold text-rose-600 dark:text-rose-400`}>{isPending(p) ? '-' : formatCurrency(Number(p.total_amount))}</td>}
                  {canPrice && <td className={`${tdClass} text-right text-emerald-600 dark:text-emerald-400`}>{formatCurrency(Number(p.paid_amount))}</td>}
                  <td className={tdClass}>
                    <div className="flex items-center justify-end gap-1.5">
                      {canPrice && isPending(p) && (<button onClick={stop(() => setPricePurchase(p))} title="Set price"
                        className={`${iconBtnClass} border-amber-200 dark:border-amber-900 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40`}>
                        <FaTag size={12} />
                      </button>)}
                      <button onClick={stop(() => setSlipId(p.id))} title="Invoice slip" aria-label="Invoice slip"
                        className={`${iconBtnClass} border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800`}>
                        <FaReceipt size={12} />
                      </button>
                      {canEdit(p) && (<button onClick={stop(() => setFormPurchase(p))} title="Edit"
                        className={`${iconBtnClass} border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800`}>
                        <FaEdit size={12} />
                      </button>)}
                      {can('cylinder-purchases.delete') && (<button onClick={stop(() => handleDelete(p))} title="Delete"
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
      {detailPurchase && createPortal(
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
                  <h3 className="text-xl font-bold">New Cylinders {detailPurchase.invoice_number}{isPending(detailPurchase) && <PendingBadge />}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {detailPurchase.purchase_date} · {detailPurchase.supplier?.name} · {detailPurchase.branch?.name}
                  </p>
                </div>
                <button onClick={() => setDetailPurchase(null)}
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
                      <th className={thClass}>Condition</th>
                      <th className={`${thClass} text-right`}>Qty</th>
                      {canPrice && (
                        <>
                          <th className={`${thClass} text-right`}>Cylinder</th>
                          <th className={`${thClass} text-right`}>Gas</th>
                          <th className={`${thClass} text-right`}>Total</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {detailPurchase.items.map((i) => (
                      <tr key={i.id}>
                        <td className={tdClass}>{i.cylinder_size?.name} ({Number(i.weight)} kg)</td>
                        <td className={tdClass}>{i.regulator_number}</td>
                        <td className={tdClass}>
                          <span className={`badge-premium ${i.condition === 'filled' ? 'badge-success' : 'badge-warning'}`}>
                            {i.condition === 'filled' ? 'Filled' : 'Empty'}
                          </span>
                        </td>
                        <td className={`${tdClass} text-right`}>{i.quantity}</td>
                        {canPrice && (
                          <>
                            <td className={`${tdClass} text-right`}>{i.cylinder_price === null ? '-' : formatCurrency(Number(i.cylinder_price))}</td>
                            <td className={`${tdClass} text-right`}>{Number(i.gas_price) ? formatCurrency(Number(i.gas_price)) : '-'}</td>
                            <td className={`${tdClass} text-right font-bold`}>{isPending(detailPurchase) ? '-' : formatCurrency(Number(i.total_price))}</td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </CardTable>
              </div>

              {isPending(detailPurchase) || !canPrice ? (
              <div className="mt-4 text-sm text-right">
                {isPending(detailPurchase)
                  ? <div className="text-amber-700 dark:text-amber-300">Stock is added. The price is not set yet, so nothing is in the supplier ledger.</div>
                  : <div className="text-slate-500">The price has been set by the admin.</div>}
                {detailPurchase.description && <div className="text-xs text-slate-500">Note: {detailPurchase.description}</div>}
              </div>
              ) : (
              <div className="mt-4 space-y-1 text-sm text-right">
                <div>Bill: <strong className="text-rose-600 dark:text-rose-400">{formatCurrency(Number(detailPurchase.total_amount))}</strong></div>
                <div>
                  Paid at purchase: <strong className="text-emerald-600 dark:text-emerald-400">{formatCurrency(Number(detailPurchase.paid_amount))}</strong>
                  {detailPurchase.payment && (
                    <span className="text-xs text-slate-400"> · {detailPurchase.payment.payment_method}{detailPurchase.payment.reference_no ? ` · ${detailPurchase.payment.reference_no}` : ''}</span>
                  )}
                </div>
                <div>Balance due: <strong>{formatCurrency(Number(detailPurchase.due_amount))}</strong></div>
                {detailPurchase.description && <div className="text-xs text-slate-500">Note: {detailPurchase.description}</div>}
              </div>
              )}

              <div className="mt-5 pt-4 form-actions flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                {can('cylinder-purchases.delete') && (<button onClick={() => handleDelete(detailPurchase)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-sm font-semibold hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer">
                  <FaTrash size={12} /> Delete
                </button>)}
                <button onClick={() => setSlipId(detailPurchase.id)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <FaReceipt size={12} /> Slip
                </button>
                {canEdit(detailPurchase) && (<button onClick={() => setFormPurchase(detailPurchase)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <FaEdit size={12} /> Edit
                </button>)}
                {canPrice && isPending(detailPurchase) && (<button onClick={() => setPricePurchase(detailPurchase)} className="btn-primary flex items-center gap-2 cursor-pointer">
                  <FaTag size={12} /> Set Price
                </button>)}
              </div>
            </motion.div>
          </div>
        </AnimatePresence>,
        document.body
      )}

      {/* Add / Edit form */}
      {formPurchase !== undefined && (
        <CylinderPurchaseForm
          purchase={formPurchase}
          onClose={() => setFormPurchase(undefined)}
          onSaved={handleSaved}
        />
      )}

      {/* Admin sets the prices of a price-pending purchase */}
      {pricePurchase && (
        <SetPriceForm type="cylinder" purchase={pricePurchase} onClose={() => setPricePurchase(null)} onSaved={handleSaved} />
      )}

      {/* Invoice slip: opens after saving and from the list */}
      {slipId && (
        <ReceiptWindow
          ready={purchases.some((p) => p.id === slipId)}
          slip={{
            name: `Purchase-${slipId}`,
            render: (props) => <PurchaseSlip kind="cylinder" showPrice={canPrice} purchase={purchases.find((p) => p.id === slipId) || null} {...props} />,
          }}
          customer={slipPurchase?.supplier?.phone ? slipPurchase.supplier : null}
          text={slipPurchase ? purchaseMessage({ purchase: slipPurchase, showPrice: canPrice, kind: 'purchaseCylinder' }) : ''}
          onClose={() => setSlipId(null)}
        />
      )}
    </div>
  );
};

export default CylinderPurchase;
