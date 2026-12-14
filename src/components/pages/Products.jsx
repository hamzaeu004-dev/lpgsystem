import React, { useCallback, useEffect, useMemo, useState } from 'react';
import ExcelButton from '../common/ExcelButton';
import { downloadExcel, xNum, xText, fileDate } from '../../utils/excel';
import { can } from '../../utils/permissions';
import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { FaPlus, FaSearch, FaTimes, FaEdit, FaTrash, FaPowerOff, FaBoxOpen, FaTags, FaExchangeAlt, FaHistory, FaShoppingCart } from 'react-icons/fa';
import { productAPI } from '../../features/products/productAPI';
import { formatCurrency } from '../../utils/helpers';
import { getCurrentUser } from '../../utils/authHelper';
import { StockMoveForm, StockHistory } from '../products/ProductStockModals';
import ProductSaleForm from '../products/ProductSaleForm';
import SaleReceipt from '../sales/SaleReceipt';
import SaleMessage from '../sales/SaleMessage';
import CardTable from '../common/CardTable';

const inputClass =
  'mt-1 w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7]';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';
const thClass = 'px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400';
const tdClass = 'px-4 py-3 text-sm text-slate-700 dark:text-slate-200';
const filterClass =
  'px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-none';
const iconBtnClass = 'p-2 rounded-lg border cursor-pointer transition-colors';

const emptyProduct = { name: '', category_id: '', purchase_price: '', sale_price: '', description: '' };
const emptyCategory = { name: '', description: '' };

// Profit on one item and as a % of the purchase price
const margin = (p) => {
  const buy = Number(p.purchase_price) || 0;
  const sell = Number(p.sale_price) || 0;
  return { amount: sell - buy, percent: buy > 0 ? ((sell - buy) / buy) * 100 : null };
};

// Shared modal frame
const Modal = ({ title, onClose, children }) =>
  createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative my-auto w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
            <h3 className="text-xl font-bold">{title}</h3>
            <button onClick={onClose}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
              <FaTimes />
            </button>
          </div>
          {children}
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );

const ModalButtons = ({ onCancel, saving, label }) => (
  <div className="pt-4 form-actions flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
    <button type="button" onClick={onCancel}
      className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
      Cancel
    </button>
    <button type="submit" disabled={saving} className="btn-primary cursor-pointer disabled:opacity-60">
      {saving ? 'Saving...' : label}
    </button>
  </div>
);

/**
 * Products (regulators, pipes, stoves ...) with their categories.
 * Prices are the same in every branch; each branch has its own stock (Stock In / Stock Out + history).
 * A branch user only sees and changes their own branch's stock.
 * Data comes from /api/products and /api/categories.
 */
const Products = () => {
  const [tab, setTab] = useState('products'); // 'products' | 'categories'
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState(''); // stock of one branch only

  const { shops: branches } = useSelector((state) => state.shops);
  const userBranchId = getCurrentUser()?.branch_id || null;
  const [stockProduct, setStockProduct] = useState(null); // product for Stock In / Out
  const [historyProduct, setHistoryProduct] = useState(null); // product whose stock history is open
  const [sellProduct, setSellProduct] = useState(undefined); // undefined = closed, null = sell (no product picked), product = sell this product
  const [receiptId, setReceiptId] = useState(null); // product sale whose receipt is open
  const [messageSaleId, setMessageSaleId] = useState(null); // new sale whose bill can be sent to the customer

  const [productModal, setProductModal] = useState(null); // null = closed, {} = new, product = edit
  const [productForm, setProductForm] = useState(emptyProduct);
  const [categoryModal, setCategoryModal] = useState(null);
  const [categoryForm, setCategoryForm] = useState(emptyCategory);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([
        productAPI.getAll(branchFilter ? { branch_id: branchFilter } : undefined),
        productAPI.getCategories(),
      ]);
      setProducts(p.data);
      setCategories(c.data);
    } catch {
      // shown by interceptor
    } finally {
      setLoading(false);
    }
  }, [branchFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const visibleProducts = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter && p.category_id !== Number(categoryFilter)) return false;
      if (!term) return true;
      return p.name.toLowerCase().includes(term) || (p.category?.name || '').toLowerCase().includes(term);
    });
  }, [products, searchTerm, categoryFilter]);

  // ---------- Products ----------
  const openProduct = (product) => {
    setProductModal(product || {});
    setProductForm(product
      ? {
          name: product.name,
          category_id: product.category_id,
          purchase_price: Number(product.purchase_price),
          sale_price: Number(product.sale_price),
          description: product.description || '',
        }
      : { ...emptyProduct, category_id: categories.find((c) => c.status)?.id || '' });
  };

  const saveProduct = async (e) => {
    e.preventDefault();
    const data = {
      ...productForm,
      category_id: Number(productForm.category_id),
      purchase_price: Number(productForm.purchase_price),
      sale_price: Number(productForm.sale_price),
      description: productForm.description || null,
    };
    setSaving(true);
    try {
      if (productModal.id) {
        await productAPI.update(productModal.id, data);
        toast.success('Product updated.');
      } else {
        await productAPI.create(data);
        toast.success('Product added.');
      }
      setProductModal(null);
      load();
    } catch {
      // shown by interceptor
    } finally {
      setSaving(false);
    }
  };

  const toggleProduct = async (p) => {
    try {
      await productAPI.update(p.id, { status: !p.status });
      toast.success(p.status ? 'Product deactivated.' : 'Product activated.');
      load();
    } catch {
      // shown by interceptor
    }
  };

  const deleteProduct = async (p) => {
    if (!window.confirm(`Delete product "${p.name}"?`)) return;
    try {
      await productAPI.delete(p.id);
      toast.success('Product deleted.');
      load();
    } catch {
      // shown by interceptor
    }
  };

  // ---------- Categories ----------
  const openCategory = (category) => {
    setCategoryModal(category || {});
    setCategoryForm(category ? { name: category.name, description: category.description || '' } : emptyCategory);
  };

  const saveCategory = async (e) => {
    e.preventDefault();
    const data = { name: categoryForm.name.trim(), description: categoryForm.description || null };
    setSaving(true);
    try {
      if (categoryModal.id) {
        await productAPI.updateCategory(categoryModal.id, data);
        toast.success('Category updated.');
      } else {
        await productAPI.createCategory(data);
        toast.success('Category added.');
      }
      setCategoryModal(null);
      load();
    } catch {
      // e.g. "The name has already been taken." — shown by interceptor
    } finally {
      setSaving(false);
    }
  };

  const toggleCategory = async (c) => {
    try {
      await productAPI.updateCategory(c.id, { status: !c.status });
      toast.success(c.status ? 'Category deactivated.' : 'Category activated.');
      load();
    } catch {
      // shown by interceptor
    }
  };

  const deleteCategory = async (c) => {
    if (!window.confirm(`Delete category "${c.name}"?`)) return;
    try {
      await productAPI.deleteCategory(c.id);
      toast.success('Category deleted.');
      load();
    } catch {
      // e.g. "This category has products..." — shown by interceptor
    }
  };

  const formMargin = margin(productForm);

  // Download the products shown (with stock of each branch) as Excel
  const exportExcel = () =>
    downloadExcel(`products-${fileDate()}`, [{
      name: 'Products',
      columns: [
        xText('Product', (p) => p.name),
        xText('Category', (p) => p.category?.name),
        xNum('Purchase price', (p) => Number(p.purchase_price)),
        xNum('Sale price', (p) => Number(p.sale_price)),
        xNum('Profit', (p) => margin(p).amount),
        xNum('Stock (total)', (p) => Number(p.stock_total)),
        xText('Stock by branch', (p) => p.stocks.map((st) => `${st.branch?.name}: ${st.quantity}`).join(', ')),
        xText('Status', (p) => (p.status ? 'Active' : 'Inactive')),
        xText('Description', (p) => p.description),
      ],
      rows: visibleProducts,
    }]);

  return (
    <div className="space-y-6 fade-in-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">Products</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">
            Regulators, pipes, stoves and other items, with price and stock in each branch
          </p>
        </div>
        {tab === 'products' ? (
          <div className="page-actions">
                        <ExcelButton onExport={exportExcel} count={visibleProducts.length} />
{can('products.sell') && (<button onClick={() => setSellProduct(null)}
              className="flex items-center gap-2 whitespace-nowrap px-4 py-2.5 rounded-xl border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 text-sm font-bold hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer">
              <FaShoppingCart size={12} /> Sell Products
            </button>)}
            {can('products.create') && (<button onClick={() => openProduct(null)} className="btn-primary flex items-center gap-2 text-sm cursor-pointer">
              <FaPlus size={12} /> Add Product
            </button>)}
          </div>
        ) : (
          can('products.create') && (<button onClick={() => openCategory(null)} className="btn-primary flex items-center gap-2 text-sm cursor-pointer">
            <FaPlus size={12} /> Add Category
          </button>)
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        {[
          { key: 'products', label: `Products (${products.length})`, icon: FaBoxOpen },
          { key: 'categories', label: `Categories (${categories.length})`, icon: FaTags },
        ].map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border cursor-pointer ${tab === key
                ? 'bg-[#9B1C1C] text-white border-[#9B1C1C]'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}>
            <Icon /> {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="p-12 text-center text-sm text-slate-500 dark:text-slate-400">Loading...</div>
      ) : tab === 'products' ? (
        <>
          {/* Filters */}
          <div className="filter-bar flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-auto">
              <FaSearch className="absolute left-3.5 top-3 text-slate-400 dark:text-slate-500" size={14} />
              <input type="text" placeholder="Search product or category..." value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className={`${filterClass} pl-10 w-full sm:w-64 focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7]`} />
            </div>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className={`${filterClass} cursor-pointer`}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            {/* Branch filter (a branch user only has their own branch, so it is hidden) */}
            {branches.length > 1 && (
              <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className={`${filterClass} cursor-pointer`}>
                <option value="">Stock: all branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>Stock: {b.name}</option>
                ))}
              </select>
            )}
          </div>

          {visibleProducts.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
              <h3 className="text-lg font-black text-slate-900 dark:text-white">No Products Found</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {products.length ? 'Try another search or category.' : categories.length ? 'Click "Add Product" to add one.' : 'Add a category first, then add products.'}
              </p>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <CardTable className="w-full">
                <thead className="bg-slate-50 dark:bg-slate-800/60">
                  <tr>
                    <th className={thClass}>Product</th>
                    <th className={thClass}>Category</th>
                    <th className={`${thClass} text-right`}>Purchase Price</th>
                    <th className={`${thClass} text-right`}>Sale Price</th>
                    <th className={`${thClass} text-right`}>Profit</th>
                    <th className={`${thClass} text-right`}>Stock</th>
                    <th className={thClass}>Status</th>
                    <th className={`${thClass} text-right`}>Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visibleProducts.map((p) => {
                    const m = margin(p);
                    return (
                      <tr key={p.id} onClick={can('products.update') ? () => openProduct(p) : undefined} title={can('products.update') ? 'Open to edit' : undefined}
                        className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                        <td className={tdClass}>
                          <div className="font-bold text-slate-900 dark:text-white">{p.name}</div>
                          {p.description && <div className="text-xs text-slate-400 truncate max-w-[260px]">{p.description}</div>}
                        </td>
                        <td className={tdClass}><span className="badge-premium badge-info">{p.category?.name || '-'}</span></td>
                        <td className={`${tdClass} text-right`}>{formatCurrency(p.purchase_price)}</td>
                        <td className={`${tdClass} text-right font-bold`}>{formatCurrency(p.sale_price)}</td>
                        <td className={`${tdClass} text-right font-bold ${m.amount < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                          {formatCurrency(m.amount)}
                          {m.percent !== null && <span className="text-xs font-normal text-slate-400"> ({Math.round(m.percent)}%)</span>}
                        </td>
                        <td className={`${tdClass} text-right`}>
                          <div className={`font-black ${p.stock_total > 0 ? 'text-slate-900 dark:text-white' : 'text-rose-600 dark:text-rose-400'}`}>{p.stock_total}</div>
                          {/* Stock of each branch (only when more than one branch is shown) */}
                          {p.stocks.length > 1 && (
                            <div className="text-[11px] text-slate-400 whitespace-nowrap">
                              {p.stocks.map((st) => `${st.branch?.name}: ${st.quantity}`).join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className={tdClass}>
                          <span className={`badge-premium ${p.status ? 'badge-success' : 'badge-danger'}`}>{p.status ? 'Active' : 'Inactive'}</span>
                        </td>
                        <td className={tdClass}>
                          <div className="flex items-center justify-end gap-1.5">
                            {can('products.sell') && p.status && (<button onClick={(e) => { e.stopPropagation(); setSellProduct(p); }} title="Sell"
                              className={`${iconBtnClass} border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40`}>
                              <FaShoppingCart size={12} />
                            </button>)}
                            {can('products.update') && (<button onClick={(e) => { e.stopPropagation(); setStockProduct(p); }} title="Stock In / Out"
                              className={`${iconBtnClass} border-emerald-200 dark:border-emerald-900 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40`}>
                              <FaExchangeAlt size={12} />
                            </button>)}
                            <button onClick={(e) => { e.stopPropagation(); setHistoryProduct(p); }} title="Stock history"
                              className={`${iconBtnClass} border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800`}>
                              <FaHistory size={12} />
                            </button>
                            {can('products.update') && (<button onClick={(e) => { e.stopPropagation(); openProduct(p); }} title="Edit"
                              className={`${iconBtnClass} border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800`}>
                              <FaEdit size={12} />
                            </button>)}
                            {can('products.update') && (<button onClick={(e) => { e.stopPropagation(); toggleProduct(p); }} title={p.status ? 'Deactivate' : 'Activate'}
                              className={`${iconBtnClass} border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40`}>
                              <FaPowerOff size={12} />
                            </button>)}
                            {can('products.delete') && (<button onClick={(e) => { e.stopPropagation(); deleteProduct(p); }} title="Delete"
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
        </>
      ) : (
        /* ---------- Categories ---------- */
        categories.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
            <h3 className="text-lg font-black text-slate-900 dark:text-white">No Categories</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Click "Add Category" (e.g. Regulators, Pipes, Stoves).</p>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
            <CardTable className="w-full">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className={thClass}>Category</th>
                  <th className={thClass}>Description</th>
                  <th className={`${thClass} text-right`}>Products</th>
                  <th className={thClass}>Status</th>
                  <th className={`${thClass} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {categories.map((c) => (
                  <tr key={c.id}>
                    <td className={`${tdClass} font-bold text-slate-900 dark:text-white`}>{c.name}</td>
                    <td className={`${tdClass} text-slate-500`}>{c.description || '-'}</td>
                    <td className={`${tdClass} text-right font-bold`}>{c.products_count}</td>
                    <td className={tdClass}>
                      <span className={`badge-premium ${c.status ? 'badge-success' : 'badge-danger'}`}>{c.status ? 'Active' : 'Inactive'}</span>
                    </td>
                    <td className={tdClass}>
                      <div className="flex items-center justify-end gap-1.5">
                        {can('products.update') && (<button onClick={() => openCategory(c)} title="Edit"
                          className={`${iconBtnClass} border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800`}>
                          <FaEdit size={12} />
                        </button>)}
                        {can('products.update') && (<button onClick={() => toggleCategory(c)} title={c.status ? 'Deactivate' : 'Activate'}
                          className={`${iconBtnClass} border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40`}>
                          <FaPowerOff size={12} />
                        </button>)}
                        {can('products.delete') && (<button onClick={() => deleteCategory(c)} title="Delete"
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
        )
      )}

      {/* Product modal */}
      {productModal && (
        <Modal title={productModal.id ? 'Edit Product' : 'Add Product'} onClose={() => setProductModal(null)}>
          <form onSubmit={saveProduct} className="space-y-4">
            <div>
              <label className={labelClass}>Product name</label>
              <input type="text" required placeholder="e.g. Gas Regulator" value={productForm.name}
                onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Category</label>
              <select required value={productForm.category_id} onChange={(e) => setProductForm({ ...productForm, category_id: e.target.value })}
                className={`${inputClass} cursor-pointer`}>
                <option value="">Select category</option>
                {categories.filter((c) => c.status || c.id === Number(productForm.category_id)).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Purchase price</label>
                <input type="number" required min="0" step="0.01" placeholder="Rs" value={productForm.purchase_price}
                  onChange={(e) => setProductForm({ ...productForm, purchase_price: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Sale price</label>
                <input type="number" required min="0" step="0.01" placeholder="Rs" value={productForm.sale_price}
                  onChange={(e) => setProductForm({ ...productForm, sale_price: e.target.value })} className={inputClass} />
              </div>
            </div>
            {productForm.purchase_price !== '' && productForm.sale_price !== '' && (
              <p className={`text-sm font-bold ${formMargin.amount < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                Profit per item: {formatCurrency(formMargin.amount)}
                {formMargin.percent !== null && ` (${Math.round(formMargin.percent)}%)`}
                {formMargin.amount < 0 && ' — sale price is below purchase price'}
              </p>
            )}
            <div>
              <label className={labelClass}>Description (optional)</label>
              <input type="text" value={productForm.description}
                onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} className={inputClass} />
            </div>
            <ModalButtons onCancel={() => setProductModal(null)} saving={saving} label={productModal.id ? 'Save Changes' : 'Add Product'} />
          </form>
        </Modal>
      )}

      {/* Stock in / out */}
      {stockProduct && (
        <StockMoveForm
          product={stockProduct}
          branches={branches}
          defaultBranchId={userBranchId || branchFilter}
          onClose={() => setStockProduct(null)}
          onSaved={() => {
            setStockProduct(null);
            load();
          }}
        />
      )}

      {/* Sell products (spare parts) without gas or cylinder */}
      {sellProduct !== undefined && (
        <ProductSaleForm
          product={sellProduct}
          branches={branches}
          defaultBranchId={userBranchId || branchFilter}
          onClose={() => setSellProduct(undefined)}
          onSaved={(newSaleId) => {
            setMessageSaleId(newSaleId);
            setSellProduct(undefined);
            load();
          }}
        />
      )}
      {receiptId && <SaleReceipt type="product" saleId={receiptId} onClose={() => setReceiptId(null)} />}
      {messageSaleId && <SaleMessage type="product" saleId={messageSaleId} onClose={() => setMessageSaleId(null)} />}

      {/* Stock history */}
      {historyProduct && (
        <StockHistory product={historyProduct} branchId={branchFilter} onClose={() => setHistoryProduct(null)} />
      )}

      {/* Category modal */}
      {categoryModal && (
        <Modal title={categoryModal.id ? 'Edit Category' : 'Add Category'} onClose={() => setCategoryModal(null)}>
          <form onSubmit={saveCategory} className="space-y-4">
            <div>
              <label className={labelClass}>Category name</label>
              <input type="text" required placeholder="e.g. Regulators" value={categoryForm.name}
                onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Description (optional)</label>
              <input type="text" value={categoryForm.description}
                onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })} className={inputClass} />
            </div>
            <ModalButtons onCancel={() => setCategoryModal(null)} saving={saving} label={categoryModal.id ? 'Save Changes' : 'Add Category'} />
          </form>
        </Modal>
      )}
    </div>
  );
};

export default Products;
