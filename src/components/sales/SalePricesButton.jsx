import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { FaTag } from 'react-icons/fa';
import { Modal, fmt, inputCls } from '../common/ui';
import { FormButtons } from '../common/FormParts';
import { salePriceAPI } from '../../features/salePrices/salePriceAPI';
import { can } from '../../utils/permissions';

const keyOf = (p) => p.cylinder_size_id ?? 'gas';
// "Domestic (11.8 kg)", or the gas sold by kg
const itemName = (size) => (size ? `${size.name} (${Number(size.weight)} kg)` : 'Gas per kg');

/** Sale price of gas per kg and of each cylinder, with the purchase cost next to it. Old bills keep their own rate. */
const SalePricesForm = ({ data, onClose, onSaved }) => {
  const [typed, setTyped] = useState(() => Object.fromEntries(data.prices.map((p) => [keyOf(p), p.price ?? ''])));
  const [saving, setSaving] = useState(false);
  const costChanged = data.prices.some((p) => p.old_cost !== null);

  const submit = async (e) => {
    e.preventDefault();
    const prices = data.prices
      .filter((p) => typed[keyOf(p)] !== '')
      .map((p) => ({ cylinder_size_id: p.cylinder_size_id, price: Number(typed[keyOf(p)]) }));
    if (prices.length === 0) {
      toast.error('Write at least one price.');
      return;
    }
    setSaving(true);
    try {
      const res = await salePriceAPI.save(prices); // prices that did not change are skipped by the server
      toast.success(res.message);
      onSaved();
    } catch {
      setSaving(false); // message shown by interceptor
    }
  };

  return (
    <Modal title="Sale Prices" subtitle="Same for every branch. Old bills do not change." icon={FaTag} onClose={onClose} maxWidth="max-w-lg">
      <form onSubmit={submit} className="space-y-4">
        {costChanged && (
          <p role="alert" className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-xs font-bold text-amber-700 dark:text-amber-300">
            The purchase price changed. Check the sale prices, then press Save.
          </p>
        )}

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {data.prices.map((p) => {
            const key = keyOf(p);
            const name = itemName(p.cylinder_size_id ? p : null);
            const profit = Number(typed[key]) > 0 && p.cost !== null ? Number(typed[key]) - p.cost : null;
            return (
              <label key={key} className="flex items-center justify-between gap-3 py-3 first:pt-0 cursor-pointer">
                <span className="min-w-0">
                  <span className="block text-sm font-bold">{name}</span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    {p.cost === null ? 'No purchase yet' : `Purchase ${fmt(p.cost)}`}
                    {p.old_cost !== null && <span className="font-bold text-amber-600 dark:text-amber-400"> (was {fmt(p.old_cost)})</span>}
                    {profit !== null && (
                      <span className={`font-bold ${profit < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                        {' '}· {profit < 0 ? `Loss ${fmt(-profit)}` : `Profit ${fmt(profit)}`}
                      </span>
                    )}
                  </span>
                </span>
                {/* A price already set can be changed but not emptied */}
                <input type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="Not set" required={p.price !== null}
                  value={typed[key]} onChange={(e) => setTyped({ ...typed, [key]: e.target.value })}
                  className={`${inputCls} !w-32 shrink-0 text-right font-bold`} />
              </label>
            );
          })}
        </div>

        {data.history.length > 0 && (
          <details className="text-xs">
            <summary className="font-bold text-slate-600 dark:text-slate-300 cursor-pointer">Price history</summary>
            <ul className="mt-2 max-h-40 overflow-y-auto space-y-1.5 text-slate-500 dark:text-slate-400">
              {data.history.map((h) => (
                <li key={h.id} className="flex justify-between gap-3">
                  <span>{format(new Date(h.created_at), 'dd MMM yyyy, hh:mm a')} · {itemName(h.cylinder_size)}{h.creator ? ` · ${h.creator.name}` : ''}</span>
                  <strong className="whitespace-nowrap">{fmt(h.price)}</strong>
                </li>
              ))}
            </ul>
          </details>
        )}

        <FormButtons onCancel={onClose} saving={saving} label="Save Prices" />
      </form>
    </Modal>
  );
};

/** Button on the gas and cylinder sale pages. A dot shows when the purchase price changed after the prices were set. */
const SalePricesButton = () => {
  const allowed = can('sale-prices.update');
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(false);

  const load = useCallback(() => salePriceAPI.getAll().then((res) => setData(res.data)).catch(() => {}), []);
  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  if (!allowed) return null;
  const costChanged = data?.prices.some((p) => p.old_cost !== null);

  return (
    <>
      <button onClick={() => setOpen(true)} disabled={!data} title={costChanged ? 'The purchase price changed: check the sale prices' : 'Set gas and cylinder sale prices'}
        className="relative flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap disabled:opacity-60">
        <FaTag size={12} /> Sale Prices
        {costChanged && <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-500" />}
      </button>
      {open && <SalePricesForm data={data} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); load(); }} />}
    </>
  );
};

export default SalePricesButton;
