import React, { useEffect, useMemo, useState } from 'react';
import { FaPlus, FaTrash } from 'react-icons/fa';
import { productAPI } from '../../features/products/productAPI';
import { formatCurrency } from '../../utils/helpers';
import RowField, { billRowClass } from '../common/RowField';

const inputClass =
  'w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#A5D6A7]/30 focus:border-[#A5D6A7]';
const labelClass = 'text-xs font-bold text-slate-700 dark:text-slate-300 uppercase';
const colLabel = 'text-[10px] font-bold uppercase text-slate-400';

export const emptyProductRow = { product_id: '', quantity: 1, rate: '' };

// Bill product lines -> form rows (used when editing a bill)
export const productRowsFromBill = (bill) =>
  (bill?.product_items || []).map((p) => ({ product_id: p.product_id, quantity: p.quantity, rate: Number(p.rate) }));

// Form rows -> payload for the backend (empty rows are skipped)
export const productPayload = (rows) =>
  rows
    .filter((r) => r.product_id)
    .map((r) => ({ product_id: Number(r.product_id), quantity: Number(r.quantity), rate: Number(r.rate) || 0 }));

export const productRowsTotal = (rows) =>
  Math.round(rows.reduce((sum, r) => sum + (r.product_id ? (Number(r.quantity) || 0) * (Number(r.rate) || 0) : 0), 0) * 100) / 100;

/**
 * Optional products sold on a cylinder sale or gas sale bill (e.g. pipe, regulator, stove).
 * rows / setRows: controlled by the parent form.
 * originalRows: the bill's products before editing (their stock is already taken out, so it counts as available).
 * title: section heading.
 */
const SaleProductsSection = ({ branchId, rows, setRows, originalRows = [], title = 'Products (optional)' }) => {
  const [products, setProducts] = useState(null); // null = still loading

  useEffect(() => {
    let active = true;
    productAPI
      .getAll()
      .then((res) => active && setProducts(res.data || []))
      .catch(() => active && setProducts([]));
    return () => {
      active = false;
    };
  }, []);

  // Stock of a product in the selected branch (+ what this bill already took when editing)
  const available = (productId) => {
    const product = (products || []).find((p) => p.id === Number(productId));
    const inBranch = product?.stocks?.find((s) => s.branch_id === Number(branchId))?.quantity || 0;
    const onBill = originalRows.find((r) => Number(r.product_id) === Number(productId))?.quantity || 0;
    return Number(inBranch) + Number(onBill);
  };

  // Active products, plus inactive ones already on this bill
  const options = useMemo(() => {
    const used = rows.map((r) => Number(r.product_id));
    return (products || []).filter((p) => p.status || used.includes(p.id)).sort((a, b) => a.name.localeCompare(b.name));
  }, [products, rows]);

  const setRow = (index, key, value) =>
    setRows((list) =>
      list.map((row, i) => {
        if (i !== index) return row;
        const next = { ...row, [key]: value };
        // Picking a product fills its sale price (can still be changed)
        if (key === 'product_id') {
          const product = (products || []).find((p) => p.id === Number(value));
          next.rate = product ? Number(product.sale_price) || '' : '';
        }
        return next;
      })
    );

  const total = productRowsTotal(rows);

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className={labelClass}>{title}</span>
        <button type="button" onClick={() => setRows((list) => [...list, { ...emptyProductRow }])}
          className="flex items-center gap-1 text-xs font-bold text-[#9B1C1C] dark:text-red-400 hover:underline cursor-pointer">
          <FaPlus size={10} /> Add product
        </button>
      </div>

      {rows.length === 0 ? (
        <p className="text-xs text-slate-400">No products on this bill. Click "Add product" if the customer buys a pipe, regulator, stove etc.</p>
      ) : (
        <>
          <div className="hidden lg:grid grid-cols-12 gap-2 mb-1 px-1">
            <span className={`${colLabel} col-span-5`}>Product</span>
            <span className={`${colLabel} col-span-2`}>Qty</span>
            <span className={`${colLabel} col-span-2`}>Rate</span>
            <span className={`${colLabel} col-span-2 text-right`}>Total</span>
          </div>
          <div className="space-y-2">
            {rows.map((row, index) => {
              // Stock is shown only after the product list has loaded
              const inStock = row.product_id && products ? available(row.product_id) : null;
              const short = inStock !== null && Number(row.quantity) > inStock;
              const duplicate = row.product_id && rows.filter((r) => Number(r.product_id) === Number(row.product_id)).length > 1;
              return (
                <div key={index}>
                  <div className={billRowClass}>
                    <RowField label="Product" className="col-span-6 lg:col-span-5">
                      <select required value={row.product_id} onChange={(e) => setRow(index, 'product_id', e.target.value)}
                        className={`${inputClass} cursor-pointer`}>
                        <option value="">Select product</option>
                        {options.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}{p.status ? '' : ' (inactive)'}</option>
                        ))}
                      </select>
                    </RowField>
                    <RowField label="Qty" className="col-span-3 lg:col-span-2">
                      <input type="number" required min="1" step="1" value={row.quantity}
                        onChange={(e) => setRow(index, 'quantity', e.target.value)} className={inputClass} title="Quantity" />
                    </RowField>
                    <RowField label="Rate" className="col-span-3 lg:col-span-2">
                      <input type="number" required min="0" step="0.01" placeholder="Rs" value={row.rate}
                        onChange={(e) => setRow(index, 'rate', e.target.value)} className={inputClass} title="Rate per piece" />
                    </RowField>
                    <RowField label="Total" className="col-span-5 lg:col-span-2 text-left lg:text-right">
                      <div className="text-sm font-bold">
                        {formatCurrency((Number(row.quantity) || 0) * (Number(row.rate) || 0))}
                      </div>
                    </RowField>
                    <button type="button" onClick={() => setRows((list) => list.filter((_, i) => i !== index))} title="Remove product"
                      className="col-span-1 justify-self-center p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer">
                      <FaTrash size={12} />
                    </button>
                  </div>
                  {(inStock !== null || duplicate) && (
                    <p className={`text-[11px] mt-0.5 ml-1 ${short || duplicate ? 'text-red-500 font-bold' : 'text-slate-400'}`}>
                      {duplicate ? 'Added twice. Increase the quantity instead.' : `In stock: ${inStock}${short ? ' — not enough' : ''}`}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-2 text-right text-sm">
            Products: <strong>{formatCurrency(total)}</strong>
          </div>
        </>
      )}
    </div>
  );
};

export default SaleProductsSection;
