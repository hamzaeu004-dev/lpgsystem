import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ExcelButton from '../common/ExcelButton';
import { downloadExcel, xNum, xText, fileDate } from '../../utils/excel';
import { can } from '../../utils/permissions';
import { createPortal } from 'react-dom';
import { useSelector, useDispatch } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { FaGasPump, FaPlus, FaTimes, FaEdit, FaTrash, FaPowerOff, FaBoxes, FaWarehouse, FaExchangeAlt } from 'react-icons/fa';
import toast from 'react-hot-toast';
import { formatCurrency } from '../../utils/helpers';
import {
  fetchSizes,
  createSize,
  updateSize,
  deleteSize,
  fetchStock,
  saveOpeningStock,
} from '../../features/cylinders/cylinderSlice';
import CardTable from '../common/CardTable';
import { cylinderAPI } from '../../features/cylinders/cylinderAPI';
import TransferForm from '../stock/TransferForm';
import TransferList from '../stock/TransferList';
import SizeStockCards from '../stock/SizeStockCards';
import { notifyTransferChanged, stockTransferAPI, transferLabel, transferQuantity } from '../../features/stockTransfers/stockTransferAPI';
import { REGULATORS } from '../../utils/constants';

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7]';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';
const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';

const emptyStockFilter = { size: '', regulator: '', condition: '' }; // '' = all
const filterClass =
  'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white cursor-pointer';
const emptyOpeningRow = { cylinder_size_id: '', regulator_number: 22, filled_quantity: 0, empty_quantity: 0 };

// Shared modal frame
const Modal = ({ title, onClose, children }) =>
  createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative my-auto w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
            <h3 className="text-xl font-bold">{title}</h3>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <FaTimes />
            </button>
          </div>
          {children}
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );

const Cylinders = () => {
  const dispatch = useDispatch();
  const { shops } = useSelector((state) => state.shops);
  const { sizes, stocks, loadingSizes, loadingStock } = useSelector((state) => state.cylinders);

  // 'stock' | 'transfers' | 'sizes' (in the URL, so the bell can open /cylinders?tab=transfers)
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = ['transfers', 'sizes'].includes(searchParams.get('tab')) ? searchParams.get('tab') : 'stock';
  const setTab = (key) => setSearchParams(key === 'stock' ? {} : { tab: key }, { replace: true });
  const [branchFilter, setBranchFilter] = useState(''); // '' = all branches

  // Size modal
  const [sizeModalOpen, setSizeModalOpen] = useState(false);
  const [editingSize, setEditingSize] = useState(null);
  const [sizeForm, setSizeForm] = useState({ name: '', weight: '', empty_value: '', filled_value: '', for_parchun: false, parchun_loss_kg: '' });

  // Opening stock modal
  const [openingModalOpen, setOpeningModalOpen] = useState(false);
  const [openingBranch, setOpeningBranch] = useState('');
  const [openingRows, setOpeningRows] = useState([emptyOpeningRow]);

  // Edit a stock row (fix a wrong count)
  const [editStock, setEditStock] = useState(null); // { id, label, filled_quantity, empty_quantity }

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    dispatch(fetchSizes());
  }, [dispatch]);

  // Reload stock whenever the branch filter changes
  useEffect(() => {
    dispatch(fetchStock(branchFilter));
  }, [dispatch, branchFilter]);

  // Transfers between branches (same branch filter)
  const [transferData, setTransferData] = useState(null); // { transfers, branches }
  const [transferOpen, setTransferOpen] = useState(false);
  const loadTransfers = useCallback(() => {
    let active = true;
    stockTransferAPI.getAll(branchFilter ? { branch_id: branchFilter } : {})
      .then((res) => active && setTransferData(res.data))
      .catch(() => active && setTransferData((d) => d || { transfers: [], branches: [] }));
    return () => {
      active = false;
    };
  }, [branchFilter]);

  useEffect(() => loadTransfers(), [loadTransfers, tab]);

  const afterTransfer = () => {
    loadTransfers();
    dispatch(fetchStock(branchFilter));
    notifyTransferChanged();
  };

  const transfers = transferData?.transfers;
  const branches = transferData?.branches || [];
  const onTheWay = (transfers || []).filter((t) => t.status === 'sent').reduce((sum, t) => sum + transferQuantity(t), 0);

  // Stock filters (done in the browser; cards and Excel follow them)
  const [stockFilter, setStockFilter] = useState(emptyStockFilter);
  const { size: sizeFilter, regulator, condition } = stockFilter;
  const showFilled = condition !== 'empty';
  const showEmpty = condition !== 'filled';
  const visibleStocks = stocks.filter(
    (s) =>
      (!sizeFilter || s.cylinder_size_id === Number(sizeFilter)) &&
      (!regulator || s.regulator_number === Number(regulator)) &&
      (!condition || s[`${condition}_quantity`] > 0)
  );
  const sumOf = (key) => visibleStocks.reduce((sum, s) => sum + Number(s[key] || 0), 0);
  const totals = {
    filled: showFilled ? sumOf('filled_quantity') : 0,
    empty: showEmpty ? sumOf('empty_quantity') : 0,
    filledValue: showFilled ? sumOf('filled_value') : 0,
    emptyValue: showEmpty ? sumOf('empty_value') : 0,
  };
  const isFiltered = Boolean(sizeFilter || regulator || condition);

  const activeSizes = sizes.filter((s) => s.status);
  // Weight cards follow the weight and regulator filters; they always show both filled and empty
  const cardStocks = stocks.filter((s) => !regulator || s.regulator_number === Number(regulator));
  const cardSizes = sizes.filter((z) =>
    sizeFilter ? z.id === Number(sizeFilter) : z.status || stocks.some((s) => s.cylinder_size_id === z.id)
  );

  // Download the open tab (stock, transfers or cylinder sizes) as Excel
  const exportExcel = () =>
    tab === 'transfers'
      ? downloadExcel(`cylinder-transfers-${fileDate()}`, [{
        name: 'Transfers',
        columns: [
          xText('Date', (t) => new Date(t.created_at).toLocaleString('en-GB')),
          xText('From', (t) => t.from_branch?.name),
          xText('To', (t) => t.to_branch?.name),
          xText('Cylinders', transferLabel),
          xNum('Quantity', (t) => t.quantity),
          xText('Status', (t) => (t.status === 'sent' ? 'on the way' : t.status)),
          xText('Sent by', (t) => t.creator?.name),
          xText('Note', (t) => t.note),
        ],
        rows: transfers || [],
      }])
      : tab === 'stock'
      ? downloadExcel(`stock-${fileDate()}`, [{
        name: 'Stock',
        columns: [
          xText('Branch', (s) => s.branch),
          xText('Cylinder', (s) => `${s.cylinder_size} (${Number(s.weight)} kg)`),
          xText('Regulator', (s) => s.regulator_number),
          ...(showFilled ? [xNum('Filled', (s) => Number(s.filled_quantity))] : []),
          ...(showEmpty ? [xNum('Empty', (s) => Number(s.empty_quantity))] : []),
          ...(condition ? [] : [xNum('Total', (s) => Number(s.total_cylinders))]),
          ...(showFilled ? [xNum('Filled value', (s) => Number(s.filled_value || 0))] : []),
          ...(showEmpty ? [xNum('Empty value', (s) => Number(s.empty_value || 0))] : []),
          ...(condition ? [] : [xNum('Total value', (s) => Number(s.total_value || 0))]),
        ],
        rows: visibleStocks,
      }])
      : downloadExcel(`cylinder-weights-${fileDate()}`, [{
        name: 'Cylinder Weights',
        columns: [
          xText('Name', (z) => z.name),
          xNum('Gas weight (kg)', (z) => Number(z.weight)),
          xNum('Empty value', (z) => Number(z.empty_value || 0)),
          xNum('Filled value', (z) => Number(z.filled_value || 0)),
          xText('Status', (z) => (z.status ? 'Active' : 'Inactive')),
        ],
        rows: sizes,
      }]);

  // ---------- Size actions ----------
  const openAddSize = () => {
    setEditingSize(null);
    setSizeForm({ name: '', weight: '', empty_value: '', filled_value: '', for_parchun: false, parchun_loss_kg: '' });
    setSizeModalOpen(true);
  };

  const openEditSize = (size) => {
    setEditingSize(size);
    setSizeForm({
      name: size.name,
      weight: size.weight,
      empty_value: Number(size.empty_value) || '',
      filled_value: Number(size.filled_value) || '',
      for_parchun: Boolean(size.for_parchun),
      parchun_loss_kg: Number(size.parchun_loss_kg) || '',
    });
    setSizeModalOpen(true);
  };

  // Empty value fields are sent as 0
  const sizeData = () => ({
    ...sizeForm,
    empty_value: Number(sizeForm.empty_value) || 0,
    filled_value: Number(sizeForm.filled_value) || 0,
    parchun_loss_kg: sizeForm.for_parchun ? Number(sizeForm.parchun_loss_kg) || 0 : 0,
  });

  const handleSizeSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingSize) {
        await dispatch(updateSize({ id: editingSize.id, data: sizeData() })).unwrap();
        toast.success('Cylinder weight updated.');
      } else {
        await dispatch(createSize(sizeData())).unwrap();
        toast.success('Cylinder weight added.');
      }
      setSizeModalOpen(false);
      dispatch(fetchStock(branchFilter)); // stock value uses the size values
    } catch {
      // Error message is already shown by the axios interceptor
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSize = async (size) => {
    try {
      await dispatch(updateSize({ id: size.id, data: { status: !size.status } })).unwrap();
      toast.success(size.status ? 'Cylinder weight deactivated.' : 'Cylinder weight activated.');
    } catch {
      // shown by interceptor
    }
  };

  const handleDeleteSize = async (size) => {
    if (!window.confirm(`Delete cylinder weight "${size.name}"?`)) return;
    try {
      await dispatch(deleteSize(size.id)).unwrap();
      toast.success('Cylinder weight deleted.');
    } catch {
      // e.g. "This cylinder weight is used in stock..." — shown by interceptor
    }
  };

  // ---------- Stock row edit / delete ----------
  const stockLabel = (s) => `${s.branch} · ${s.cylinder_size} (${Number(s.weight)} kg) · Reg ${s.regulator_number}`;

  const handleStockEditSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await cylinderAPI.updateStock(editStock.id, {
        filled_quantity: Number(editStock.filled_quantity),
        empty_quantity: Number(editStock.empty_quantity),
      });
      toast.success('Stock updated.');
      setEditStock(null);
      dispatch(fetchStock(branchFilter));
    } catch {
      // shown by interceptor
    } finally {
      setSaving(false);
    }
  };

  const handleStockDelete = async (s) => {
    if (!window.confirm(`Delete this stock row?\n${stockLabel(s)}\n${s.filled_quantity} filled and ${s.empty_quantity} empty cylinders will be removed from stock.`)) return;
    try {
      await cylinderAPI.deleteStock(s.id);
      toast.success('Stock deleted.');
      dispatch(fetchStock(branchFilter));
    } catch {
      // shown by interceptor
    }
  };

  // ---------- Opening stock actions ----------
  const openOpeningStock = () => {
    setOpeningBranch(branchFilter || shops[0]?.id || '');
    setOpeningRows([{ ...emptyOpeningRow, cylinder_size_id: activeSizes[0]?.id || '' }]);
    setOpeningModalOpen(true);
  };

  const updateOpeningRow = (index, field, value) => {
    setOpeningRows((rows) => rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  };

  const handleOpeningSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await dispatch(
        saveOpeningStock({
          branch_id: Number(openingBranch),
          items: openingRows.map((row) => ({
            cylinder_size_id: Number(row.cylinder_size_id),
            regulator_number: Number(row.regulator_number),
            filled_quantity: Number(row.filled_quantity),
            empty_quantity: Number(row.empty_quantity),
          })),
        })
      ).unwrap();
      toast.success('Opening stock saved.');
      setOpeningModalOpen(false);
      dispatch(fetchStock(branchFilter));
    } catch {
      // shown by interceptor
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 fade-in-up">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight flex items-center space-x-3">
            <FaGasPump className="text-[#9B1C1C] dark:text-red-400" />
            <span>Stock</span>
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">
            Filled and empty cylinders per branch, and what they are worth
          </p>
        </div>

        <div className="page-actions">
        <ExcelButton onExport={exportExcel} count={{ stock: visibleStocks.length, transfers: transfers?.length || 0, sizes: sizes.length }[tab]} />
        {tab !== 'sizes' && branches.length > 1 && can('stock.transfer') && (
          <button onClick={() => setTransferOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer whitespace-nowrap">
            <FaExchangeAlt size={12} /> Transfer
          </button>
        )}
        {tab !== 'sizes' ? (
          can('stock.create') && (<button onClick={openOpeningStock} className="btn-primary flex items-center space-x-2 text-sm cursor-pointer shrink-0">
            <FaPlus size={12} />
            <span>Opening Stock</span>
          </button>)
        ) : (
          can('stock.create') && (<button onClick={openAddSize} className="btn-primary flex items-center space-x-2 text-sm cursor-pointer shrink-0">
            <FaPlus size={12} />
            <span>Add Cylinder Weight</span>
          </button>)
        )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'stock', label: 'Stock', icon: FaWarehouse },
          { key: 'transfers', label: 'Transfers', icon: FaExchangeAlt },
          { key: 'sizes', label: 'Cylinder Weights', icon: FaBoxes },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border cursor-pointer transition-colors ${
              tab === key
                ? 'bg-[#9B1C1C] text-white border-[#9B1C1C]'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Icon /> {label}
          </button>
        ))}
      </div>

      {/* ---------- STOCK TAB ---------- */}
      {tab !== 'sizes' && (
        <div className="filter-bar flex flex-wrap items-center gap-3">
          <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} title="Branch" className={filterClass}>
            <option value="">All Branches</option>
            {shops.map((shop) => (
              <option key={shop.id} value={shop.id}>{shop.name}</option>
            ))}
          </select>
          {tab === 'stock' && (
            <>
              <select value={sizeFilter} onChange={(e) => setStockFilter({ ...stockFilter, size: e.target.value })} title="Weight" className={filterClass}>
                <option value="">All weights</option>
                {sizes.map((z) => (
                  <option key={z.id} value={z.id}>{z.name} ({Number(z.weight)} kg)</option>
                ))}
              </select>
              <select value={regulator} onChange={(e) => setStockFilter({ ...stockFilter, regulator: e.target.value })} title="Regulator" className={filterClass}>
                <option value="">All regulators</option>
                {REGULATORS.map((r) => <option key={r} value={r}>Regulator {r}</option>)}
              </select>
              <select value={condition} onChange={(e) => setStockFilter({ ...stockFilter, condition: e.target.value })} title="Filled / empty" className={filterClass}>
                <option value="">Filled and empty</option>
                <option value="filled">Filled only</option>
                <option value="empty">Empty only</option>
              </select>
              {isFiltered && (
                <button onClick={() => setStockFilter(emptyStockFilter)} className="text-sm font-bold text-[#9B1C1C] dark:text-red-400 hover:underline cursor-pointer">
                  Clear
                </button>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'transfers' && <TransferList transfers={transfers} onChanged={afterTransfer} />}

      {tab === 'stock' && (
        <>
          {onTheWay > 0 && (
            <button onClick={() => setTab('transfers')}
              className="w-full text-left px-4 py-3 rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-sm text-amber-800 dark:text-amber-300 cursor-pointer">
              {onTheWay} cylinder{onTheWay > 1 ? 's are' : ' is'} on the way between branches (not counted below). <span className="font-bold underline">See transfers</span>
            </button>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card-premium">
              <p className="text-xs text-slate-400 font-bold uppercase">Total Cylinders</p>
              <p className="text-3xl font-black text-slate-900 dark:text-white mt-1">{totals.filled + totals.empty}</p>
              <p className="text-sm font-bold text-slate-500 mt-1">Value: {formatCurrency(totals.filledValue + totals.emptyValue)}</p>
            </div>
            <div className="card-premium border-l-4 border-l-emerald-500">
              <p className="text-xs text-slate-400 font-bold uppercase">Filled</p>
              <p className="text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{totals.filled}</p>
              <p className="text-sm font-bold text-slate-500 mt-1">Value: {formatCurrency(totals.filledValue)}</p>
            </div>
            <div className="card-premium border-l-4 border-l-rose-600">
              <p className="text-xs text-slate-400 font-bold uppercase">Empty</p>
              <p className="text-3xl font-black text-rose-600 dark:text-rose-400 mt-1">{totals.empty}</p>
              <p className="text-sm font-bold text-slate-500 mt-1">Value: {formatCurrency(totals.emptyValue)}</p>
            </div>
          </div>
          <p className="text-xs text-slate-400 -mt-2">Empty value comes from Cylinder Weights. Filled value = empty value + gas price of the last purchase.</p>

          {!loadingStock && <SizeStockCards sizes={cardSizes} stocks={cardStocks} />}

          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
            {loadingStock ? (
              <p className="p-8 text-center text-sm text-slate-500">Loading stock...</p>
            ) : stocks.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">No stock yet. Click "Opening Stock" to add the cylinders you already have.</p>
            ) : visibleStocks.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">No cylinders match these filters.</p>
            ) : (
              <CardTable className="w-full">
                <thead className="bg-slate-50 dark:bg-slate-800/60">
                  <tr>
                    <th className={thClass}>Branch</th>
                    <th className={thClass}>Cylinder</th>
                    <th className={thClass}>Regulator</th>
                    {showFilled && <th className={thClass}>Filled</th>}
                    {showEmpty && <th className={thClass}>Empty</th>}
                    {!condition && <th className={thClass}>Total</th>}
                    {showFilled && <th className={`${thClass} text-right`}>Filled Value</th>}
                    {showEmpty && <th className={`${thClass} text-right`}>Empty Value</th>}
                    {!condition && <th className={`${thClass} text-right`}>Total Value</th>}
                    {(can('stock.update') || can('stock.delete')) && <th className={`${thClass} text-right`}>Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visibleStocks.map((s) => (
                    <tr key={s.id}>
                      <td className={tdClass}>{s.branch}</td>
                      <td className={tdClass}>{s.cylinder_size} ({Number(s.weight)} kg)</td>
                      <td className={tdClass}>{s.regulator_number}</td>
                      {showFilled && <td className={`${tdClass} font-bold text-emerald-600 dark:text-emerald-400`}>{s.filled_quantity}</td>}
                      {showEmpty && <td className={`${tdClass} font-bold text-rose-600 dark:text-rose-400`}>{s.empty_quantity}</td>}
                      {!condition && <td className={`${tdClass} font-bold`}>{s.total_cylinders}</td>}
                      {showFilled && <td className={`${tdClass} text-right`}>{formatCurrency(Number(s.filled_value || 0))}</td>}
                      {showEmpty && <td className={`${tdClass} text-right`}>{formatCurrency(Number(s.empty_value || 0))}</td>}
                      {!condition && <td className={`${tdClass} text-right font-bold`}>{formatCurrency(Number(s.total_value || 0))}</td>}
                      {(can('stock.update') || can('stock.delete')) && (
                        <td className={`${tdClass} text-right`}>
                          <div className="inline-flex gap-2">
                            {can('stock.update') && (<button onClick={() => setEditStock({ id: s.id, label: stockLabel(s), filled_quantity: s.filled_quantity, empty_quantity: s.empty_quantity })}
                              title="Fix a wrong count"
                              className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                              <FaEdit /> Edit
                            </button>)}
                            {can('stock.delete') && (<button onClick={() => handleStockDelete(s)} title="Delete wrong stock"
                              className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer">
                              <FaTrash /> Delete
                            </button>)}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </CardTable>
            )}
          </div>
        </>
      )}

      {/* ---------- SIZES TAB ---------- */}
      {tab === 'sizes' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
          {loadingSizes ? (
            <p className="p-8 text-center text-sm text-slate-500">Loading weights...</p>
          ) : sizes.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">No cylinder weights. Click "Add Cylinder Weight".</p>
          ) : (
            <CardTable className="w-full">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className={thClass}>Name</th>
                  <th className={thClass}>Gas Weight</th>
                  <th className={thClass}>Empty Value</th>
                  <th className={thClass}>Filled Value</th>
                  <th className={thClass}>Parchun</th>
                  <th className={thClass}>Status</th>
                  <th className={`${thClass} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sizes.map((size) => (
                  <tr key={size.id}>
                    <td className={`${tdClass} font-bold`}>{size.name}</td>
                    <td className={tdClass}>{Number(size.weight)} kg</td>
                    <td className={tdClass}>{formatCurrency(Number(size.empty_value || 0))}</td>
                    <td className={tdClass}>{formatCurrency(Number(size.filled_value || 0))}</td>
                    <td className={tdClass}>{size.for_parchun ? `Yes · ${Number(size.parchun_loss_kg)} kg loss` : '-'}</td>
                    <td className={tdClass}>
                      <span className={`badge-premium ${size.status ? 'badge-success' : 'badge-danger'}`}>
                        {size.status ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className={`${tdClass} text-right`}>
                      <div className="inline-flex gap-2">
                        {can('stock.update') && (<button
                          onClick={() => openEditSize(size)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <FaEdit /> Edit
                        </button>)}
                        {can('stock.update') && (<button
                          onClick={() => handleToggleSize(size)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-xs hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                        >
                          <FaPowerOff /> {size.status ? 'Deactivate' : 'Activate'}
                        </button>)}
                        {can('stock.delete') && (<button
                          onClick={() => handleDeleteSize(size)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <FaTrash /> Delete
                        </button>)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </CardTable>
          )}
        </div>
      )}

      {transferOpen && (
        <TransferForm branches={branches} branchId={branchFilter}
          onClose={() => setTransferOpen(false)}
          onSaved={() => {
            setTransferOpen(false);
            setTab('transfers');
            afterTransfer();
          }} />
      )}

      {/* ---------- Edit Stock Modal ---------- */}
      {editStock && (
        <Modal title="Edit Stock" onClose={() => setEditStock(null)}>
          <form onSubmit={handleStockEditSubmit} className="space-y-4">
            <p className="text-sm text-slate-500 dark:text-slate-400">{editStock.label}</p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Filled cylinders</label>
                <input type="number" required min="0" step="1" autoFocus value={editStock.filled_quantity}
                  onChange={(e) => setEditStock({ ...editStock, filled_quantity: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Empty cylinders</label>
                <input type="number" required min="0" step="1" value={editStock.empty_quantity}
                  onChange={(e) => setEditStock({ ...editStock, empty_quantity: e.target.value })} className={inputClass} />
              </div>
            </div>
            <p className="text-xs text-slate-400">The numbers you enter replace the current count.</p>
            <div className="pt-4 form-actions flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setEditStock(null)}
                className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ---------- Add / Edit Size Modal ---------- */}
      {sizeModalOpen && (
        <Modal title={editingSize ? 'Edit Cylinder Weight' : 'Add Cylinder Weight'} onClose={() => setSizeModalOpen(false)}>
          <form onSubmit={handleSizeSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Name</label>
                <input type="text" required placeholder="e.g. Domestic" value={sizeForm.name}
                  onChange={(e) => setSizeForm({ ...sizeForm, name: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Gas Weight (kg)</label>
                <input type="number" required min="0.01" step="0.01" placeholder="e.g. 11.8" value={sizeForm.weight}
                  onChange={(e) => setSizeForm({ ...sizeForm, weight: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Empty cylinder value (Rs)</label>
                <input type="number" min="0" step="0.01" placeholder="e.g. 5000" value={sizeForm.empty_value}
                  onChange={(e) => setSizeForm({ ...sizeForm, empty_value: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Filled cylinder value (Rs)</label>
                <input type="number" min="0" step="0.01" placeholder="e.g. 9000" value={sizeForm.filled_value}
                  onChange={(e) => setSizeForm({ ...sizeForm, filled_value: e.target.value })} className={inputClass} />
              </div>
              <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer self-end pb-2">
                <input type="checkbox" checked={sizeForm.for_parchun} className="w-4 h-4 cursor-pointer accent-[#9B1C1C]"
                  onChange={(e) => setSizeForm({ ...sizeForm, for_parchun: e.target.checked, parchun_loss_kg: sizeForm.parchun_loss_kg || (e.target.checked ? 3 : '') })} />
                Use for parchun (commercial)
              </label>
              {sizeForm.for_parchun && (
                <div>
                  <label className={labelClass}>Gas that does not come out (kg)</label>
                  <input type="number" min="0" max="20" step="0.01" placeholder="e.g. 3" value={sizeForm.parchun_loss_kg}
                    onChange={(e) => setSizeForm({ ...sizeForm, parchun_loss_kg: e.target.value })} className={inputClass} />
                </div>
              )}
            </div>
            <div className="pt-4 form-actions flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setSizeModalOpen(false)}
                className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
                {saving ? 'Saving...' : editingSize ? 'Save Changes' : 'Add Weight'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ---------- Opening Stock Modal ---------- */}
      {openingModalOpen && (
        <Modal title="Opening Stock" onClose={() => setOpeningModalOpen(false)}>
          <form onSubmit={handleOpeningSubmit} className="space-y-4">
            <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 rounded-xl p-3">
              The numbers you enter replace the current count for that branch, weight and regulator.
            </p>

            <div>
              <label className={labelClass}>Branch</label>
              <select required value={openingBranch} onChange={(e) => setOpeningBranch(e.target.value)} className={`${inputClass} cursor-pointer`}>
                {shops.map((shop) => (
                  <option key={shop.id} value={shop.id}>{shop.name}</option>
                ))}
              </select>
            </div>

            {openingRows.map((row, index) => (
              <div key={index} className="grid grid-cols-6 sm:grid-cols-12 gap-2 items-end p-3 sm:p-0 rounded-2xl border border-slate-200 dark:border-slate-700 sm:border-0">
                <div className="col-span-4 sm:col-span-4">
                  <label className={labelClass}>Cylinder</label>
                  <select required value={row.cylinder_size_id}
                    onChange={(e) => updateOpeningRow(index, 'cylinder_size_id', e.target.value)} className={`${inputClass} cursor-pointer`}>
                    {activeSizes.map((s) => (
                      <option key={s.id} value={s.id}>{s.name} ({Number(s.weight)} kg)</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className={labelClass}>Reg.</label>
                  <select value={row.regulator_number}
                    onChange={(e) => updateOpeningRow(index, 'regulator_number', e.target.value)} className={`${inputClass} cursor-pointer`}>
                    {REGULATORS.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div className="col-span-3 sm:col-span-2">
                  <label className={labelClass}>Filled</label>
                  <input type="number" min="0" required value={row.filled_quantity}
                    onChange={(e) => updateOpeningRow(index, 'filled_quantity', e.target.value)} className={inputClass} />
                </div>
                <div className="col-span-3 sm:col-span-2">
                  <label className={labelClass}>Empty</label>
                  <input type="number" min="0" required value={row.empty_quantity}
                    onChange={(e) => updateOpeningRow(index, 'empty_quantity', e.target.value)} className={inputClass} />
                </div>
                <div className="col-span-6 sm:col-span-2">
                  <button type="button" disabled={openingRows.length === 1}
                    onClick={() => setOpeningRows((rows) => rows.filter((_, i) => i !== index))}
                    className="w-full py-2.5 rounded-xl border border-red-200 dark:border-red-900 text-red-600 text-sm hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
                    Remove
                  </button>
                </div>
              </div>
            ))}

            <button type="button"
              onClick={() => setOpeningRows((rows) => [...rows, { ...emptyOpeningRow, cylinder_size_id: activeSizes[0]?.id || '' }])}
              className="text-sm font-bold text-[#9B1C1C] dark:text-red-400 hover:underline cursor-pointer">
              + Add another row
            </button>

            <div className="pt-4 form-actions flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setOpeningModalOpen(false)}
                className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
                {saving ? 'Saving...' : 'Save Opening Stock'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default Cylinders;