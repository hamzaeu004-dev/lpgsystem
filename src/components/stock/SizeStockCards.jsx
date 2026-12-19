import React from 'react';

const CYLINDER_COLORS = ['#1d4ed8', '#b91c1c', '#166534', '#7c3aed', '#c2410c'];

// Level = share of this weight's cylinders that are filled
const levelOf = (percent, total) => {
  if (!total) return { label: 'No Stock', color: '#94a3b8' };
  if (percent === 0) return { label: 'All Empty', color: '#dc2626' };
  if (percent >= 75) return { label: 'Full Stock', color: '#16a34a' };
  if (percent >= 40) return { label: 'Half Stock', color: '#2563eb' };
  return { label: 'Low Stock', color: '#ea580c' };
};

const CylinderPicture = ({ color }) => (
  <svg viewBox="0 0 64 104" className="w-14 sm:w-16 shrink-0" aria-hidden="true">
    <path d="M18 6h28v16H18z" fill="none" stroke={color} strokeWidth="5" />
    <rect x="27" y="12" width="10" height="12" fill="#64748b" />
    <rect x="6" y="22" width="52" height="72" rx="17" fill={color} />
    <rect x="13" y="92" width="38" height="9" rx="2" fill={color} />
    <rect x="12" y="30" width="7" height="54" rx="3.5" fill="#fff" opacity="0.2" />
    <text x="32" y="64" textAnchor="middle" fill="#fff" fontSize="15" fontWeight="800">LPG</text>
  </svg>
);

const Ring = ({ percent, level }) => {
  const length = 2 * Math.PI * 50;
  return (
    <div className="relative w-32 h-32 shrink-0">
      <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
        <circle cx="60" cy="60" r="50" fill="none" strokeWidth="11" className="stroke-slate-200 dark:stroke-slate-700" />
        {percent > 0 && (
          <circle cx="60" cy="60" r="50" fill="none" stroke={level.color} strokeWidth="11"
            strokeDasharray={`${(length * percent) / 100} ${length}`} />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-black text-slate-900 dark:text-white">{percent}%</span>
        <span className="text-[11px] font-bold" style={{ color: level.color }}>{level.label}</span>
      </div>
    </div>
  );
};

/** One card per cylinder weight: how many are filled and how many are empty. */
const SizeStockCards = ({ sizes, stocks }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
    {sizes.map((size, i) => {
      const rows = stocks.filter((s) => s.cylinder_size_id === size.id);
      const sum = (key) => rows.reduce((total, s) => total + Number(s[key] || 0), 0);
      const filled = sum('filled_quantity');
      const empty = sum('empty_quantity');
      const total = filled + empty;
      // Never show 0% or 100% while some cylinders of the other kind are there
      const percent = !filled ? 0 : !empty ? 100 : Math.min(99, Math.max(1, Math.round((filled / total) * 100)));

      return (
        <div key={size.id} className="card-premium flex flex-col items-center">
          <span className="px-4 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-sm font-black text-slate-800 dark:text-white">
            {Number(size.weight)} KG
          </span>
          <span className="text-xs font-bold text-slate-400 mt-1">{size.name}</span>
          <div className="flex items-center justify-center gap-4 mt-3">
            <CylinderPicture color={CYLINDER_COLORS[i % CYLINDER_COLORS.length]} />
            <Ring percent={percent} level={levelOf(percent, total)} />
          </div>
          <div className="grid grid-cols-3 w-full mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-center">
            <div>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{filled}</p>
              <p className="text-xs font-bold text-slate-500">Filled</p>
            </div>
            <div>
              <p className="text-2xl font-black text-rose-600 dark:text-rose-400">{empty}</p>
              <p className="text-xs font-bold text-slate-500">Empty</p>
            </div>
            <div>
              <p className="text-2xl font-black text-slate-900 dark:text-white">{total}</p>
              <p className="text-xs font-bold text-slate-500">Total</p>
            </div>
          </div>
        </div>
      );
    })}
  </div>
);

export default SizeStockCards;
