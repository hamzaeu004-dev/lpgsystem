import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { fmt, toolbarInputCls } from '../common/ui';
import { committeeAPI } from '../../features/committees/committeeAPI';
import { PAYMENT_METHODS } from '../../utils/constants';

const boxClass = 'w-6 h-6 accent-emerald-600 cursor-pointer disabled:cursor-default';

/**
 * Collect the qist of many members at once: pick a date, tick who gave it, press Save.
 * committee is passed so the boxes are read again after any change.
 */
export const useTickSheet = (committeeId, committee) => {
  const [date, setDate] = useState(''); // '' = today (server date)
  const [method, setMethod] = useState('cash');
  const [sheet, setSheet] = useState(null); // { date, members }
  const [ticked, setTicked] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setTicked([]);
    setSheet(null);
    committeeAPI.getSheet(committeeId, date)
      .then((res) => active && setSheet(res.data))
      .catch(() => {}); // message shown by interceptor
    return () => {
      active = false;
    };
  }, [committeeId, date, committee]);

  const open = Object.entries(sheet?.members || {}).filter(([, m]) => m.due > 0).map(([id]) => Number(id));
  const total = ticked.reduce((sum, id) => sum + (sheet?.members[id]?.due || 0), 0);
  const toggle = (id) => setTicked((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  const toggleAll = () => setTicked(ticked.length === open.length ? [] : open);

  const save = useCallback(async (onSaved) => {
    setSaving(true);
    try {
      const res = await committeeAPI.collectMany(committeeId, { date: sheet.date, payment_method: method, member_ids: ticked });
      toast.success(res.message);
      setTicked([]);
      await onSaved();
    } catch {
      // shown by interceptor
    } finally {
      setSaving(false);
    }
  }, [committeeId, sheet, method, ticked]);

  return { sheet, date, setDate, method, setMethod, ticked, open, total, toggle, toggleAll, saving, save };
};

/** The box of one member: ticked and locked when already paid for the date */
export const TickBox = ({ ticks, member }) => {
  const row = ticks.sheet?.members[member.id];
  if (!row) return <span className="text-xs text-slate-400">-</span>;
  const paid = row.due <= 0;
  return (
    <div>
      <input type="checkbox" className={boxClass} aria-label={`Qist received from ${member.name}`}
        checked={paid || ticks.ticked.includes(member.id)} disabled={paid || ticks.saving} onChange={() => ticks.toggle(member.id)} />
      {!paid && row.paid > 0 && <p className="text-[11px] font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">left {fmt(row.due)}</p>}
    </div>
  );
};

/** Date, payment method, total of the ticked boxes and the Save button */
const TickBar = ({ ticks, onSaved }) => {
  const rows = Object.keys(ticks.sheet?.members || {}).length;
  return (
    <div className="flex flex-wrap items-center gap-3 px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <label className="flex items-center gap-2 text-xs font-bold text-slate-500">
        Qist date
        <input type="date" value={ticks.date || ticks.sheet?.date || ''} onChange={(e) => ticks.setDate(e.target.value)} className={toolbarInputCls} />
      </label>
      <select value={ticks.method} onChange={(e) => ticks.setMethod(e.target.value)} title="Payment method" className={toolbarInputCls}>
        {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
      </select>
      {ticks.open.length > 0 && (
        <button type="button" onClick={ticks.toggleAll} className="text-xs font-bold text-[#9B1C1C] dark:text-red-400 underline cursor-pointer">
          {ticks.ticked.length === ticks.open.length ? 'Clear all' : 'Tick all'}
        </button>
      )}
      <p className="text-sm font-bold text-slate-700 dark:text-slate-200 sm:ml-auto">
        {ticks.sheet && !rows ? 'No qist on this date' : `${rows - ticks.open.length} paid · ${ticks.ticked.length} ticked · ${fmt(ticks.total)}`}
      </p>
      <button type="button" onClick={() => ticks.save(onSaved)} disabled={!ticks.ticked.length || ticks.saving}
        className="btn-primary text-sm cursor-pointer disabled:opacity-50 disabled:cursor-default">
        {ticks.saving ? 'Saving...' : 'Save Ticked'}
      </button>
    </div>
  );
};

export default TickBar;
